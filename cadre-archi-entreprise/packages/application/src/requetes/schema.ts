import { disposer, err, NiveauSchema, ok, type Disposition, type IniId, type PieceJointe, type Result, type SourceSchema } from '@cadre/domaine'
import { charger, validation, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import { lireSource } from '../commandes/schemas.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { nomPptxSchema, nomSourceSchema } from '../schemas/source.ts'

export type VueSchema = {
  readonly source: SourceSchema
  readonly disposition: Disposition
  readonly pptx: PieceJointe | null
  readonly fichierSource: PieceJointe
}

/**
 * Schéma conservé d'un niveau, avec sa disposition (même géométrie que le pptx). `null` : pas encore généré.
 * Une source illisible (modifiée à la main) est une erreur de validation, pas une absence.
 */
export const lireSchema =
  (deps: DepsEcriture & { documents: StockageDocuments }) =>
  async (entree: { initiative: IniId; niveau: SourceSchema['niveau'] }): Promise<Result<VueSchema | null, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSchema', entree.initiative)
    if (!acces.ok) return acces
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return err(validation('niveau', 'niveau_inconnu'))
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    const fichierSource = initiative.valeur.piecesJointes.find((p) => p.nom === nomSourceSchema(niveau.data, initiative.valeur.id))
    if (fichierSource === undefined) return ok(null)
    const source = await lireSource(deps, initiative.valeur, niveau.data)
    if (!source.ok) return source
    const pptx = initiative.valeur.piecesJointes.find((p) => p.nom === nomPptxSchema(niveau.data, initiative.valeur.id)) ?? null
    return ok({ source: source.valeur, disposition: disposer(source.valeur), pptx, fichierSource })
  }
