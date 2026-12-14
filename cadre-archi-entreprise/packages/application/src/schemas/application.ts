import { type Application, type NiveauSchema, type PieceJointe, type SourceSchema } from '@cadre/domaine'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { nomSourceSchema, sourceDepuisMarkdown } from './source.ts'

// Schéma C1 / C2 propre à une application (UX-E22-F08, LLD docs/lld/editeur-graphe-c1c2.md § 2.10) : pièce jointe de l'application,
// même nom et même format que la source de l'actuel d'une initiative (`schema-<niveau>-<APP>.source.md`), sans pptx.

/** Nom de la source d'un niveau du schéma d'une application. */
export const nomSourceSchemaApplication = (niveau: NiveauSchema, app: string): string => nomSourceSchema(niveau, app)

export type EtatSchemaApplication = {
  /** Source relue et revalidée ; absente : jamais enregistrée, ou fichier illisible (modifié hors application). */
  readonly source: SourceSchema | undefined
  readonly piece: PieceJointe | undefined
  /** Révision courante (0 sans source lisible : le prochain enregistrement la remplace). */
  readonly revision: number
  /** Auteur de la dernière écriture (`ajoutePar` de la pièce). */
  readonly par: string
}

/** État du schéma enregistré d'un niveau : la source relue (revalidée par zod et les règles du niveau), sa révision et son auteur. */
export const etatSchemaApplication = async (
  deps: { documents: StockageDocuments }, app: Pick<Application, 'id' | 'piecesJointes'>, niveau: NiveauSchema,
): Promise<EtatSchemaApplication> => {
  const piece = app.piecesJointes.find((p) => p.nom === nomSourceSchemaApplication(niveau, app.id))
  if (piece === undefined) return { source: undefined, piece: undefined, revision: 0, par: '' }
  const octets = await deps.documents.lire(piece.chemin)
  const lue = octets === undefined ? undefined : sourceDepuisMarkdown(octets, niveau, 'actuel')
  const source = lue?.ok === true ? lue.valeur : undefined
  return { source, piece, revision: source?.revision ?? 0, par: piece.ajoutePar }
}
