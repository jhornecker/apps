import { err, ok, FOURNISSEURS_TRANSCRIPTION, type FournisseurTranscription, type PieceJointe, type InstanceId, type Result, type Transcription } from '@cadre/domaine'
import { charger, validation, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import type { SourcesTranscriptions } from '../ports/transcriptions.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { nomsDes, type DepsNoms, type NomsAffiches } from './noms.ts'
import { empreinteTranscription, nomTranscription, transcriptionDepuisMarkdown } from '../transcriptions/stockage.ts'

export type VueTranscription = { readonly transcription: Transcription; readonly piece: PieceJointe; readonly empreinte: string }

/** Relit la transcription conservée d'une revue (revalidée) ; `null` si aucune n'a été importée. */
export const lireTranscription = async (
  deps: { documents: StockageDocuments },
  revue: { id: string; piecesJointes: readonly PieceJointe[] },
): Promise<Result<VueTranscription | null, ErreurCommande>> => {
  const piece = revue.piecesJointes.find((p) => p.nom === nomTranscription(revue.id))
  if (piece === undefined) return ok(null)
  const octets = await deps.documents.lire(piece.chemin)
  if (octets === undefined) return err(validation('transcription', 'transcription_invalide'))
  const t = transcriptionDepuisMarkdown(octets, revue.id)
  return t.ok ? ok({ transcription: t.valeur, piece, empreinte: empreinteTranscription(t.valeur) }) : t
}

/** Requête : transcription d'une revue, pour l'architecte et le décideur. Une pièce illisible est une erreur, pas une absence. */
export const lireTranscriptionRevue =
  (deps: DepsEcriture & DepsNoms & { documents: StockageDocuments }) =>
  async (entree: { revue: InstanceId }): Promise<Result<(VueTranscription & { readonly noms: NomsAffiches }) | null, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireTranscriptionRevue', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'instance')
    if (!revue.ok) return revue
    const vue = await lireTranscription(deps, revue.valeur)
    // Le nom de la personne qui a importé la transcription (famille A, annuaire-partout-suite § 2.1).
    return vue.ok ? ok(vue.valeur === null ? null : { ...vue.valeur, noms: await nomsDes(deps, [vue.valeur.transcription.importePar]) }) : vue
  }

/** Fournisseurs configurés et fournisseur proposé par défaut (Teams quand il est configuré, sinon le dépôt manuel). */
export const lireFournisseursTranscription =
  (deps: DepsEcriture & { transcriptions?: SourcesTranscriptions | undefined; fournisseurDefaut?: FournisseurTranscription | undefined }) =>
  async (): Promise<Result<{ fournisseurs: readonly FournisseurTranscription[]; defaut: FournisseurTranscription }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireFournisseursTranscription')
    if (!acces.ok) return acces
    const fournisseurs = FOURNISSEURS_TRANSCRIPTION.filter((f) => deps.transcriptions?.[f] !== undefined)
    const defaut = deps.fournisseurDefaut !== undefined && fournisseurs.includes(deps.fournisseurDefaut) ? deps.fournisseurDefaut : (fournisseurs[0] ?? 'manuel')
    return ok({ fournisseurs, defaut })
  }
