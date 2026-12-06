import { CategorieTechnologie, err, ok, ProduitEndoflife, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeModifierTechnologie = {
  id: string
  titre?: string | undefined
  categorie?: string | undefined
  /** `null` : le produit est retiré (la technologie n'est plus synchronisée). */
  produitEndoflife?: string | null | undefined
}

/** Modifie le nom, la catégorie ou le produit endoflife.date d'une technologie active (UX-E10-F04, RG-TEC-11) : architecte. Sans changement, rien n'est écrit. */
export const modifierTechnologie =
  (deps: DepsEcriture) =>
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
