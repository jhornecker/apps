import {
  err, ok, dispositionDe, erreursSchema, ContenuAssistant, ContenuSchema, NiveauSchema, SourceSchema, type Application, type Disposition, type Initiative, type IniId, type Objet, type PieceJointe, type Result,
} from '@cadre/domaine'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import type { RenduDocuments } from '../ports/rendu-documents.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { ancrerApplications, donneesSchema, squelette, verifierContenu, type FaitsSchema } from '../schemas/generation.ts'
import { nomPptxSchema, nomSourceFace, sourceDepuisMarkdown, sourceVersMarkdown } from '../schemas/source.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, enEcriture, enregistrer, validation, type ErreurCommande } from './commun.ts'

export type DepsSchemas = DepsAssistant & { documents: StockageDocuments; rendu: RenduDocuments }

const PRECISION_MAX = 1000

/** Faits d'une initiative : applications touchées et gaps visés, relus dans le dépôt (un lien cassé est ignoré). */
const faitsDe = async (deps: DepsSchemas, initiative: Initiative): Promise<FaitsSchema> => {
  const applications: Application[] = []
  const gaps: { id: string; titre: string }[] = []
  for (const l of initiative.liens) {
    if (l.type !== 'touche' && l.type !== 'vise') continue
    const o = await deps.depot.lire(l.cible)
    if (!o.ok) continue
    if (o.valeur.type === 'application') applications.push(o.valeur)
    else if (o.valeur.type === 'gap') gaps.push({ id: o.valeur.id, titre: o.valeur.titre })
  }
  return { initiative, applications, gaps }
}

export type ResultatSchema = {
  /** `true` : pas d'assistant utilisable, le schéma est un squelette pré-rempli des faits. */
  degrade: boolean
  source: SourceSchema
  pieces: readonly PieceJointe[]
}

type FichiersAEcrire = { readonly pptx: boolean; readonly source: boolean }
type Verification = (objet: Objet) => Result<null, ErreurCommande> | Promise<Result<null, ErreurCommande>>

/**
 * Dessine (service de rendu) puis joint le pptx et/ou la source de la face. Rien n'est joint si le rendu échoue.
 * `verifier` est rejoué sous verrou, sur l'initiative relue (contrôle de version).
 */
const rendreEtJoindre = async (
  deps: DepsSchemas, initiative: IniId, source: SourceSchema, fichiers: FichiersAEcrire, auteur: string, verifier?: Verification,
): Promise<Result<readonly PieceJointe[], ErreurCommande>> => {
  const aEcrire = []
  if (fichiers.pptx) {
    const disposition: Disposition = dispositionDe(source)
    const rendu = await deps.rendu.schema({ niveau: source.niveau, titre: source.titre, disposition })
    if (!rendu.ok) return rendu
    aEcrire.push({ nom: nomPptxSchema(source.niveau, initiative), extension: '.pptx', contenu: rendu.valeur })
  }
  if (fichiers.source) aEcrire.push({ nom: nomSourceFace(source.niveau, initiative, source.face), extension: '.md', contenu: sourceVersMarkdown(source) })
  return joindrePiecesGenerees(deps, initiative, 'initiative', aEcrire, auteur, verifier)
}

const titreDe = (niveau: SourceSchema['niveau'], initiative: Initiative): string => `${niveau.toUpperCase()} · ${initiative.titre}`.slice(0, 200)

export type EntreeGenererSchema = { initiative: IniId; niveau: SourceSchema['niveau']; precision?: string | undefined }

/** Contenu proposé par l'assistant, vérifié par le domaine et le référentiel ; `undefined` en mode dégradé (indisponibilité ou quota). */
const contenuParAssistant = async (
  deps: DepsSchemas, auteur: string, entree: EntreeGenererSchema, niveau: SourceSchema['niveau'], faits: Awaited<ReturnType<typeof faitsDe>>,
): Promise<Result<ContenuSchema | undefined, ErreurCommande>> => {
  if (!actif(deps)) return ok(undefined)
  const r = await appeler(deps, auteur, { usage: 'schema', objet: entree.initiative, donnees: donneesSchema(niveau, faits, entree.precision) }, ContenuAssistant)
  if (!r.ok) return ouvreDegrade(r.erreur) ? ok(undefined) : err(enErreurCommande(r.erreur)) // indisponibilité ou quota : le contenu reste indéfini (mode dégradé)
  // Les applications citées existent dans le référentiel (une référence inconnue invalide toute la sortie).
  const connues = new Map<string, Application>()
  for (const e of r.valeur.sortie.elements) {
    if (e.application === null || connues.has(e.application)) continue
    const a = await deps.depot.lire(e.application)
    if (a.ok && a.valeur.type === 'application') connues.set(a.valeur.id, a.valeur)
  }
  const ancre = ancrerApplications(r.valeur.sortie, connues)
  if (!ancre.ok) return ancre
  return verifierContenu(niveau, ancre.valeur)
}

/**
 * Génère le C1 ou le C2 d'une initiative : l'assistant propose la structure (JSON validé par zod et par les règles du
 * domaine, applications vérifiées dans le référentiel), le code pose niveau, titre, origine et date, calcule la
 * disposition, le service dessine le pptx. Pptx et source sont joints à l'initiative. Sans assistant utilisable :
 * squelette pré-rempli des faits. Une sortie invalide est rejetée (jamais réparée) et rien n'est joint.
 */
export const genererSchema =
  (deps: DepsSchemas) =>
  async (entree: EntreeGenererSchema): Promise<Result<ResultatSchema, ErreurCommande>> => {
    const acces = autoriser(deps, 'genererSchema', entree.initiative)
    if (!acces.ok) return acces
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return err(validation('niveau', 'niveau_inconnu'))
    if ((entree.precision?.length ?? 0) > PRECISION_MAX) return err(validation('precision', 'precision_trop_longue'))
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    const faits = await faitsDe(deps, initiative.valeur)

    const proposee = await contenuParAssistant(deps, acces.valeur.id, entree, niveau.data, faits)
    if (!proposee.ok) return proposee
    const contenu = proposee.valeur
    // La génération efface les positions (disposition automatique) mais garde la genèse et fait avancer la révision.
    const avant = await etatFace(deps, initiative.valeur, niveau.data, 'actuel')
    const origine = contenu === undefined ? 'faits' : 'assistant'
    const genereLe = deps.horloge.aujourdhui()
    const source: SourceSchema = {
      niveau: niveau.data, titre: titreDe(niveau.data, initiative.valeur), origine, genereLe, ...(contenu ?? squelette(niveau.data, faits)),
      face: 'actuel', genese: avant.source?.genese ?? { origine, le: genereLe }, revision: avant.revision + 1,
    }
    // Sous verrou, la révision lue ci-dessus doit être encore la courante : sinon un enregistrement concurrent porterait le même numéro.
    const verifier: Verification = async (objet) => {
      if (objet.type !== 'initiative') return ok(null)
      const courante = await etatFace(deps, objet, niveau.data, 'actuel')
      return courante.revision === avant.revision ? ok(null) : err({ code: 'conflit_version', revision: courante.revision, par: courante.par })
    }
    const pieces = await rendreEtJoindre(deps, entree.initiative, source, { pptx: true, source: true }, acces.valeur.id, verifier)
    return pieces.ok ? ok({ degrade: contenu === undefined, source, pieces: pieces.valeur }) : pieces
  }

export type EntreeRegenererSchema = { initiative: IniId; niveau: SourceSchema['niveau']; contenu?: ContenuSchema | undefined }

/**
 * Régénère le pptx depuis la source conservée, sans IA. Avec `contenu` (DÉPRÉCIÉ : utiliser `enregistrerSchema`) : traité comme
 * un enregistrement de la face actuelle sans contrôle de version ; les positions déjà enregistrées sont gardées pour les boîtes
 * du même nom de clé qui n'en portent pas. Source absente ou illisible : refus.
 */
export const regenererSchema =
  (deps: DepsSchemas) =>
  async (entree: EntreeRegenererSchema): Promise<Result<ResultatSchema, ErreurCommande>> => {
    const acces = autoriser(deps, 'regenererSchema', entree.initiative)
    if (!acces.ok) return acces
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return err(validation('niveau', 'niveau_inconnu'))
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    if (entree.contenu !== undefined) {
      const ecrit = await ecrireFace(deps, { initiative: initiative.valeur, niveau: niveau.data, face: 'actuel', contenu: entree.contenu, revision: undefined, auteur: acces.valeur.id, garderPositions: true })
      return ecrit.ok ? ok({ degrade: false, ...ecrit.valeur }) : ecrit
    }
    const stockee = await lireSource(deps, initiative.valeur, niveau.data)
    if (!stockee.ok) return stockee
    const pieces = await rendreEtJoindre(deps, entree.initiative, stockee.valeur, { pptx: true, source: false }, acces.valeur.id)
    return pieces.ok ? ok({ degrade: false, source: stockee.valeur, pieces: pieces.valeur }) : pieces
  }

/** État d'une face : source relue (si lisible), révision courante (0 si absente) et auteur de la dernière version. */
const etatFace = async (
  deps: Pick<DepsSchemas, 'documents'>, initiative: Initiative, niveau: SourceSchema['niveau'], face: SourceSchema['face'],
): Promise<{ source: SourceSchema | undefined; revision: number; par: string }> => {
  const piece = initiative.piecesJointes.find((p) => p.nom === nomSourceFace(niveau, initiative.id, face))
  const lue = piece === undefined ? undefined : await lireSource(deps, initiative, niveau, face)
  const source = lue?.ok === true ? lue.valeur : undefined
  return { source, revision: source?.revision ?? 0, par: piece?.ajoutePar ?? '' }
}

type EcritureFace = {
  readonly initiative: Initiative
  readonly niveau: SourceSchema['niveau']
  readonly face: SourceSchema['face']
  readonly contenu: ContenuSchema
  /** Révision attendue ; `undefined` (route dépréciée) : pas de contrôle face au client, seulement face à une écriture concurrente. */
  readonly revision: number | undefined
  readonly auteur: string
  readonly garderPositions: boolean
}

/** Applications citées : chacune existe dans le référentiel et est bien une application. */
const applicationsConnues = async (deps: Pick<DepsSchemas, 'depot'>, contenu: ContenuSchema): Promise<boolean> => {
  for (const e of contenu.elements) {
    if (e.application === null) continue
    const a = await deps.depot.lire(e.application)
    if (!a.ok || a.valeur.type !== 'application') return false
  }
  return true
}

/** Contenu envoyé par l'éditeur : relu par zod, puis par les règles du niveau (premier code renvoyé), applications citées vérifiées dans le référentiel. */
export const contenuEditeurValide = async (deps: Pick<DepsSchemas, 'depot'>, niveau: SourceSchema['niveau'], contenu: ContenuSchema): Promise<Result<ContenuSchema, ErreurCommande>> => {
  const lu = ContenuSchema.safeParse(contenu)
  if (!lu.success) return err(validation('contenu', 'source_invalide'))
  const erreurs = erreursSchema(niveau, lu.data)
  if (erreurs.length > 0) return err(validation('contenu', erreurs[0] ?? 'source_invalide'))
  if (!(await applicationsConnues(deps, lu.data))) return err(validation('contenu', 'application_inconnue'))
  return ok(lu.data)
}

/**
 * Écrit une face (actuel ou cible) : contenu relu par zod puis par le domaine, applications vérifiées, cible seulement avec un
 * actuel, contrôle de version, source en origine `manuel` avec genèse recopiée et révision + 1 ; pptx pour l'actuel seulement.
 */
const ecrireFace = async (deps: DepsSchemas, e: EcritureFace): Promise<Result<{ source: SourceSchema; pieces: readonly PieceJointe[] }, ErreurCommande>> => {
  const lu = await contenuEditeurValide(deps, e.niveau, e.contenu)
  if (!lu.ok) return lu
  if (e.face === 'cible' && !e.initiative.piecesJointes.some((p) => p.nom === nomSourceFace(e.niveau, e.initiative.id, 'actuel'))) {
    return err(validation('face', 'schema_absent'))
  }
  const avant = await etatFace(deps, e.initiative, e.niveau, e.face)
  // Sans révision attendue (route dépréciée), la révision lue ici sert de référence sous verrou : deux écritures ne portent jamais le même numéro.
  const attendue = e.revision ?? avant.revision
  const conflit = (courante: { revision: number; par: string }): Result<null, ErreurCommande> =>
    courante.revision === attendue ? ok(null) : err({ code: 'conflit_version', revision: courante.revision, par: courante.par })
  const refus = conflit(avant)
  if (!refus.ok) return refus

  const positions = new Map((e.garderPositions ? (avant.source?.elements ?? []) : []).flatMap((x) => (x.x === null || x.y === null ? [] : [[x.cle, { x: x.x, y: x.y }] as const])))
  const elements = lu.valeur.elements.map((x) => ({ ...x, ...(x.x === null && x.y === null ? (positions.get(x.cle) ?? {}) : {}) }))
  const aujourdhui = deps.horloge.aujourdhui()
  const source: SourceSchema = {
    niveau: e.niveau, titre: avant.source?.titre ?? titreDe(e.niveau, e.initiative), origine: 'manuel', genereLe: aujourdhui,
    elements, relations: lu.valeur.relations,
    face: e.face, genese: avant.source?.genese ?? { origine: 'manuel', le: aujourdhui }, revision: avant.revision + 1,
  }
  // Sous verrou, l'initiative est relue : la révision est vérifiée une seconde fois (deux enregistrements simultanés).
  const verifier: Verification = async (objet) => (objet.type === 'initiative' ? conflit(await etatFace(deps, objet, e.niveau, e.face)) : ok(null))
  const pieces = await rendreEtJoindre(deps, e.initiative.id, source, { pptx: e.face === 'actuel', source: true }, e.auteur, verifier)
  return pieces.ok ? ok({ source, pieces: pieces.valeur }) : pieces
}

export type EntreeEnregistrerSchema = { initiative: IniId; niveau: SourceSchema['niveau']; face: SourceSchema['face']; revision: number; contenu: ContenuSchema }
export type ResultatEnregistrerSchema = { source: SourceSchema; pieces: readonly PieceJointe[]; revision: number }

/**
 * Enregistre le schéma de l'éditeur, face actuelle ou cible (architecte). Refus : contenu invalide (code du domaine),
 * `application_inconnue`, `schema_absent` (cible sans actuel), `conflit_version` (la révision n'est plus la courante).
 * Face actuelle : pptx redessiné aux positions enregistrées ; face cible : source seule, sans pptx.
 */
export const enregistrerSchema =
  (deps: DepsSchemas) =>
  async (entree: EntreeEnregistrerSchema): Promise<Result<ResultatEnregistrerSchema, ErreurCommande>> => {
    const acces = autoriser(deps, 'enregistrerSchema', entree.initiative)
    if (!acces.ok) return acces
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return err(validation('niveau', 'niveau_inconnu'))
    const face = SourceSchema.shape.face.safeParse(entree.face)
    if (!face.success) return err(validation('face', 'face_inconnue'))
    if (!Number.isInteger(entree.revision) || entree.revision < 0) return err(validation('revision', 'revision_invalide'))
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    const ecrit = await ecrireFace(deps, {
      initiative: initiative.valeur, niveau: niveau.data, face: face.data, contenu: entree.contenu, revision: entree.revision, auteur: acces.valeur.id, garderPositions: false,
    })
    return ecrit.ok ? ok({ ...ecrit.valeur, revision: ecrit.valeur.source.revision }) : ecrit
  }

/** Retire la cible d'un niveau (architecte) : source de la face cible supprimée, l'actuel n'est pas touché. Sans cible : rien à faire, succès. */
export const retirerCibleSchema =
  (deps: DepsSchemas) =>
  async (entree: { initiative: IniId; niveau: SourceSchema['niveau'] }): Promise<Result<{ ok: true }, ErreurCommande>> => {
    const acces = autoriser(deps, 'retirerCibleSchema', entree.initiative)
    if (!acces.ok) return acces
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return err(validation('niveau', 'niveau_inconnu'))
    return enEcriture(async () => {
      const initiative = await charger(deps.depot, entree.initiative, 'initiative')
      if (!initiative.ok) return initiative
      const nom = nomSourceFace(niveau.data, initiative.valeur.id, 'cible')
      const retiree = initiative.valeur.piecesJointes.filter((p) => p.nom === nom)
      if (retiree.length === 0) return ok({ ok: true as const })
      const ecrit = await enregistrer(deps, { ...initiative.valeur, piecesJointes: initiative.valeur.piecesJointes.filter((p) => p.nom !== nom) }, acces.valeur.id)
      if (!ecrit.ok) return ecrit
      for (const p of retiree) await deps.documents.supprimer(p.chemin)
      return ok({ ok: true as const })
    })
  }

/** Source conservée d'un niveau : relue et revalidée (le fichier peut avoir été modifié hors application). */
export const lireSource = async (
  deps: Pick<DepsSchemas, 'documents'>, initiative: Initiative, niveau: SourceSchema['niveau'], face: SourceSchema['face'] = 'actuel',
): Promise<Result<SourceSchema, ErreurCommande>> => {
  const nom = nomSourceFace(niveau, initiative.id, face)
  const piece = initiative.piecesJointes.find((p) => p.nom === nom)
  if (piece === undefined) return err({ code: 'objet_introuvable', id: nom })
  const octets = await deps.documents.lire(piece.chemin)
  if (octets === undefined) return err({ code: 'objet_introuvable', id: nom })
  return sourceDepuisMarkdown(octets, niveau, face)
}
