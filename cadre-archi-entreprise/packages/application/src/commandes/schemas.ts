import {
  err, ok, dispositionDe, erreursSchema, ContenuAssistant, ContenuSchema, NiveauSchema, type Application, type Disposition, type Initiative, type IniId, type PieceJointe, type Result, type SourceSchema,
} from '@cadre/domaine'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import type { RenduDocuments } from '../ports/rendu-documents.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { ancrerApplications, donneesSchema, squelette, verifierContenu, type FaitsSchema } from '../schemas/generation.ts'
import { nomPptxSchema, nomSourceSchema, sourceDepuisMarkdown, sourceVersMarkdown } from '../schemas/source.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'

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

/** Dessine (service de rendu) puis joint le pptx, et la source si elle change. Rien n'est joint si le rendu échoue. */
const rendreEtJoindre = async (
  deps: DepsSchemas, initiative: IniId, source: SourceSchema, avecSource: boolean, auteur: string,
): Promise<Result<readonly PieceJointe[], ErreurCommande>> => {
  const disposition: Disposition = dispositionDe(source)
  const rendu = await deps.rendu.schema({ niveau: source.niveau, titre: source.titre, disposition })
  if (!rendu.ok) return rendu
  return joindrePiecesGenerees(
    deps, initiative, 'initiative',
    [
      { nom: nomPptxSchema(source.niveau, initiative), extension: '.pptx', contenu: rendu.valeur },
      ...(avecSource ? [{ nom: nomSourceSchema(source.niveau, initiative), extension: '.md', contenu: sourceVersMarkdown(source) }] : []),
    ],
    auteur,
  )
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
    const source: SourceSchema = {
      niveau: niveau.data, titre: titreDe(niveau.data, initiative.valeur), origine: contenu === undefined ? 'faits' : 'assistant',
      genereLe: deps.horloge.aujourdhui(), ...(contenu ?? squelette(niveau.data, faits)),
      face: 'actuel', genese: null, revision: 0,
    }
    const pieces = await rendreEtJoindre(deps, entree.initiative, source, true, acces.valeur.id)
    return pieces.ok ? ok({ degrade: contenu === undefined, source, pieces: pieces.valeur }) : pieces
  }

export type EntreeRegenererSchema = { initiative: IniId; niveau: SourceSchema['niveau']; contenu?: ContenuSchema | undefined }

/**
 * Régénère le pptx depuis la source conservée, sans IA. Avec `contenu` (source modifiée à la main) : revalidée par
 * le domaine, enregistrée avec l'origine `manuel`, puis dessinée. Source absente ou illisible : refus.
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
    const stockee = await lireSource(deps, initiative.valeur, niveau.data)

    let source: SourceSchema
    if (entree.contenu !== undefined) {
      const lu = ContenuSchema.safeParse(entree.contenu)
      if (!lu.success) return err(validation('contenu', 'source_invalide'))
      const erreurs = erreursSchema(niveau.data, lu.data)
      if (erreurs.length > 0) return err(validation('contenu', erreurs[0] ?? 'source_invalide'))
      source = {
        niveau: niveau.data, titre: stockee.ok ? stockee.valeur.titre : titreDe(niveau.data, initiative.valeur), origine: 'manuel',
        genereLe: deps.horloge.aujourdhui(), ...lu.data,
        face: 'actuel', genese: stockee.ok ? stockee.valeur.genese : null, revision: stockee.ok ? stockee.valeur.revision : 0,
      }
    } else if (stockee.ok) source = stockee.valeur
    else return stockee
    const pieces = await rendreEtJoindre(deps, entree.initiative, source, entree.contenu !== undefined, acces.valeur.id)
    return pieces.ok ? ok({ degrade: false, source, pieces: pieces.valeur }) : pieces
  }

/** Source conservée d'un niveau : relue et revalidée (le fichier peut avoir été modifié hors application). */
export const lireSource = async (deps: Pick<DepsSchemas, 'documents'>, initiative: Initiative, niveau: SourceSchema['niveau']): Promise<Result<SourceSchema, ErreurCommande>> => {
  const piece = initiative.piecesJointes.find((p) => p.nom === nomSourceSchema(niveau, initiative.id))
  if (piece === undefined) return err({ code: 'objet_introuvable', id: nomSourceSchema(niveau, initiative.id) })
  const octets = await deps.documents.lire(piece.chemin)
  if (octets === undefined) return err({ code: 'objet_introuvable', id: nomSourceSchema(niveau, initiative.id) })
  return sourceDepuisMarkdown(octets, niveau)
}
