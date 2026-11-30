import { err, ok, type PieceJointe, type PropositionsRevue, type InstanceId, type Result } from '@cadre/domaine'
import { charger, validation, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { nomPropositions, propositionsDepuisMarkdown } from '../transcriptions/propositions.ts'
import { lireTranscription } from './transcription.ts'

export type VuePropositions = {
  readonly propositions: PropositionsRevue
  readonly piece: PieceJointe
  /** `true` : la transcription a changé depuis l'analyse ; les propositions ne s'appliquent plus. */
  readonly obsolete: boolean
}

/** Relit les propositions conservées d'une revue (revalidées) et dit si elles sont obsolètes ; `null` si aucune. */
export const lirePropositions = async (
  deps: { documents: StockageDocuments },
  revue: { id: string; piecesJointes: readonly PieceJointe[] },
): Promise<Result<VuePropositions | null, ErreurCommande>> => {
  const piece = revue.piecesJointes.find((p) => p.nom === nomPropositions(revue.id))
  if (piece === undefined) return ok(null)
  const octets = await deps.documents.lire(piece.chemin)
  if (octets === undefined) return err(validation('propositions', 'propositions_invalides'))
  const p = propositionsDepuisMarkdown(octets, revue.id)
  if (!p.ok) return p
  const t = await lireTranscription(deps, revue)
  if (!t.ok) return t
  return ok({ propositions: p.valeur, piece, obsolete: t.valeur === null || t.valeur.empreinte !== p.valeur.transcription })
}

/** Requête : issues et actions proposées pour une revue, pour l'architecte et le décideur. */
export const lirePropositionsRevue =
  (deps: DepsEcriture & { documents: StockageDocuments }) =>
  async (entree: { revue: InstanceId }): Promise<Result<VuePropositions | null, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePropositionsRevue', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'instance')
    return revue.ok ? lirePropositions(deps, revue.valeur) : revue
  }
