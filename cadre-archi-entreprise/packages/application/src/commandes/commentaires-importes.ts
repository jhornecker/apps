import { err, ObjetId as SchemaObjetId, ok, typeDepuisId, type Commentaire, type Instance, type ObjetId, type InstanceId, type Result, type SegmentTranscription } from '@cadre/domaine'
import { lireTranscription } from '../requetes/transcription.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { nettoyer } from '../transcriptions/format.ts'
import { charger, enEcriture, enregistrer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export const MAX_COMMENTAIRES_IMPORTES = 20
export const MAX_SEGMENTS_COMMENTAIRE = 5
export const NOTE_MAX = 500
const EXTRAIT_MAX = 2000

export type ImportCommentaire = { objet: ObjetId; segments: readonly number[]; note?: string | undefined }
export type EntreeImporterCommentaires = { revue: InstanceId; commentaires: readonly ImportCommentaire[] }
export type ResultatImportCommentaires = {
  importes: readonly { objet: ObjetId; segments: readonly number[] }[]
  /** Passage déjà importé sur le même objet pour cette revue : ignoré, pas de doublon. */
  ignores: readonly { objet: ObjetId; segments: readonly number[] }[]
}

const horaire = (s: SegmentTranscription): string => (s.debut === null ? '' : ` (${s.debut})`)

/** Repère en tête du commentaire : revue et segments d'origine. Sert aussi à reconnaître un passage déjà importé. */
export const reperePassage = (revue: string, segments: readonly number[], premier: SegmentTranscription | undefined): string => {
  const debut = premier?.debut == null ? '' : ` · ${premier.debut}`
  return `Transcription ${revue} · ${segments.length > 1 ? 'segments' : 'segment'} ${segments.join(', ')}${debut}`
}

/**
 * Texte d'un commentaire importé, **composé par le code** : repère (revue, segments, début), puis le passage de la
 * transcription conservée en citation, puis la note de l'architecte. Aucun texte saisi ne se fait passer pour un passage.
 */
export const texteCommentaireImporte = (revue: string, segments: readonly number[], transcription: readonly SegmentTranscription[], note: string): string => {
  const lus = segments.map((n) => transcription[n - 1]).filter((s): s is SegmentTranscription => s !== undefined)
  const citation = lus.map((s) => {
    const texte = s.texte.length > EXTRAIT_MAX ? `${s.texte.slice(0, EXTRAIT_MAX - 1)}…` : s.texte
    return `> ${s.locuteur === '' ? '?' : s.locuteur}${horaire(s)} : ${texte}`
  })
  return [reperePassage(revue, segments, lus[0]), '', ...citation, ...(note === '' ? [] : ['', `Note : ${note}`])].join('\n')
}

type PassagePret = { objet: ObjetId; segments: number[]; note: string }

/** Objets concernés : ADR inscrits à la revue, initiatives qu'elle traite. */
const objetsConcernes = async (deps: DepsEcriture, revue: Instance): Promise<Set<string>> => {
  const concernes = new Set<string>(revue.liens.filter((l) => l.type === 'traite').map((l) => l.cible))
  for (const adr of await deps.depot.lister('decision')) {
    if (adr.type === 'decision' && adr.liens.some((l) => l.type === 'inscrit_a' && l.cible === revue.id)) concernes.add(adr.id)
  }
  return concernes
}

const validerPassage = (c: EntreeImporterCommentaires['commentaires'][number], chemin: string, concernes: ReadonlySet<string>, nbSegments: number): Result<PassagePret, ErreurCommande> => {
  if (!SchemaObjetId.safeParse(c.objet).success || !concernes.has(c.objet)) return err(validation(chemin, 'objet_hors_revue'))
  const numeros = [...new Set(c.segments)].sort((a, b) => a - b)
  if (numeros.length === 0 || numeros.length > MAX_SEGMENTS_COMMENTAIRE || numeros.length !== c.segments.length) return err(validation(chemin, 'segments_invalides'))
  if (numeros.some((n) => !Number.isInteger(n) || n < 1 || n > nbSegments)) return err(validation(chemin, 'segment_inconnu'))
  const note = nettoyer(c.note ?? '')
  if (note.length > NOTE_MAX) return err(validation(chemin, 'note_trop_longue'))
  return ok({ objet: c.objet, segments: numeros, note })
}

/**
 * Importe des passages de la transcription en commentaires sur les objets concernés par la revue (ADR inscrits, initiatives
 * traitées). Le commentaire garde sa source (l'ID de la revue) et le passage d'origine. Tout est validé avant la première
 * écriture ; un passage déjà importé sur le même objet est ignoré.
 */
export const importerCommentaires =
  (deps: DepsEcriture & { documents: StockageDocuments }) =>
  async (entree: EntreeImporterCommentaires): Promise<Result<ResultatImportCommentaires, ErreurCommande>> => {
    const acces = autoriser(deps, 'importerCommentaires', entree.revue)
    if (!acces.ok) return acces
    if (entree.commentaires.length === 0 || entree.commentaires.length > MAX_COMMENTAIRES_IMPORTES) return err(validation('commentaires', 'nombre_commentaires_invalide'))
    const revue = await charger(deps.depot, entree.revue, 'instance')
    if (!revue.ok) return revue
    const lue = await lireTranscription(deps, revue.valeur)
    if (!lue.ok) return lue
    if (lue.valeur === null) return err(validation('transcription', 'transcription_absente'))
    const segments = lue.valeur.transcription.segments

    const concernes = await objetsConcernes(deps, revue.valeur)
    const prets: PassagePret[] = []
    for (const [i, c] of entree.commentaires.entries()) {
      const pret = validerPassage(c, `commentaires.${String(i)}`, concernes, segments.length)
      if (!pret.ok) return pret
      prets.push(pret.valeur)
    }

    return enEcriture(async () => {
      const importes: { objet: ObjetId; segments: readonly number[] }[] = []
      const ignores: { objet: ObjetId; segments: readonly number[] }[] = []
      for (const p of prets) {
        const type = typeDepuisId(p.objet)
        if (type === null) return err(validation('objet', 'id_invalide'))
        const objet = await charger(deps.depot, p.objet, type)
        if (!objet.ok) return objet
        const repere = reperePassage(entree.revue, p.segments, segments[(p.segments[0] ?? 1) - 1])
        if (objet.valeur.commentaires.some((c) => c.source === entree.revue && c.texte.startsWith(`${repere}\n`))) {
          ignores.push({ objet: p.objet, segments: p.segments })
          continue
        }
        const commentaire: Commentaire = {
          auteur: acces.valeur.id, date: deps.horloge.aujourdhui(), source: entree.revue, texte: texteCommentaireImporte(entree.revue, p.segments, segments, p.note),
        }
        const ecrit = await enregistrer(deps, { ...objet.valeur, commentaires: [...objet.valeur.commentaires, commentaire] }, acces.valeur.id)
        if (!ecrit.ok) return ecrit
        importes.push({ objet: p.objet, segments: p.segments })
      }
      return ok({ importes, ignores })
    })
  }
