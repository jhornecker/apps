import { dispositionDe, ecartSchemas, err, NiveauSchema, ok, type Disposition, type EcartSchemas, type IniId, type Initiative, type PieceJointe, type Result, type SourceSchema } from '@cadre/domaine'
import { charger, validation, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import { lireSource } from '../commandes/schemas.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { nomPptxSchema, nomSourceFace } from '../schemas/source.ts'

/** Première et dernière version d'une face : genèse (origine et date), dernière écriture (date, origine) et son auteur (`ajoutePar`). */
export type DerniereVersion = {
  readonly genese: { readonly origine: SourceSchema['origine']; readonly le: string }
  readonly le: string
  readonly origine: SourceSchema['origine']
  readonly par: string
}

export type VueCible = {
  readonly source: SourceSchema
  readonly disposition: Disposition
  readonly fichier: PieceJointe
  readonly revision: number
  readonly derniereVersion: DerniereVersion
}

export type VueSchema = {
  readonly source: SourceSchema
  readonly disposition: Disposition
  readonly pptx: PieceJointe | null
  readonly fichierSource: PieceJointe
  readonly revision: number
  readonly derniereVersion: DerniereVersion
  /** Face cible enregistrée à part de l'actuel, sinon nul. */
  readonly cible: VueCible | null
  /** Écart actuel → cible, calculé à chaque lecture ; nul sans cible. */
  readonly ecart: EcartSchemas | null
}

const derniereVersionDe = (source: SourceSchema, fichier: PieceJointe): DerniereVersion => ({
  genese: source.genese ?? { origine: source.origine, le: source.genereLe }, le: source.genereLe, origine: source.origine, par: fichier.ajoutePar,
})

const pieceDe = (initiative: Initiative, nom: string): PieceJointe | undefined => initiative.piecesJointes.find((p) => p.nom === nom)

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
    const fichierSource = pieceDe(initiative.valeur, nomSourceFace(niveau.data, initiative.valeur.id, 'actuel'))
    if (fichierSource === undefined) return ok(null)
    const source = await lireSource(deps, initiative.valeur, niveau.data)
    if (!source.ok) return source
    const pptx = pieceDe(initiative.valeur, nomPptxSchema(niveau.data, initiative.valeur.id)) ?? null
    const fichierCible = pieceDe(initiative.valeur, nomSourceFace(niveau.data, initiative.valeur.id, 'cible'))
    let cible: VueCible | null = null
    if (fichierCible !== undefined) {
      const lue = await lireSource(deps, initiative.valeur, niveau.data, 'cible')
      if (!lue.ok) return lue
      cible = { source: lue.valeur, disposition: dispositionDe(lue.valeur), fichier: fichierCible, revision: lue.valeur.revision, derniereVersion: derniereVersionDe(lue.valeur, fichierCible) }
    }
    return ok({
      source: source.valeur, disposition: dispositionDe(source.valeur), pptx, fichierSource, revision: source.valeur.revision,
      derniereVersion: derniereVersionDe(source.valeur, fichierSource), cible, ecart: cible === null ? null : ecartSchemas(source.valeur, cible.source),
    })
  }
