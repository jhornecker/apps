import {
  err, IniId, LienLot, Objet as SchemaObjet, ok, Portefeuille, StatutLot, verifierTransition, verifierTransitionLot,
  type Application, type Initiative, type LotInitiative, type Lien, type Objet, type ObjetId, type Result, type TypeObjet,
} from '@cadre/domaine'
import { budgetActif, type DepsExtensions } from '../extensions.ts'
import { lireFeuille, normaliser } from '../import/analyse.ts'
import { fusionnerInitiative, notationImportee } from '../import/collecte.ts'
import { FEUILLES_COLLECTE, feuilleDeType, type TypeFeuille } from '../import/gabarits.ts'
import { construire, interpreter, type Interprete } from '../import/interpreter.ts'
import type { LecteurClasseur } from '../ports/import.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import { enEcriture, enregistrer, noteAction, preparer, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { creerPortefeuille, type DepsCreerPortefeuille } from './creer-portefeuille.ts'
import { liensNouveaux, sansBudgetInactif, sansRevueFigee, stable } from './import.ts'
import { ajouterLotSousVerrou, modifierLotsSousVerrou } from './lots.ts'
import { chiffrageImporte } from './budget-initiative.ts'

/**
 * Collecte en masse par l'assistant (UX-E11-F01, F02 ; décisions du porteur du 7 décembre 2026). Le classeur est lu **par le code** (lecteur
 * xlsx et gabarits déterministes, jamais par le modèle) : portefeuilles, applications, initiatives, lots, dans cet ordre. L'import est
 * réentrant : une ligne dont l'ID existe met l'objet à jour (seules les cellules remplies comptent : une cellule vide n'efface rien), une
 * ligne sans ID ou d'ID inconnu le crée (ID généré par le code s'il manque). Recharger le même fichier n'écrit rien. Chaque écriture porte
 * la note `importerCollecte`. Un portefeuille paramétré n'est jamais modifié. Une application décommissionnée ou une initiative close ou
 * abandonnée est refusée. La priorité n'est jamais touchée (les créations entrent en P3).
 */

export const LIGNES_MAX_COLLECTE = 2000
export const TAILLE_MAX_COLLECTE = 10 * 1024 * 1024
const NOTE = noteAction('importerCollecte')
/** Le compte rendu est enregistré par paquets de lignes pendant l'application. */
const PAQUET = 100

export type DepsCollecte = DepsEcriture & DepsCreerPortefeuille & DepsExtensions & {
  lecteur?: LecteurClasseur | undefined
  portefeuilles?: LecteurParametragePortefeuilles | undefined
  tailleMaxImport?: number | undefined
}

export const ISSUES_COLLECTE = ['cree', 'mis_a_jour', 'inchange', 'erreur'] as const
export type IssueCollecte = (typeof ISSUES_COLLECTE)[number]
/** `detail` : précision rendue à l'architecte (l'ID d'un objet de même titre pour `titre_existant`). */
export type ProblemeLigne = { readonly colonne: string; readonly code: string; readonly detail?: string }
/** Compte rendu d'une ligne : `id` = l'ID (ou le code du portefeuille) créé ou touché ; nul pour une création dont l'ID sera généré. */
export type BilanLigne = {
  readonly cle: string
  readonly type: TypeFeuille
  readonly titre: string
  readonly id: string | null
  readonly issue: IssueCollecte
  readonly erreurs: readonly ProblemeLigne[]
  readonly avertissements: readonly ProblemeLigne[]
  /** Cellules remplies de la ligne (clé de colonne, texte) : ce qui sera écrit. */
  readonly cellules: ReadonlyArray<{ readonly colonne: string; readonly valeur: string }>
}
export type BilanCollecte = { readonly lignes: readonly BilanLigne[]; readonly comptes: Readonly<Record<IssueCollecte, number>> }

type LigneLue = { readonly cle: string; readonly type: TypeFeuille; readonly brut: Readonly<Record<string, string>> }
type Contexte = {
  readonly deps: DepsCollecte
  readonly par: string
  readonly le: string
  /** `false` : aperçu, rien n'est écrit et les lignes du fichier comptent comme existantes. */
  readonly ecrire: boolean
  /** ID et codes déclarés par le fichier (cibles possibles d'un lien pendant l'aperçu) ; une ligne en erreur en est retirée. */
  readonly ids: Map<string, TypeFeuille>
  /** Clés des lignes dont l'ID (ou le code, ou pour un lot le titre dans son initiative) figure deux fois dans le fichier. */
  readonly doublons: ReadonlySet<string>
  /** Titres normalisés du référentiel par type (lus une fois) : une création sans ID d'un titre connu est signalée. */
  readonly titres: Map<TypeObjet, Promise<ReadonlyMap<string, string>>>
}

const comptes = (lignes: readonly BilanLigne[]): Record<IssueCollecte, number> =>
  Object.fromEntries(ISSUES_COLLECTE.map((i) => [i, lignes.filter((l) => l.issue === i).length])) as Record<IssueCollecte, number>

/** Lit le classeur : feuilles de la collecte seulement (une autre feuille, comme `lisez-moi`, est ignorée), 2 000 lignes au plus. */
export const lireClasseurCollecte = (deps: DepsCollecte, octets: Uint8Array): Result<LigneLue[], ErreurCommande> => {
  if (octets.byteLength === 0) return err({ code: 'import_refuse', raison: 'format' })
  if (octets.byteLength > (deps.tailleMaxImport ?? TAILLE_MAX_COLLECTE)) return err({ code: 'import_refuse', raison: 'taille' })
  if (deps.lecteur === undefined) return err(validation('lecteur', 'indisponible'))
  const classeur = deps.lecteur.lire(octets)
  if (!classeur.ok) return classeur
  const lignes: LigneLue[] = []
  let connue = false
  for (const feuille of FEUILLES_COLLECTE) {
    const trouvee = classeur.valeur.feuilles.find((f) => f.nom === feuille.nom)
    if (trouvee === undefined) continue
    connue = true
    const lues = lireFeuille(feuille, trouvee.lignes, feuille.nom)
    if (!lues.ok) return lues
    for (const { ligne, brut } of lues.valeur) lignes.push({ cle: `${feuille.nom}:${String(ligne)}`, type: feuille.type, brut })
    if (lignes.length > LIGNES_MAX_COLLECTE) return err({ code: 'import_refuse', raison: 'taille', feuille: feuille.nom })
  }
  return connue ? ok(lignes) : err({ code: 'import_refuse', raison: 'gabarit_inconnu' })
}

const identifiant = (l: LigneLue): string => (l.type === 'portefeuille' ? (l.brut['code'] ?? '') : (l.brut['id'] ?? '')).trim()

const contexte = (deps: DepsCollecte, lignes: readonly LigneLue[], par: string, ecrire: boolean): Contexte => {
  const ids = new Map<string, TypeFeuille>()
  const vus = new Map<string, string[]>()
  for (const l of lignes) {
    // Deux lots de même titre (sans casse ni accents) dans la même initiative : le second écraserait le premier.
    if (l.type === 'lot') {
      const cle = `lot:${(l.brut['initiative'] ?? '').trim()}:${normaliser(l.brut['titre'] ?? '')}`
      vus.set(cle, [...(vus.get(cle) ?? []), l.cle])
      continue
    }
    const id = identifiant(l)
    if (id === '') continue
    ids.set(id, l.type)
    vus.set(`${l.type}:${id}`, [...(vus.get(`${l.type}:${id}`) ?? []), l.cle])
  }
  const doublons = new Set([...vus.values()].filter((c) => c.length > 1).flat())
  return { deps, par, le: deps.horloge.aujourdhui(), ecrire, ids, doublons, titres: new Map() }
}

const cellules = (brut: Readonly<Record<string, string>>): BilanLigne['cellules'] =>
  Object.entries(brut).filter(([, v]) => v.trim() !== '').map(([colonne, valeur]) => ({ colonne, valeur: valeur.trim().slice(0, 500) }))

const bilan = (l: LigneLue, titre: string, issue: IssueCollecte, id: string | null, erreurs: readonly ProblemeLigne[] = [], avertissements: readonly ProblemeLigne[] = []): BilanLigne => ({
  cle: l.cle, type: l.type, titre: titre.slice(0, 200), id, issue, erreurs, avertissements, cellules: cellules(l.brut),
})
const enErreur = (e: ErreurCommande, colonne = ''): ProblemeLigne => ({ colonne: 'chemin' in e && typeof e.chemin === 'string' ? e.chemin : colonne, code: 'detail' in e && typeof e.detail === 'string' ? e.detail : e.code })

/** Un objet existe dans le référentiel avec ce type, ou (aperçu seulement) une ligne du fichier le déclare. */
const connu = async (c: Contexte, id: string, type: TypeFeuille | TypeObjet): Promise<boolean> => {
  const lu = await c.deps.depot.lire(id as ObjetId)
  if (lu.ok) return lu.valeur.type === type
  return !c.ecrire && c.ids.get(id) === type
}

/** Aperçu : un lien vers une ligne du fichier pas encore écrite est déjà contrôlé (`controlerReferences`) ; `preparer` ne le relit pas. */
const pourPreparer = async <O extends Objet>(c: Contexte, o: O): Promise<O> => {
  if (c.ecrire) return o
  const gardes: Lien[] = []
  for (const lien of o.liens) if (!c.ids.has(lien.cible) || (await c.deps.depot.lire(lien.cible as ObjetId)).ok) gardes.push(lien)
  return { ...o, liens: gardes }
}

// --- Portefeuilles ----------------------------------------------------------------------------------------------

const memePortefeuille = (a: Portefeuille, b: Portefeuille): boolean =>
  a.libelle === b.libelle && a.proprietaire === b.proprietaire && a.instance === b.instance && a.plafondP1 === b.plafondP1

const traiterPortefeuille = async (c: Contexte, l: LigneLue): Promise<BilanLigne> => {
  const code = identifiant(l)
  const titre = (l.brut['libelle'] ?? '').trim() || code
  const lu = interpreter('portefeuille', l.brut)
  if (lu.erreurs.length > 0) return bilan(l, titre, 'erreur', null, lu.erreurs)
  if (c.doublons.has(l.cle)) return bilan(l, titre, 'erreur', null, [{ colonne: 'code', code: 'id_en_double' }])
  const saisi = Portefeuille.parse(lu.champs)
  const existant = (await c.deps.portefeuilles?.lire())?.parametrage.portefeuilles.find((p) => p.code === saisi.code)
  // Q2 : un portefeuille paramétré n'est jamais modifié par l'import ; identique, rien n'est écrit ; différent, la ligne est signalée.
  if (existant !== undefined) return memePortefeuille(existant, saisi) ? bilan(l, titre, 'inchange', code) : bilan(l, titre, 'erreur', code, [{ colonne: 'libelle', code: 'portefeuille_different' }])
  // Le paramétrage est en lecture seule : refusé dès l'aperçu, comme à l'application.
  if (c.deps.ecrivainPortefeuilles === undefined) return bilan(l, titre, 'erreur', code, [{ colonne: 'code', code: 'parametrage_non_modifiable' }])
  if (!c.ecrire) return bilan(l, titre, 'cree', code)
  const cree = await creerPortefeuille(c.deps)({ code: saisi.code, libelle: saisi.libelle, proprietaire: saisi.proprietaire, instance: saisi.instance, plafondP1: saisi.plafondP1 })
  return cree.ok ? bilan(l, titre, 'cree', code) : bilan(l, titre, 'erreur', code, [enErreur(cree.erreur, 'code')])
}

// --- Applications et initiatives --------------------------------------------------------------------------------

const FINALS_INITIATIVE: readonly string[] = ['cloturee', 'abandonnee']

/** Titres normalisés des objets du type (sans casse ni accents) → ID ; lus une fois par collecte. */
const titresDe = (c: Contexte, type: TypeObjet): Promise<ReadonlyMap<string, string>> => {
  const deja = c.titres.get(type)
  if (deja !== undefined) return deja
  const lus = c.deps.depot.lister(type).then((objets) => new Map(objets.map((o) => [normaliser(o.titre), o.id as string])))
  c.titres.set(type, lus)
  return lus
}

/** États qui ferment un objet à la collecte : une application décommissionnée, une initiative close ou abandonnée. */
const archive = (o: Objet): boolean => (o.type === 'application' && o.statut === 'decommissionnee') || (o.type === 'initiative' && (o.statut === 'cloturee' || o.statut === 'abandonnee'))

const controlerReferences = async (c: Contexte, type: 'application' | 'initiative', liens: readonly Lien[], champs: Record<string, unknown>): Promise<ProblemeLigne[]> => {
  const erreurs: ProblemeLigne[] = []
  for (const lien of liens) {
    const attributs: Readonly<Record<string, unknown>> = lien
    const colonne = feuilleDeType(type).colonnes.find((col) => col.lien?.type === lien.type && Object.entries(col.lien.attributs).every(([k, v]) => attributs[k] === v))
    if (colonne?.lien !== undefined && !(await connu(c, lien.cible, colonne.lien.cible)) && !erreurs.some((e) => e.colonne === colonne.cle)) erreurs.push({ colonne: colonne.cle, code: 'lien_cible_inconnue' })
  }
  const parametrage = (await c.deps.portefeuilles?.lire())?.parametrage
  const portefeuille = champs['portefeuille']
  if (parametrage !== undefined && typeof portefeuille === 'string' && !parametrage.portefeuilles.some((p) => p.code === portefeuille) && (c.ecrire || c.ids.get(portefeuille) !== 'portefeuille')) {
    erreurs.push({ colonne: 'portefeuille', code: 'code_inconnu' })
  }
  const origine = champs['origine']
  if (parametrage !== undefined && typeof origine === 'string' && !parametrage.origines.includes(origine)) erreurs.push({ colonne: 'origine', code: 'code_inconnu' })
  return erreurs
}

/** Ligne d'application ou d'initiative en cours de traitement : ce que partagent le chemin de mise à jour et celui de création. */
type LigneObjet = {
  readonly c: Contexte
  readonly type: 'application' | 'initiative'
  readonly lu: Interprete
  readonly champs: Record<string, unknown>
  readonly idDonne: string
  readonly bilan: (issue: IssueCollecte, id: string | null, erreurs?: readonly ProblemeLigne[]) => BilanLigne
}

/** Clore ou abandonner une initiative passe par sa commande (motif, statut d'avant l'abandon) : jamais par le classeur. */
const refusMiseAJour = (type: 'application' | 'initiative', existant: Objet, champs: Record<string, unknown>): ProblemeLigne | null => {
  if (existant.type !== type) return { colonne: 'id', code: 'type_different' }
  if (archive(existant)) return { colonne: 'id', code: 'objet_archive' }
  const statut = champs['statut']
  if (typeof statut !== 'string') return null
  if (existant.type === 'initiative' && statut !== existant.statut && FINALS_INITIATIVE.includes(statut)) return { colonne: 'statut', code: 'statut_final_hors_classeur' }
  return verifierTransition(type, existant.statut, statut).ok ? null : { colonne: 'statut', code: 'transition_interdite' }
}

/** Objet existant fusionné avec les cellules remplies, chiffrage (règles des commandes Budget) et notation compris. */
const candidatMisAJour = async ({ c, lu, champs }: LigneObjet, existant: Objet): Promise<Result<Objet, ProblemeLigne>> => {
  const compose = { champs, notation: lu.notation, saisieWsjf: lu.saisieWsjf, erreurs: [] }
  const fusion: Result<Objet, ErreurCommande> = existant.type === 'initiative' ? fusionnerInitiative(existant, compose) : ok({ ...existant, ...champs } as Objet)
  if (!fusion.ok) return err(enErreur(fusion.erreur))
  // Chiffrage et durée : règles des commandes Budget (exercice clos, RG-AJU-09, étalement, taille des lots).
  const chiffre = existant.type === 'initiative' && fusion.valeur.type === 'initiative' ? await chiffrageImporte(c.deps, existant, fusion.valeur) : fusion
  if (!chiffre.ok) return err(enErreur(chiffre.erreur, 'coutBuild'))
  const avecLiens = { ...chiffre.valeur, liens: [...existant.liens, ...liensNouveaux(existant.liens, lu.liens)] } as Objet
  const candidat = avecLiens.type === 'application' ? notationImportee(avecLiens, existant as Application, lu.notation, c.par, c.le) : ok(avecLiens)
  return candidat.ok ? ok(candidat.valeur) : err(enErreur(candidat.erreur))
}

const mettreAJourObjet = async (x: LigneObjet, existant: Objet): Promise<BilanLigne> => {
  const { c, idDonne } = x
  const refus = refusMiseAJour(x.type, existant, x.champs)
  if (refus !== null) return x.bilan('erreur', idDonne, [refus])
  const candidat = await candidatMisAJour(x, existant)
  if (!candidat.ok) return x.bilan('erreur', idDonne, [candidat.erreur])
  const controle = await pourPreparer(c, candidat.valeur)
  const prepare = await preparer(c.deps, controle, c.par)
  if (!prepare.ok) return x.bilan('erreur', idDonne, [enErreur(prepare.erreur)])
  // Recharger le même fichier n'écrit rien : aucune version d'historique.
  if (controle.liens.length === candidat.valeur.liens.length && stable(sansRevueFigee(existant, prepare.valeur)) === stable(existant)) return x.bilan('inchange', idDonne)
  if (!c.ecrire) return x.bilan('mis_a_jour', idDonne)
  const ecrit = await enregistrer(c.deps, candidat.valeur, c.par, NOTE)
  return ecrit.ok ? x.bilan('mis_a_jour', idDonne) : x.bilan('erreur', idDonne, [enErreur(ecrit.erreur)])
}

/** Création : l'ID du fichier, sinon le prochain ID libre (rendu au compte rendu, à recopier dans le fichier). */
const idDeCreation = async (c: Contexte, type: 'application' | 'initiative', idDonne: string): Promise<string> => {
  if (idDonne !== '') return idDonne
  return c.ecrire ? await prochainId(c.deps.depot, type) : `${type === 'application' ? 'APP' : 'INI'}-999999`
}

const candidatCreation = async ({ c, type, lu, champs }: LigneObjet, id: string): Promise<Result<Objet, ProblemeLigne>> => {
  const base = { creeLe: c.le, creePar: c.par, modifieLe: c.le, modifiePar: c.par }
  const construit = SchemaObjet.safeParse(construire(type, id, champs, lu.liens, base))
  if (!construit.success) return err({ colonne: String(construit.error.issues[0]?.path[0] ?? ''), code: 'valeur_invalide' })
  const chiffre = construit.data.type === 'initiative' ? await chiffrageImporte(c.deps, null, construit.data) : ok(construit.data)
  if (!chiffre.ok) return err(enErreur(chiffre.erreur, 'coutBuild'))
  const candidat = chiffre.valeur.type === 'application' ? notationImportee(chiffre.valeur, null, lu.notation, c.par, c.le) : ok(chiffre.valeur)
  return candidat.ok ? ok(candidat.valeur) : err(enErreur(candidat.erreur))
}

const creerObjet = async (x: LigneObjet): Promise<BilanLigne> => {
  const { c, type, idDonne } = x
  const idLigne = idDonne || null
  const candidat = await candidatCreation(x, await idDeCreation(c, type, idDonne))
  if (!candidat.ok) return x.bilan('erreur', idLigne, [candidat.erreur])
  if (!c.ecrire) {
    const prepare = await preparer(c.deps, await pourPreparer(c, candidat.valeur), c.par)
    return prepare.ok ? x.bilan('cree', idLigne) : x.bilan('erreur', idLigne, [enErreur(prepare.erreur)])
  }
  const ecrit = await enregistrer(c.deps, candidat.valeur, c.par, NOTE)
  return ecrit.ok ? x.bilan('cree', ecrit.valeur.id) : x.bilan('erreur', idLigne, [enErreur(ecrit.erreur)])
}

const avertissementsBudget = (c: Contexte, l: LigneLue, type: 'application' | 'initiative'): ProblemeLigne[] =>
  budgetActif(c.deps) ? [] : feuilleDeType(type).colonnes.filter((col) => col.extension === 'budget' && (l.brut[col.cle] ?? '').trim() !== '').map((col) => ({ colonne: col.cle, code: 'extension_inactive' }))

const erreursDeLigneObjet = async (c: Contexte, l: LigneLue, type: 'application' | 'initiative', lu: Interprete): Promise<ProblemeLigne[]> => {
  const erreurs: ProblemeLigne[] = [...lu.erreurs, ...lu.refs.map((r) => ({ colonne: r.colonne, code: 'id_invalide' }))]
  if (c.doublons.has(l.cle)) erreurs.push({ colonne: 'id', code: 'id_en_double' })
  if (erreurs.length === 0) erreurs.push(...(await controlerReferences(c, type, lu.liens, lu.champs)))
  return erreurs
}

const traiterObjet = async (c: Contexte, l: LigneLue, type: 'application' | 'initiative'): Promise<BilanLigne> => {
  const idDonne = identifiant(l)
  const titre = (l.brut['titre'] ?? '').trim()
  const lu = interpreter(type, l.brut, { idAttribue: idDonne === '' })
  const avertissements = avertissementsBudget(c, l, type)
  const bilanLigne: LigneObjet['bilan'] = (issue, id, erreurs = []) => bilan(l, titre, issue, id, erreurs, avertissements)
  const erreurs = await erreursDeLigneObjet(c, l, type, lu)
  if (erreurs.length > 0) return bilanLigne('erreur', idDonne || null, erreurs)
  const x: LigneObjet = { c, type, lu, champs: sansBudgetInactif(c.deps, lu.champs), idDonne, bilan: bilanLigne }
  const lue = idDonne === '' ? undefined : await c.deps.depot.lire(idDonne as ObjetId)
  if (lue?.ok === true) return mettreAJourObjet(x, lue.valeur)
  // Une ligne sans ID dont le titre existe déjà : probable doublon, signalé sans bloquer (l'ID trouvé est rendu, à recopier pour mettre à jour).
  const homonyme = idDonne === '' && titre !== '' ? (await titresDe(c, type)).get(normaliser(titre)) : undefined
  if (homonyme !== undefined) avertissements.push({ colonne: 'titre', code: 'titre_existant', detail: homonyme })
  return creerObjet(x)
}

// --- Lots -------------------------------------------------------------------------------------------------------

/**
 * Un lot n'a pas d'ID dans le fichier : il se reconnaît dans son initiative par son titre (sans casse ni accents). Trouvé, il est mis à
 * jour (statut par les transitions du domaine, livrables, liens ajoutés) ; sinon il est ajouté avec un ID attribué par l'outil.
 */
type LotLu = {
  readonly titre: string
  readonly ini: string
  readonly dependDe: readonly string[]
  readonly applications: readonly string[]
  readonly statut: StatutLot | undefined
  readonly livrables: string | undefined
}

const lireLot = (l: LigneLue, champs: Record<string, unknown>): LotLu => ({
  titre: (l.brut['titre'] ?? '').trim(),
  ini: typeof champs['initiative'] === 'string' ? champs['initiative'] : '',
  dependDe: Array.isArray(champs['dependDe']) ? (champs['dependDe'] as string[]) : [],
  applications: Array.isArray(champs['applications']) ? (champs['applications'] as string[]) : [],
  statut: champs['statut'] === undefined ? undefined : StatutLot.parse(champs['statut']),
  livrables: typeof champs['livrables'] === 'string' ? champs['livrables'] : undefined,
})

/** Cibles d'une colonne de liens : une seule erreur par colonne, à la première cible inconnue. */
const controlerCibles = async (c: Contexte, ids: readonly string[], type: 'initiative' | 'application', colonne: string, erreurs: ProblemeLigne[]): Promise<void> => {
  for (const id of ids) {
    if (!(await connu(c, id, type))) {
      erreurs.push({ colonne, code: 'lien_cible_inconnue' })
      return
    }
  }
}

const controlerLot = async (c: Contexte, l: LigneLue, lot: LotLu, erreurs: ProblemeLigne[]): Promise<void> => {
  if (!(await connu(c, lot.ini, 'initiative'))) erreurs.push({ colonne: 'initiative', code: 'lien_cible_inconnue' })
  await controlerCibles(c, lot.dependDe, 'initiative', 'dependDe', erreurs)
  await controlerCibles(c, lot.applications, 'application', 'applications', erreurs)
  if (lot.dependDe.includes(lot.ini)) erreurs.push({ colonne: 'dependDe', code: 'valeur_invalide' })
  if (c.doublons.has(l.cle)) erreurs.push({ colonne: 'titre', code: 'id_en_double' })
}

const liensDuLot = (lot: LotLu): LienLot[] => [
  ...lot.dependDe.map((cible) => LienLot.parse({ type: 'depend_de', cible })),
  ...lot.applications.map((cible) => LienLot.parse({ type: 'touche', cible, nature: 'modifie' })),
]

/** Lot reconnu par son titre : transition contrôlée, puis réécrit sous verrou sur l'état relu. */
const mettreAJourLot = async (c: Contexte, l: LigneLue, lot: LotLu, initiative: Initiative, existant: LotInitiative): Promise<BilanLigne> => {
  const { titre, statut, livrables } = lot
  if (statut !== undefined && statut !== existant.statut && !verifierTransitionLot(existant, statut).ok) return bilan(l, titre, 'erreur', existant.id, [{ colonne: 'statut', code: 'transition_interdite' }])
  const cible = { ...existant, ...(statut === undefined ? {} : { statut }), ...(livrables === undefined ? {} : { livrables }), liens: [...existant.liens, ...liensNouveaux(existant.liens, liensDuLot(lot))] }
  if (JSON.stringify(cible) === JSON.stringify(existant)) return bilan(l, titre, 'inchange', existant.id)
  if (!c.ecrire) return bilan(l, titre, 'mis_a_jour', existant.id)
  const utilisateur = c.deps.identite.utilisateur()
  if (utilisateur?.id !== c.par) return bilan(l, titre, 'erreur', existant.id, [{ colonne: '', code: 'non_authentifie' }])
  // Mêmes règles que les commandes de lots : transition revérifiée sur l'état relu, taille, cibles.
  const ecrit = await modifierLotsSousVerrou(c.deps, utilisateur, initiative.id, (i) => {
    const relu = i.lots.find((x) => x.id === existant.id)
    if (relu === undefined) return err({ code: 'objet_introuvable', id: existant.id })
    const passage = statut === undefined || statut === relu.statut ? ok(relu.statut) : verifierTransitionLot(relu, statut)
    if (!passage.ok) return passage
    return ok({ ...i, lots: i.lots.map((x) => (x.id === relu.id ? { ...cible, statut: passage.valeur } : x)) })
  }, { note: NOTE })
  return ecrit.ok ? bilan(l, titre, 'mis_a_jour', existant.id) : bilan(l, titre, 'erreur', existant.id, [enErreur(ecrit.erreur)])
}

const ajouterLot = async (c: Contexte, l: LigneLue, lot: LotLu): Promise<BilanLigne> => {
  const { titre, statut, livrables } = lot
  if (!c.ecrire) return bilan(l, titre, 'cree', null)
  const utilisateur = c.deps.identite.utilisateur()
  if (utilisateur?.id !== c.par) return bilan(l, titre, 'erreur', null, [{ colonne: '', code: 'non_authentifie' }])
  const ajoute = await ajouterLotSousVerrou(c.deps, utilisateur, IniId.parse(lot.ini), { titre, livrables: livrables ?? null, liens: liensDuLot(lot), ...(statut === undefined ? {} : { statut }) }, NOTE)
  return ajoute.ok ? bilan(l, titre, 'cree', ajoute.valeur.lot) : bilan(l, titre, 'erreur', null, [enErreur(ajoute.erreur)])
}

/**
 * Un lot n'a pas d'ID dans le fichier : il se reconnaît dans son initiative par son titre (sans casse ni accents). Trouvé, il est mis à
 * jour (statut par les transitions du domaine, livrables, liens ajoutés) ; sinon il est ajouté avec un ID attribué par l'outil.
 */
const traiterLot = async (c: Contexte, l: LigneLue): Promise<BilanLigne> => {
  const lu = interpreter('lot', l.brut)
  const erreurs: ProblemeLigne[] = [...lu.erreurs]
  const titre = (l.brut['titre'] ?? '').trim()
  if (erreurs.length > 0) return bilan(l, titre, 'erreur', null, erreurs)
  const lot = lireLot(l, lu.champs)
  await controlerLot(c, l, lot, erreurs)
  if (erreurs.length > 0) return bilan(l, titre, 'erreur', null, erreurs)
  const lue = await c.deps.depot.lire(lot.ini as ObjetId)
  if (!lue.ok || lue.valeur.type !== 'initiative') return bilan(l, titre, 'cree', null)
  const initiative: Initiative = lue.valeur
  if (archive(initiative)) return bilan(l, titre, 'erreur', null, [{ colonne: 'initiative', code: 'objet_archive' }])
  const existant = initiative.lots.find((x) => normaliser(x.titre) === normaliser(titre))
  return existant === undefined ? ajouterLot(c, l, lot) : mettreAJourLot(c, l, lot, initiative, existant)
}

const traiter = (c: Contexte, l: LigneLue): Promise<BilanLigne> => {
  if (l.type === 'portefeuille') return traiterPortefeuille(c, l)
  if (l.type === 'application' || l.type === 'initiative') return traiterObjet(c, l, l.type)
  return traiterLot(c, l)
}

/** Aperçu (rien n'est écrit) : créés, mis à jour, inchangés, en erreur, ligne par ligne. Architecte seulement. */
export const apercevoirCollecte = async (deps: DepsCollecte, octets: Uint8Array): Promise<Result<BilanCollecte, ErreurCommande>> => {
  const acces = autoriser(deps, 'importerCollecte')
  if (!acces.ok) return acces
  const lues = lireClasseurCollecte(deps, octets)
  if (!lues.ok) return lues
  const c = contexte(deps, lues.valeur, acces.valeur.id, false)
  const lignes: BilanLigne[] = []
  for (const l of lues.valeur) {
    const b = await traiter(c, l)
    // Les refus se propagent : une ligne en erreur ne sera pas écrite, les lignes suivantes ne peuvent pas la citer.
    if (b.issue === 'erreur' && l.type !== 'lot') c.ids.delete(identifiant(l))
    lignes.push(b)
  }
  return ok({ lignes, comptes: comptes(lignes) })
}

/**
 * Application (après confirmation de l'architecte) : le classeur est relu et chaque ligne revalidée sous le verrou d'écriture, dans l'ordre
 * portefeuilles, applications, initiatives, lots ; une ligne en erreur n'arrête pas les autres. `progres` reçoit le compte rendu par paquets.
 */
export const appliquerCollecte = async (
  deps: DepsCollecte, octets: Uint8Array, progres?: (lignes: readonly BilanLigne[]) => Promise<void>,
): Promise<Result<BilanCollecte, ErreurCommande>> => {
  const acces = autoriser(deps, 'importerCollecte')
  if (!acces.ok) return acces
  const lues = lireClasseurCollecte(deps, octets)
  if (!lues.ok) return lues
  const c = contexte(deps, lues.valeur, acces.valeur.id, true)
  const lignes: BilanLigne[] = []
  try {
    for (const l of lues.valeur) {
      lignes.push(await enEcriture(() => traiter(c, l)))
      if (progres !== undefined && lignes.length % PAQUET === 0) await progres(lignes)
    }
  } catch (cause) {
    // Interruption (dépôt indisponible…) : les lignes déjà traitées sont rendues avant de propager, pour le compte rendu.
    if (progres !== undefined) await progres(lignes)
    throw cause
  }
  return ok({ lignes, comptes: comptes(lignes) })
}
