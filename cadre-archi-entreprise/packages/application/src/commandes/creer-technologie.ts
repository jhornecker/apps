import { CategorieTechnologie, err, ok, ProduitEndoflife, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { enEcriture, enregistrer, noteAction, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeCreerTechnologie = { titre: string; categorie: string; produitEndoflife?: string | null | undefined; corps?: string | undefined }

/** Crée une technologie du catalogue (UX-E10-F04, RG-TEC-01, 11) : architecte ; active, sans version ; le produit posé vaut confirmation (LLD N4-4). */
export const creerTechnologie =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerTechnologie): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerTechnologie')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    // Même nettoyage et même borne que `modifierTechnologie`.
    const titre = typeof entree.titre === 'string' ? entree.titre.trim() : ''
    if (titre === '' || titre.length > 200) return err(validation('titre', 'valeur_invalide'))
    const categorie = CategorieTechnologie.safeParse(entree.categorie)
    if (!categorie.success) return err(validation('categorie', 'valeur_invalide'))
    const produit = entree.produitEndoflife === undefined || entree.produitEndoflife === null ? null : ProduitEndoflife.safeParse(entree.produitEndoflife)
    if (produit !== null && !produit.success) return err(validation('produitEndoflife', 'valeur_invalide'))
    return enEcriture(async () => {
      const id = await prochainId(deps.depot, 'technologie')
      const jour = deps.horloge.aujourdhui()
      const ecrit = await enregistrer(
        deps,
        { id, type: 'technologie', statut: 'active', titre, categorie: categorie.data, produitEndoflife: produit?.data ?? null, corps: entree.corps ?? '', creeLe: jour, creePar: auteur },
        auteur,
        noteAction('creerTechnologie'),
      )
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
