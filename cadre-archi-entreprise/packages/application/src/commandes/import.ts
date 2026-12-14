import { numeroFinal,
  err, erreurParent, FamilleRegle, IniId, LienLot, NiveauCapacite, ok, StatutLot, DecisionId as SchemaAdrId, LotId as SchemaLotId, schemaIdDuType, typeDepuisId, verifierTransition, noteProposee, retenueImportee, TYPES_IMPORTABLES, TYPES_PREPARES,
  CLES_BUDGET_INITIATIVE, Objet as SchemaObjet,
  type Application, type Capacite, type DocumentVerse, type ErreurMetier, type Lien, type LotImport, type ObjetId, type ObjetPrepare, type Result, type TypeImportable, type TypePrepare, type Technologie, type Objet, type Regle,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { entreesProposition, technologiesDe } from '../requetes/notation.ts'
import { budgetActif, typeDecisionPermis } from '../extensions.ts'
import { fusionnerInitiative, notationImportee, type Compose } from '../import/collecte.ts'
import type { FabriqueGabarits, LecteurClasseur, ZonePreparation } from '../ports/import.ts'
import type { LecteurDocuments } from '../ports/documents.ts'
import { contexteLot, evaluer, lireExistants, preparerObjets, MAX_LIGNES } from '../import/analyse.ts'
import { donneesExtraction, schemaExtraction, signauxDeLiens, signauxMisAJour, STATUTS_ASSISTANT, TYPES_EXTRACTION_PAR_DEFAUT, verifierSortie, type DocumentNomme } from '../import/extraction.ts'
import { feuilleDeType } from '../import/gabarits.ts'
import { construire, interpreter, type RefChamp, type RefInterne } from '../import/interpreter.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { ajouterLotSousVerrou } from './lots.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { MAX_CARACTERES, MAX_DOCUMENTS } from './assistant.ts'
import { chiffrageImporte } from './budget-initiative.ts'
import { charger, creerAvecId, enEcriture, noterPersonne, preparer, prochainId, enregistrer, refuserSiFinal, validation, type ErreurCommande } from './commun.ts'
import { plafondStrategiques, prochainIdRegle } from './referentiel.ts'

export const TAILLE_MAX_IMPORT = 10 * 1024 * 1024

export type DepsImport = DepsAssistant & {
  preparation: ZonePreparation
  lecteur: LecteurClasseur
  gabarits: FabriqueGabarits
  /** Lecteur de documents (pptx, docx, pdf, md) pour l'extraction par l'assistant. */
  lecteurDocuments: LecteurDocuments
  tailleMaxImport?: number
  /** Portefeuilles et origines paramétrés : sans lecteur, les codes de la feuille `initiatives` ne sont pas confrontés au paramétrage. */
  portefeuilles?: LecteurParametragePortefeuilles | undefined
}

const lireParametrage = async (deps: DepsImport) => (await deps.portefeuilles?.lire())?.parametrage

const CLE = /^[a-z]+:\d+$/
const NIVEAUX_CAPACITE: readonly string[] = NiveauCapacite.options

const objetsDeCle = (objets: readonly ObjetPrepare[], cle: string): ObjetPrepare[] => objets.filter((o) => o.cle === cle)
/** Liens candidats absents de la liste existante (même type et même cible). */
export const liensNouveaux = <L extends { type: string; cible: string }>(existants: readonly { type: string; cible: string }[], candidats: readonly L[]): L[] =>
  candidats.filter((n) => !existants.some((l) => l.type === n.type && l.cible === n.cible))

const nomAssaini = (nom: string): string => (nom.split(/[\\/]/).pop() ?? '').replaceAll(/[^\w.\- ()]/g, '_').slice(0, 120)

const chargerLot = async (deps: DepsImport, id: string): Promise<Result<LotImport, ErreurCommande>> => {
  const valide = SchemaLotId.safeParse(id)
  if (!valide.success) return err(validation('lot', 'id_invalide'))
  const lot = await deps.preparation.lire(valide.data)
  return lot === undefined ? err({ code: 'objet_introuvable', id }) : ok(lot)
}

const trouver = (lot: LotImport, cle: string): Result<ObjetPrepare, ErreurCommande> => {
  if (!CLE.test(cle)) return err(validation('cle', 'cle_invalide'))
  const objet = lot.objets.find((o) => o.cle === cle)
  return objet === undefined ? err({ code: 'objet_introuvable', id: `${lot.id}/${cle}` }) : ok(objet)
}

const aRevoir = (lot: LotImport, objet: ObjetPrepare): Result<ObjetPrepare, ErreurCommande> =>
  objet.statut === 'a_revoir' ? ok(objet) : err({ code: 'etat_incompatible', id: `${lot.id}/${objet.cle}`, statut: objet.statut })

const remplacer = (lot: LotImport, objet: ObjetPrepare): LotImport => ({ ...lot, objets: lot.objets.map((o) => (o.cle === objet.cle ? objet : o)) })

const prochainIdLot = async (zone: ZonePreparation, annee: string): Promise<string> => {
  let max = 0
  // Les ID viennent des noms (lots illisibles compris) : un lot corrompu n'est jamais réutilisé ni écrasé.
  for (const id of await zone.identifiants()) if (id.startsWith(`IMP-${annee}-`)) max = Math.max(max, numeroFinal(id))
  return `IMP-${annee}-${String(max + 1).padStart(3, '0')}`
}

/**
 * Dépose un classeur xlsx : lecture en données seules, préparation des objets avec leurs erreurs et doublons.
 * N'écrit RIEN dans le référentiel : le lot reste dans la zone de préparation jusqu'à validation.
 */
export const importerDocuments =
  (deps: DepsImport) =>
  async (entree: { nom: string; contenu: Uint8Array }): Promise<Result<LotImport, ErreurCommande>> => {
    const acces = autoriser(deps, 'importerDocuments')
    if (!acces.ok) return acces
    const fichier = nomAssaini(entree.nom)
    if (!/\.xlsx$/i.test(fichier)) return err({ code: 'import_refuse', raison: 'format' })
    if (entree.contenu.byteLength === 0) return err({ code: 'import_refuse', raison: 'format' })
    if (entree.contenu.byteLength > (deps.tailleMaxImport ?? TAILLE_MAX_IMPORT)) return err({ code: 'import_refuse', raison: 'taille' })
    const classeur = deps.lecteur.lire(entree.contenu)
    if (!classeur.ok) return classeur
    const objets = preparerObjets(classeur.valeur, await lireExistants(deps.depot), await lireParametrage(deps), budgetActif(deps))
    if (!objets.ok) return objets
    if (objets.valeur.length === 0) return err({ code: 'import_refuse', raison: 'structure' })
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const aujourdhui = deps.horloge.aujourdhui()
      const id = SchemaLotId.parse(await prochainIdLot(deps.preparation, aujourdhui.slice(0, 4)))
      const lot: LotImport = { id, fichier, auteur, deposeLe: aujourdhui, objets: objets.valeur, documents: [{ nom: fichier.slice(0, 120), format: 'xlsx', caracteres: 0 }], modele: null, versionPrompt: null }
      await deps.preparation.creer(lot)
      // L'auteur du lot (journal d'import) n'est écrit par aucun objet : sa correspondance `sub → oid` est notée ici (annuaire-partout-suite § 2.1).
      await noterPersonne(deps, acces.valeur)
      return ok(lot)
    })
  }

/** Corrige des cellules d'un objet à revoir ; erreurs et doublons du lot sont réévalués. */
export const corrigerObjetImporte =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string; corrections: Record<string, string> }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'corrigerObjetImporte', entree.lot)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const trouve = trouver(lot.valeur, entree.cle)
      if (!trouve.ok) return trouve
      const objet = aRevoir(lot.valeur, trouve.valeur)
      if (!objet.ok) return objet
      // Un objet de l'assistant n'a ni ID ni statut à corriger : ils sont posés par le code.
      const reservees = objet.valeur.origine === 'assistant' ? ['id', 'statut'] : []
      const colonnes = new Set(feuilleDeType(objet.valeur.type).colonnes.map((c) => c.cle).filter((c) => !reservees.includes(c)))
      for (const [colonne, valeur] of Object.entries(entree.corrections)) {
        if (!colonnes.has(colonne)) return err(validation(`corrections.${colonne}`, 'colonne_inconnue'))
        if (valeur.length > 20_000) return err(validation(`corrections.${colonne}`, 'trop_long'))
      }
      const corrige = { ...objet.valeur, brut: { ...objet.valeur.brut, ...entree.corrections } }
      const objets = lot.valeur.objets.map((o) => (o.cle === corrige.cle ? corrige : o))
      const contexte = contexteLot(objets)
      const existants = await lireExistants(deps.depot)
      const parametrage = await lireParametrage(deps)
      const reevalues = objets.map((o) => {
        if (o.statut === 'a_revoir') return { ...o, ...evaluer(o.cle, o.type, o.brut, contexte, existants, o.origine, parametrage, budgetActif(deps)), ...(o.origine === 'assistant' ? { signaux: signauxMisAJour(o) } : {}) }
        return o
      },
      )
      await deps.preparation.ecrire({ ...lot.valeur, objets: reevalues })
      return ok(reevalues.find((o) => o.cle === corrige.cle) ?? corrige)
    })
  }

const ERREUR_INTEGRATION = (erreurs: readonly ObjetPrepare['erreurs'][number][]): ErreurMetier | undefined => {
  const [premiere] = erreurs
  return premiere === undefined ? undefined : validation(premiere.colonne, premiere.code)
}

export const stable = (o: object): string => JSON.stringify({ ...o, modifieLe: '', modifiePar: '' })

/**
 * Notes d'une application existante changées par la fusion (UX-E10-L1, EPIC Q6) : chaque axe changé reçoit une retenue cohérente
 * (`retenueImportee`, auteur et date de l'import) ; une note effacée efface sa retenue. Revue de la notation = aujourd'hui si une note est posée.
 */
const avecNotesImportees = <T extends { type: string }>(cible: { type: string }, fusion: T, par: string, le: string, technologies: readonly Technologie[], regles: readonly Objet[] = []): T => {
  if (cible.type !== 'application' || fusion.type !== 'application') return fusion
  const avant = cible as Application
  const apres = fusion as unknown as Application
  const champs: Partial<Application> = {}
  for (const [axe, cleNote, cleRetenue] of [['sante', 'santeTechnique', 'retenueSante'], ['adequation', 'adequationFonctionnelle', 'retenueAdequation']] as const) {
    const note = apres[cleNote]
    if (note === avant[cleNote]) continue
    if (note === null) {
      champs[cleRetenue] = null
      continue
    }
    champs[cleRetenue] = retenueImportee(note, noteProposee(axe, entreesProposition(apres, technologies, le, regles.filter((o): o is Regle => o.type === 'regle'))).note, par, le)
    champs.revueNotationLe = le
  }
  return Object.keys(champs).length === 0 ? fusion : { ...fusion, ...champs }
}

/** La date de revue implicite figée par `preparer` (`figerRevueImplicite`) ne suffit pas à rendre une fusion « changeante ». */
export const sansRevueFigee = (cible: { type: string }, prepare: object): object =>
  cible.type === 'application' && (cible as Application).revueNotationLe === null ? { ...prepare, revueNotationLe: null } : prepare

/** Résout les références internes (`#ia:3`) : la cible doit être déjà intégrée (validée ou fusionnée). */
const resoudreRefs = (lot: LotImport, refs: readonly RefInterne[]): Result<Lien[], ErreurMetier> => {
  const liens: Lien[] = []
  for (const r of refs) {
    const cible = lot.objets.find((o) => o.cle === r.cle)
    if (cible === undefined || cible.integreAvec === null || (cible.statut !== 'valide' && cible.statut !== 'fusionne')) return err(validation(r.colonne, 'reference_non_integree'))
    liens.push({ type: r.type, cible: cible.integreAvec, ...r.attributs } as Lien)
  }
  return ok(liens)
}

/** Résout les références internes portées par un champ (`parent` d'une capacité) : la cible doit être déjà intégrée. */
const resoudreChamps = (lot: LotImport, refs: readonly RefChamp[]): Result<Record<string, string>, ErreurMetier> => {
  const champs: Record<string, string> = {}
  for (const r of refs) {
    const cible = lot.objets.find((o) => o.cle === r.cle)
    if (cible === undefined || cible.integreAvec === null || (cible.statut !== 'valide' && cible.statut !== 'fusionne')) return err(validation(r.colonne, 'reference_non_integree'))
    champs[r.colonne] = cible.integreAvec
  }
  return ok(champs)
}

/** Arborescence d'une capacité (zone › quartier › îlot › capacité métier) contrôlée contre son parent, comme à `creerCapacite`. */
const verifierArborescence = async (deps: DepsImport, champs: Record<string, unknown>): Promise<Result<null, ErreurCommande>> => {
  const niveau = champs['niveau'] as Capacite['niveau']
  const idParent = champs['parent']
  let parent: Capacite | null = null
  if (typeof idParent === 'string') {
    const lu = await charger(deps.depot, idParent, 'capacite')
    if (!lu.ok) return lu
    parent = lu.valeur
  }
  const erreur = erreurParent(niveau, parent)
  return erreur === null ? ok(null) : err(erreur)
}

/** Champs sans les clés de l'extension Budget quand elle est inactive (aucune trace, RG-COL-12). */
export const sansBudgetInactif = (deps: DepsExtensionsImport, champs: Record<string, unknown>): Record<string, unknown> =>
  budgetActif(deps) ? champs : Object.fromEntries(Object.entries(champs).filter(([k]) => !(CLES_BUDGET_INITIATIVE as readonly string[]).includes(k)))
type DepsExtensionsImport = Parameters<typeof budgetActif>[0]

/** Critères, utilisateurs et notes retenues d'une application importée (UX-E11-F02) ; tout autre objet passe tel quel. */
const avecNotation = (candidat: object, avant: Application | null, notation: Compose['notation'], par: string, le: string): Result<object, ErreurCommande> => {
  const app = SchemaObjet.safeParse(candidat)
  if (!app.success || app.data.type !== 'application') return ok(candidat)
  return notationImportee(app.data, avant, notation, par, le)
}

/** Étiquette de reprise : retrouve l'objet déjà créé par une intégration dont l'écriture du lot a échoué. */
const etiquetteReprise = (lot: LotImport, objet: ObjetPrepare): string => `${lot.id}/${objet.cle}`

/**
 * Intègre une ligne de la feuille `lots` : le lot est ajouté à son initiative avec un ID **attribué par l'outil** (`INI-NNN-Ln`, compteur
 * de l'initiative), puis le lot du fichier est réécrit aussitôt (une reprise après panne ne crée pas de doublon). À appeler sous le verrou.
 */
const integrerLot = async (deps: DepsImport, lot: LotImport, objet: ObjetPrepare, auteur: string): Promise<Result<LotImport, ErreurCommande>> => {
  const lu = interpreter('lot', objet.brut)
  const refus = ERREUR_INTEGRATION(lu.erreurs)
  if (refus !== undefined) return err(refus)
  const initiative = lu.champs['initiative']
  if (typeof initiative !== 'string') return err(validation('initiative', 'requis'))
  const dependDe = Array.isArray(lu.champs['dependDe']) ? (lu.champs['dependDe'] as string[]) : []
  const applications = Array.isArray(lu.champs['applications']) ? (lu.champs['applications'] as string[]) : []
  const liens = [
    ...dependDe.map((cible) => LienLot.parse({ type: 'depend_de', cible })),
    ...applications.map((cible) => LienLot.parse({ type: 'touche', cible, nature: 'modifie' })),
  ]
  const statut = StatutLot.safeParse(lu.champs['statut'])
  // L'utilisateur de la requête, déjà contrôlé par `autoriser` : jamais une identité reconstruite.
  const utilisateur = deps.identite.utilisateur()
  if (utilisateur?.id !== auteur) return err({ code: 'non_authentifie' })
  const ajoute = await ajouterLotSousVerrou(
    deps, utilisateur, IniId.parse(initiative),
    { titre: String(lu.champs['titre']), livrables: typeof lu.champs['livrables'] === 'string' ? lu.champs['livrables'] : null, liens, ...(statut.success && lu.champs['statut'] !== undefined ? { statut: statut.data } : {}) },
  )
  if (!ajoute.ok) return ajoute
  const suite = remplacer(lot, { ...objet, statut: 'valide', integreAvec: ajoute.valeur.lot })
  await deps.preparation.ecrire(suite)
  return ok(suite)
}

/**
 * Intègre un objet préparé dans le référentiel. À appeler sous le verrou d'écriture. Reprise : si l'objet existe déjà,
 * à l'identique et de la même main (l'écriture du lot a échoué après la sienne), il est simplement marqué intégré.
 * Objet de l'assistant : l'ID est alloué ici (prochain ID libre), le statut est brouillon ou proposé quand le type en a un,
 * l'objet porte l'étiquette `import-ia` et un commentaire d'auteur `assistant` ; la reprise se fait par l'étiquette du lot.
 */
const integrer = async (
  deps: DepsImport, lot: LotImport, objet: ObjetPrepare, auteur: string, persister = true,
): Promise<Result<LotImport, ErreurCommande>> => {
  const etat = aRevoir(lot, objet)
  if (!etat.ok) return etat
  if (objet.type === 'lot') return integrerLot(deps, lot, objet, auteur)
  const assistant = objet.origine === 'assistant'
  const lu = interpreter(objet.type, objet.brut, { idAttribue: assistant })
  const refus = ERREUR_INTEGRATION(lu.erreurs)
  if (refus !== undefined) return err(refus)
  const refs = resoudreRefs(lot, lu.refs)
  if (!refs.ok) return refs
  const refsChamps = resoudreChamps(lot, lu.refsChamps)
  if (!refsChamps.ok) return refsChamps
  const aujourdhui = deps.horloge.aujourdhui()
  const marquer = async (id: ObjetId): Promise<Result<LotImport, ErreurCommande>> => {
    const suite = remplacer(lot, { ...objet, statut: 'valide', integreAvec: id })
    if (persister) await deps.preparation.ecrire(suite)
    return ok(suite)
  }
  let id = lu.id
  // Extension Budget inactive (UX-E11-F02, RG-COL-12) : les colonnes de coût sont ignorées, rien n'est écrit pour elles.
  let champs: Record<string, unknown> = { ...sansBudgetInactif(deps, lu.champs), ...refsChamps.valeur }
  const controle = await controlerAvantIntegration(deps, objet, champs, id)
  if (!controle.ok) return controle
  if (assistant) {
    const etiquette = etiquetteReprise(lot, objet)
    const deja = (await deps.depot.lister(objet.type)).find((o) => o.creePar === auteur && o.tags.includes(etiquette))
    if (deja !== undefined) return marquer(deja.id)
    // La famille a été validée par `interpreter` (code d'énumération) : `parse` ne peut pas échouer ici.
    id = objet.type === 'regle' ? await prochainIdRegle(deps.depot, FamilleRegle.parse(lu.champs['famille'])) : await prochainId(deps.depot, objet.type)
    const origine = objet.source === null ? '' : ` depuis « ${objet.source.document} » (${objet.source.repere})`
    champs = {
      ...champs,
      statut: STATUTS_ASSISTANT[objet.type],
      tags: ['import-ia', etiquette],
      commentaires: [{ auteur: 'assistant', date: aujourdhui, source: 'manuel', texte: `Proposé par l'assistant${origine}, lot ${lot.id}.` }],
    }
  }
  const construit = construire(objet.type, id, champs, [...lu.liens, ...refs.valeur], { creeLe: aujourdhui, creePar: auteur, modifieLe: aujourdhui, modifiePar: auteur })
  const candidat = await candidatIntegration(deps, construit, lu.notation, auteur, aujourdhui)
  if (!candidat.ok) return candidat
  const ecrit = await creerOuReprendre(deps, id, candidat.valeur, auteur, assistant)
  if (!ecrit.ok) return ecrit
  return marquer(ecrit.valeur.id)
}

/** Contrôles propres au type avant l'écriture : arborescence d'une capacité, plafond des enjeux stratégiques (RG-ENJ-01). */
const controlerAvantIntegration = async (deps: DepsImport, objet: ObjetPrepare, champs: Record<string, unknown>, id: string): Promise<Result<null, ErreurCommande>> => {
  if (objet.type === 'capacite') {
    const arbre = await verifierArborescence(deps, champs)
    if (!arbre.ok) return arbre
  }
  // RG-ENJ-01 : l'import ne contourne pas le plafond des enjeux stratégiques (une reprise à l'identique n'en crée pas).
  if (objet.type === 'enjeu' && champs['niveau'] === 'strategique' && !(await deps.depot.lire(id as ObjetId)).ok) {
    const plafond = await plafondStrategiques(deps)
    if (!plafond.ok) return plafond
  }
  return ok(null)
}

/** Objet construit, chiffrage d'une initiative contrôlé, puis notation importée appliquée. */
const candidatIntegration = async (
  deps: DepsImport, construit: ReturnType<typeof construire>, notation: Parameters<typeof avecNotation>[2], auteur: string, aujourdhui: string,
): Promise<Result<object, ErreurCommande>> => {
  const initiative = SchemaObjet.safeParse(construit)
  const chiffre: Result<object, ErreurCommande> = initiative.success && initiative.data.type === 'initiative' ? await chiffrageImporte(deps, null, initiative.data) : ok(construit)
  if (!chiffre.ok) return chiffre
  return avecNotation(chiffre.valeur, null, notation, auteur, aujourdhui)
}

/** Crée l'objet ; reprise : s'il existe déjà, à l'identique et de la même main (hors objet de l'assistant), il est repris tel quel. */
const creerOuReprendre = async (deps: DepsImport, id: string, candidat: object, auteur: string, assistant: boolean) => {
  const ecrit = await creerAvecId(deps, id, candidat, auteur)
  if (assistant || ecrit.ok || ecrit.erreur.code !== 'objet_deja_existant') return ecrit
  const existant = await deps.depot.lire(id as ObjetId)
  const prepare = await preparer(deps, candidat, auteur)
  return existant.ok && prepare.ok && existant.valeur.creePar === auteur && stable(existant.valeur) === stable(prepare.valeur) ? ok(existant.valeur) : ecrit
}

/** Valide un objet préparé : il entre dans le référentiel (jamais en écrasant un objet existant). */
export const validerObjetImporte =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerObjetImporte', entree.lot)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const objet = trouver(lot.valeur, entree.cle)
      if (!objet.ok) return objet
      const suite = await integrer(deps, lot.valeur, objet.valeur, acces.valeur.id)
      if (!suite.ok) return suite
      return ok(suite.valeur.objets.find((o) => o.cle === entree.cle) ?? objet.valeur)
    })
  }

export type ResultatValidationLot = {
  readonly integres: readonly string[]
  readonly refuses: ReadonlyArray<{ readonly cle: string; readonly erreur: ErreurCommande }>
}

/** Valide plusieurs objets d'un lot, dans l'ordre des dépendances ; chaque refus est rapporté sans arrêter les autres. */
export const validerObjetsImportes =
  (deps: DepsImport) =>
  async (entree: { lot: string; cles: readonly string[] }): Promise<Result<ResultatValidationLot, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerObjetsImportes', entree.lot)
    if (!acces.ok) return acces
    if (entree.cles.length > MAX_LIGNES) return err(validation('cles', 'trop_de_cles'))
    return enEcriture(async () => {
      const chargee = await chargerLot(deps, entree.lot)
      if (!chargee.ok) return chargee
      let lot = chargee.valeur
      // Les lots passent après les initiatives (leur initiative peut venir du même fichier).
      const ordre = (t: TypePrepare): number => TYPES_PREPARES.indexOf(t)
      // Capacités : zone, puis quartier, puis îlot, puis capacité métier, quel que soit l'ordre des lignes (le parent est intégré d'abord).
      const profondeur = (o: ObjetPrepare): number => (o.type === 'capacite' ? NIVEAUX_CAPACITE.indexOf(o.brut['niveau'] ?? '') : 0)
      const demandes = [...new Set(entree.cles)].flatMap((cle) => objetsDeCle(lot.objets, cle))
      const inconnues = [...new Set(entree.cles)].filter((cle) => objetsDeCle(lot.objets, cle).length === 0)
      const integres: string[] = []
      const refuses: Array<{ cle: string; erreur: ErreurCommande }> = inconnues.map((cle) => ({ cle, erreur: { code: 'objet_introuvable', id: `${lot.id}/${cle}` } }))
      for (const o of demandes.toSorted((a, b) => ordre(a.type) - ordre(b.type) || profondeur(a) - profondeur(b) || a.ligne - b.ligne)) {
        const courant = lot.objets.find((x) => x.cle === o.cle) ?? o
        const suite = await integrer(deps, lot, courant, acces.valeur.id, false)
        if (suite.ok) {
          lot = suite.valeur
          integres.push(o.cle)
          // Le lot est réécrit par paquets, pas à chaque objet : une reprise après panne est idempotente (voir `integrer`).
          if (integres.length % 100 === 0) await deps.preparation.ecrire(lot)
        } else refuses.push({ cle: o.cle, erreur: suite.erreur })
      }
      if (integres.length > 0) await deps.preparation.ecrire(lot)
      return ok({ integres, refuses })
    })
  }

/** Rejette un objet préparé : il n'entrera pas dans le référentiel. */
export const rejeterObjetImporte =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'rejeterObjetImporte', entree.lot)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const trouve = trouver(lot.valeur, entree.cle)
      if (!trouve.ok) return trouve
      const objet = aRevoir(lot.valeur, trouve.valeur)
      if (!objet.ok) return objet
      const rejete = { ...objet.valeur, statut: 'rejete' as const }
      await deps.preparation.ecrire(remplacer(lot.valeur, rejete))
      return ok(rejete)
    })
  }

/** Mêmes verrous que les commandes directes : une règle retirée, une initiative close ou abandonnée ne se modifient plus. */
const verrouFinalFusion = (cible: Objet) => {
  if (cible.type === 'regle') return refuserSiFinal(cible, ['retiree'])
  if (cible.type === 'initiative') return refuserSiFinal(cible, ['cloturee', 'abandonnee'])
  return ok(null)
}

/** Champs qu'une fusion ne peut pas changer (parent et niveau d'une capacité, niveau d'un enjeu) et transition de statut interdite ; `null` si tout passe. */
const controlerChampsFusion = (cible: Objet, lu: ReturnType<typeof interpreter>): ErreurCommande | null => {
  // Une capacité garde sa place dans l'arborescence : niveau et parent ne se changent pas par fusion (hypothèse 3 de L2-E01).
  if (cible.type === 'capacite') {
    if (lu.refsChamps.length > 0 || (lu.champs['parent'] !== undefined && lu.champs['parent'] !== cible.parent)) return validation('parent', 'parent_non_modifiable')
    if (lu.champs['niveau'] !== undefined && lu.champs['niveau'] !== cible.niveau) return validation('niveau', 'niveau_non_modifiable')
  }
  // RG-ENJ-05 : le niveau d'un enjeu ne change pas après sa création, pas plus par fusion.
  if (cible.type === 'enjeu' && lu.champs['niveau'] !== undefined && lu.champs['niveau'] !== cible.niveau) return validation('niveau', 'niveau_non_modifiable')
  if (typeof lu.champs['statut'] === 'string' && lu.champs['statut'] !== cible.statut) {
    const passage = verifierTransition(cible.type, cible.statut, lu.champs['statut'])
    if (!passage.ok) return passage.erreur
  }
  return null
}

/** Objet fusionné : champs du fichier sur l'existant, chiffrage et durée (règles Budget), notation et notes importées. */
const composerFusion = async (
  deps: DepsImport, cible: Objet, lu: ReturnType<typeof interpreter>, liens: Objet['liens'], auteur: string,
): Promise<Result<Objet, ErreurCommande>> => {
  const technologies = cible.type === 'application' ? await technologiesDe({ liens }, async (i) => { const r = await deps.depot.lire(i); return r.ok ? r.valeur : undefined }) : []
  const regles = cible.type === 'application' ? await deps.depot.lister('regle') : []
  // Colonnes de la collecte (UX-E11-F02) : valeur, notes et coût fusionnés sans effacer le reste ; critères et utilisateurs tracés.
  const compose = { champs: sansBudgetInactif(deps, lu.champs), notation: lu.notation, saisieWsjf: lu.saisieWsjf, erreurs: [] }
  const fusionInit = cible.type === 'initiative' ? fusionnerInitiative(cible, compose) : ok({ ...cible, ...compose.champs })
  if (!fusionInit.ok) return fusionInit
  // Chiffrage et durée : règles des commandes Budget (exercice clos, RG-AJU-09, étalement, taille des lots).
  const champsFusionnes = cible.type === 'initiative' && fusionInit.valeur.type === 'initiative' ? await chiffrageImporte(deps, cible, fusionInit.valeur) : fusionInit
  if (!champsFusionnes.ok) return champsFusionnes
  const note = cible.type === 'application' ? avecNotation({ ...champsFusionnes.valeur, liens }, cible, lu.notation, auteur, deps.horloge.aujourdhui()) : ok({ ...champsFusionnes.valeur, liens })
  if (!note.ok) return note
  return ok(avecNotesImportees(cible, note.valeur as typeof cible, auteur, deps.horloge.aujourdhui(), technologies, regles))
}

/** Écrit la fusion seulement si elle change quelque chose ; une règle modifiée gagne une version. */
const ecrireFusion = async (deps: DepsImport, cible: Objet, fusion: Objet, auteur: string): Promise<Result<null, ErreurCommande>> => {
  const essai = await preparer(deps, fusion, auteur)
  if (!essai.ok) return essai
  if (stable(sansRevueFigee(cible, essai.valeur)) === stable(cible)) return ok(null)
  const final = cible.type === 'regle' && fusion.type === 'regle' ? { ...fusion, version: cible.version + 1, origine: 'architecte' } : fusion
  const ecrit = await enregistrer(deps, final, auteur)
  return ecrit.ok ? ok(null) : ecrit
}

/**
 * Fusionne un objet préparé dans un objet existant du même type : les champs renseignés dans le fichier remplacent
 * ceux de l'objet, les autres restent ; les liens manquants sont ajoutés, aucun n'est retiré. Une règle modifiée gagne une version.
 */
export const fusionnerObjetImporte =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string; avec: string }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'fusionnerObjetImporte', entree.lot)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const trouve = trouver(lot.valeur, entree.cle)
      if (!trouve.ok) return trouve
      const objet = aRevoir(lot.valeur, trouve.valeur)
      if (!objet.ok) return objet
      // Un lot a un ID attribué par l'outil et pas d'objet « existant » du même type : rien à fusionner.
      if (objet.valeur.type === 'lot') return err(validation('type', 'lot_non_fusionnable'))
      if (!schemaIdDuType(objet.valeur.type).safeParse(entree.avec).success || typeDepuisId(entree.avec) !== objet.valeur.type) return err(validation('avec', 'type_different'))
      const assistant = objet.valeur.origine === 'assistant'
      const lu = interpreter(objet.valeur.type, objet.valeur.brut, { idAttribue: assistant })
      // Une cellule vide laisse le champ de l'objet existant en l'état : « requis » ne s'applique pas à une fusion.
      const refus = ERREUR_INTEGRATION(lu.erreurs.filter((e) => e.code !== 'requis'))
      if (refus !== undefined) return err(refus)
      const existant = await charger(deps.depot, entree.avec, objet.valeur.type)
      if (!existant.ok) return existant
      const cible = existant.valeur
      const final = verrouFinalFusion(cible)
      if (!final.ok) return final
      // La ligne du fichier désigne l'objet qu'elle fusionne : un autre ID (donc une autre famille de règle) est refusé.
      if (!assistant && lu.id !== cible.id) return err(validation('id', 'id_different'))
      const refs = resoudreRefs(lot.valeur, lu.refs)
      if (!refs.ok) return refs
      const incompatible = controlerChampsFusion(cible, lu)
      if (incompatible !== null) return err(incompatible)
      const liens = [...cible.liens, ...liensNouveaux(cible.liens, [...lu.liens, ...refs.valeur])]
      const composee = await composerFusion(deps, cible, lu, liens, auteur)
      if (!composee.ok) return composee
      const fusion = composee.valeur
      const ecrit = await ecrireFusion(deps, cible, fusion, auteur)
      if (!ecrit.ok) return ecrit
      const fusionne = { ...objet.valeur, statut: 'fusionne' as const, integreAvec: entree.avec as ObjetId }
      await deps.preparation.ecrire(remplacer(lot.valeur, fusionne))
      return ok(fusionne)
    })
  }

// --- L2-E03 · Extraction par l'assistant et arbitrage par ADR ----------------------------------------------------------

const EXTENSION_DOCUMENT = /\.(pptx|docx|pdf|md)$/i

export type EntreeExtraction = {
  documents: ReadonlyArray<{ nom: string; contenu: Uint8Array }>
  /** Types d'objets à proposer (défaut : tous ceux des gabarits). */
  types?: readonly TypeImportable[] | undefined
}
export type ResultatExtraction = {
  /** `true` : pas d'assistant utilisable, aucun lot n'a été créé (les gabarits xlsx restent disponibles). */
  degrade: boolean
  lot: LotImport | null
}

/** Contrôles du dépôt (nombre, types, format, taille) ; renvoie les types à extraire. */
const validerDepot = (deps: DepsImport, entree: EntreeExtraction): Result<readonly TypeImportable[], ErreurCommande> => {
  if (entree.documents.length === 0) return err({ code: 'import_refuse', raison: 'structure' })
  if (entree.documents.length > MAX_DOCUMENTS) return err({ code: 'import_refuse', raison: 'trop_de_documents' })
  const types = entree.types === undefined || entree.types.length === 0 ? TYPES_EXTRACTION_PAR_DEFAUT : [...new Set(entree.types)]
  if (!types.every((t) => (TYPES_IMPORTABLES as readonly string[]).includes(t))) return err(validation('types', 'type_invalide'))
  if (entree.documents.some((d) => d.contenu.byteLength === 0 || !EXTENSION_DOCUMENT.test(nomAssaini(d.nom)))) return err({ code: 'import_refuse', raison: 'format' })
  if (entree.documents.reduce((n, d) => n + d.contenu.byteLength, 0) > (deps.tailleMaxImport ?? TAILLE_MAX_IMPORT)) return err({ code: 'import_refuse', raison: 'taille' })
  return ok(types)
}

/** Lit le texte de chaque document déposé (port `LecteurDocuments`) ; s'arrête au premier refus. */
const lireDocuments = (deps: DepsImport, documents: EntreeExtraction['documents']): Result<DocumentNomme[], ErreurCommande> => {
  const lus: DocumentNomme[] = []
  for (const d of documents) {
    const nom = nomAssaini(d.nom)
    const lu = deps.lecteurDocuments.lire({ nom, octets: d.contenu })
    if (!lu.ok) return lu
    lus.push({ ...lu.valeur, nom })
  }
  return ok(lus)
}

/**
 * Dépose 1 à 5 documents (pptx, docx, pdf, md) : lecture du texte par le port `LecteurDocuments`, extraction par le port
 * `Assistant` (usage `extraction`, documents et référentiel en données délimitées), vérification de la sortie par le code,
 * puis création d'un lot en zone de préparation. N'écrit RIEN dans le référentiel. Les ID, statuts et liens vers l'existant
 * ne viennent jamais du modèle : les ID sont alloués à l'intégration, les liens supposés sont vérifiés par `evaluer`.
 */
export const extraireDepuisDocuments =
  (deps: DepsImport) =>
  async (entree: EntreeExtraction): Promise<Result<ResultatExtraction, ErreurCommande>> => {
    const acces = autoriser(deps, 'extraireDepuisDocuments')
    if (!acces.ok) return acces
    const controle = validerDepot(deps, entree)
    if (!controle.ok) return controle
    const types = controle.valeur
    const lus = lireDocuments(deps, entree.documents)
    if (!lus.ok) return lus
    const documents = lus.valeur
    const verses: DocumentVerse[] = documents.map((d) => ({ nom: d.nom.slice(0, 120), format: d.format, caracteres: d.passages.reduce((n, p) => n + p.texte.length, 0) }))
    if (verses.reduce((n, d) => n + d.caracteres, 0) > MAX_CARACTERES) return err({ code: 'import_refuse', raison: 'trop_long' })
    if (!actif(deps)) return ok({ degrade: true, lot: null })

    const existants = await lireExistants(deps.depot)
    const contexte = { types, existants, documents }
    const annee = deps.horloge.aujourdhui().slice(0, 4)
    // ID de lot annoncé à la trace avant l'appel (qui peut durer) ; l'ID définitif est pris sous le verrou, après.
    const r = await appeler(deps, acces.valeur.id, { usage: 'extraction', objet: await prochainIdLot(deps.preparation, annee), donnees: donneesExtraction(documents, existants, types) }, schemaExtraction(contexte))
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok({ degrade: true, lot: null }) : err(enErreurCommande(r.erreur))
    const verifie = verifierSortie(r.valeur.sortie, contexte)
    if (!verifie.ok) return verifie

    const lotContexte = contexteLot(verifie.valeur)
    const objets = verifie.valeur.map((o) => {
      const e = evaluer(o.cle, o.type, o.brut, lotContexte, existants, 'assistant')
      return { ...o, ...e, signaux: [...o.signaux, ...signauxDeLiens(o.type, o.brut)] }
    })
    return enEcriture(async () => {
      const id = SchemaLotId.parse(await prochainIdLot(deps.preparation, annee))
      const lot: LotImport = {
        id, fichier: verses.map((d) => d.nom).join(', ').slice(0, 240), auteur: acces.valeur.id, deposeLe: deps.horloge.aujourdhui(), objets,
        documents: verses, modele: r.valeur.reponse.modele.slice(0, 120), versionPrompt: r.valeur.reponse.versionPrompt.slice(0, 20),
      }
      await deps.preparation.creer(lot)
      return ok({ degrade: false, lot })
    })
  }

/** Corps de l'ADR d'arbitrage : écrit par le code ; le texte du document n'y figure que cité (extrait en citation, sur une ligne). */
const corpsArbitrage = (lot: LotImport, objet: ObjetPrepare): string => {
  const ligne = (t: string): string => t.replaceAll(/\s+/g, ' ').trim()
  const titre = ligne(objet.brut['titre'] ?? objet.cle)
  const source = objet.source === null ? '' : `Source : « ${ligne(objet.source.document)} », ${ligne(objet.source.repere)}.\n\n> ${ligne(objet.source.extrait)}\n\n`
  const signaux = objet.signaux.length === 0
    ? '_Aucun signal._'
    : objet.signaux.map((s) => {
      const avec = s.avec.length > 0 ? ` : ${s.avec.join(', ')}` : ''
      const detail = s.detail === '' ? '' : ` — ${ligne(s.detail)}`
      return `- ${s.nature}${avec}${detail}`
    }).join('\n')
  return `## Contexte\nObjet proposé à l'import (${objet.type}) : ${titre}. Lot ${lot.id}.\n\n${source}## Signaux de l'agent\n${signaux}\n\n## Options\n_À compléter._\n\n## Décision\n_À compléter._\n\n## Conséquences\n_À compléter._\n`
}

/**
 * Arbitre un objet proposé par un ADR : un brouillon d'ADR est créé (lien `agit_sur` vers chaque règle contredite), l'objet
 * passe `arbitre` et garde la référence de l'ADR. Rien n'entre dans le référentiel : l'ADR suit son circuit.
 */
export const arbitrerObjetImporteParAdr =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string; decideur: string; titre?: string | undefined }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'arbitrerObjetImporteParAdr', entree.lot)
    if (!acces.ok) return acces
    const decideur = entree.decideur.trim()
    if (decideur === '' || decideur.length > 200) return err(validation('decideur', 'requis'))
    if ((entree.titre ?? '').length > 300) return err(validation('titre', 'trop_long'))
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const trouve = trouver(lot.valeur, entree.cle)
      if (!trouve.ok) return trouve
      const objet = aRevoir(lot.valeur, trouve.valeur)
      if (!objet.ok) return objet
      if (objet.valeur.type === 'lot') return err(validation('type', 'lot_non_arbitrable'))
      const regles = [...new Set(objet.valeur.signaux.filter((s) => s.nature === 'contradiction').flatMap((s) => s.avec))].filter((id) => typeDepuisId(id) === 'regle')
      const id = await prochainId(deps.depot, 'decision')
      const titre = (entree.titre ?? '').trim() || `Arbitrage de l'import : ${(objet.valeur.brut['titre'] ?? objet.valeur.cle).replaceAll(/\s+/g, ' ').slice(0, 200)}`
      const aujourdhui = deps.horloge.aujourdhui()
      const ecrit = await creerAvecId(
        deps, id,
        {
          id, type: 'decision', typeDecision: typeDecisionPermis(deps, 'adr').ok ? 'adr' : 'arbitrage', statut: 'brouillon', titre, decideur, corps: corpsArbitrage(lot.valeur, objet.valeur), generePar: objet.valeur.origine === 'assistant' ? 'assistant' : null,
          liens: regles.map((cible) => ({ type: 'agit_sur', cible, action: 'modifie' })), creeLe: aujourdhui, creePar: auteur,
        },
        auteur,
      )
      if (!ecrit.ok) return ecrit
      const arbitre = { ...objet.valeur, statut: 'arbitre' as const, adr: SchemaAdrId.parse(id) }
      await deps.preparation.ecrire(remplacer(lot.valeur, arbitre))
      return ok(arbitre)
    })
  }
