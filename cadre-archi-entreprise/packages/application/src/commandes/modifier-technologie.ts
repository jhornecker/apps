import { CategorieTechnologie, err, ok, ProduitEndoflife, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsSeuilsNotation } from '../requetes/notation.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { listeProduits, validerProduit } from './produits-endoflife.ts'
import type { DepsCycleDeVie } from './synchroniser-technologies.ts'

export type EntreeModifierTechnologie = {
  id: string
  titre?: string | undefined
  categorie?: string | undefined
  /** `null` : le produit est retiré (la technologie n'est plus synchronisée). */
  produitEndoflife?: string | null | undefined
}

/** Modifie le nom, la catégorie ou le produit endoflife.date d'une technologie active (UX-E10-F04, RG-TEC-11) : architecte. Sans changement, rien n'est écrit.
 * UX-E10-F15 : un produit qui change est validé contre la liste officielle (N15-4) ; un produit égal à l'actuel n'est jamais revalidé (RG-RAT-05) ;
 * poser un produit efface `manuel` (N15-5). */
export const modifierTechnologie =
  (deps: DepsEcriture & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (entree: EntreeModifierTechnologie): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierTechnologie', entree.id)
    if (!acces.ok) return acces
    if (entree.titre === undefined && entree.categorie === undefined && entree.produitEndoflife === undefined) return err(validation('', 'aucun_champ'))
    const champs: Partial<Technologie> = {}
    if (entree.titre !== undefined) {
      const titre = entree.titre.trim()
      if (titre === '' || titre.length > 200) return err(validation('titre', 'valeur_invalide'))
      champs.titre = titre
    }
    if (entree.categorie !== undefined) {
      const c = CategorieTechnologie.safeParse(entree.categorie)
      if (!c.success) return err(validation('categorie', 'valeur_invalide'))
      champs.categorie = c.data
    }
    if (entree.produitEndoflife !== undefined) {
      const p = entree.produitEndoflife === null ? null : ProduitEndoflife.safeParse(entree.produitEndoflife)
      if (p !== null && !p.success) return err(validation('produitEndoflife', 'valeur_invalide'))
      champs.produitEndoflife = p === null ? null : p.data
      if (p !== null) {
        // RG-RAT-05 : seul un produit qui change est validé contre la liste (lue hors du verrou : un appel réseau ne le tient pas).
        const actuel = await charger(deps.depot, entree.id, 'technologie')
        if (actuel.ok && actuel.valeur.produitEndoflife !== p.data) {
          const valide = validerProduit(await listeProduits(deps)(), p.data)
          if (!valide.ok) return valide
        }
        champs.suiviEndoflife = null
      }
    }
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'technologie')
      if (!lu.ok) return lu
      const tech = lu.valeur
      if (tech.statut !== 'active') return err({ code: 'etat_incompatible', id: tech.id, statut: tech.statut })
      const change = (Object.keys(champs) as (keyof typeof champs)[]).some((k) => champs[k] !== tech[k])
      if (!change) return ok(tech)
      const ecrit = await enregistrer(deps, { ...tech, ...champs }, acces.valeur.id, noteAction('modifierTechnologie'))
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
