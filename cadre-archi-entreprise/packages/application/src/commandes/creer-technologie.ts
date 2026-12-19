import { CategorieTechnologie, err, ok, rattachementsAutomatiques, SuiviEndoflife, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsSeuilsNotation } from '../requetes/notation.ts'
import { enEcriture, enregistrer, noteAction, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { listeProduits, validerProduit } from './produits-endoflife.ts'
import type { DepsCycleDeVie } from './synchroniser-technologies.ts'

export type EntreeCreerTechnologie = {
  titre: string
  categorie: string
  produitEndoflife?: string | null | undefined
  /** `manuel` : « pas suivi par endoflife.date » (UX-E10-F15, RG-RAT-04) ; exclusif d'un produit (`suivi_incoherent`). */
  suiviEndoflife?: string | null | undefined
  corps?: string | undefined
}

/**
 * Crée une technologie du catalogue (UX-E10-F04, RG-TEC-01, 11) : architecte ; active, sans version ; le produit posé vaut confirmation (LLD N4-4).
 * UX-E43 R1 : sans produit ni `manuel`, un nom exactement dans la liste est rattaché d'office (note `rattachementAutomatique`).
 * UX-E10-F15 : le produit est validé contre la liste officielle quand elle est disponible (N15-4) ; une création sans produit ni `manuel` reste acceptée (N15-6).
 */
export const creerTechnologie =
  (deps: DepsEcriture & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (entree: EntreeCreerTechnologie): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerTechnologie')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    // Même nettoyage et même borne que `modifierTechnologie`.
    const titre = typeof entree.titre === 'string' ? entree.titre.trim() : ''
    if (titre === '' || titre.length > 200) return err(validation('titre', 'valeur_invalide'))
    const categorie = CategorieTechnologie.safeParse(entree.categorie)
    if (!categorie.success) return err(validation('categorie', 'valeur_invalide'))
    const suivi = entree.suiviEndoflife === undefined || entree.suiviEndoflife === null ? null : SuiviEndoflife.safeParse(entree.suiviEndoflife)
    if (suivi !== null && !suivi.success) return err(validation('suiviEndoflife', 'valeur_invalide'))
    const produitBrut = entree.produitEndoflife ?? null
    let produit: string | null = null
    if (produitBrut !== null) {
      // Le motif d'abord ; la liste (un appel au plus par jour) seulement si le suivi est cohérent.
      const motif = validerProduit({ etat: 'libre', raison: 'desactivee' }, produitBrut)
      if (!motif.ok) return motif
      if (suivi !== null) return err(validation('suiviEndoflife', 'suivi_incoherent'))
      const valide = validerProduit(await listeProduits(deps)(), produitBrut)
      if (!valide.ok) return valide
      produit = valide.valeur
    }
    // Rattachement d'office (UX-E43 R1) : sans produit ni `manuel`, un nom exactement dans la liste officielle (jamais un proche, jamais en cas d'ambiguïté).
    // La liste est lue avant le verrou (appel sortant, en cache) ; les technologies existantes sont relues sous le verrou, pour qu'une création
    // ou un rattachement concurrent du même produit ne donne pas deux technologies rattachées au même produit.
    const liste = produitBrut === null && suivi === null ? await listeProduits(deps)() : null
    return enEcriture(async () => {
      let rattachementAuto = false
      if (liste?.etat === 'verifiee') {
        const existantes = (await deps.depot.lister('technologie')).filter((o): o is Technologie => o.type === 'technologie')
        const nouvelle = rattachementsAutomatiques([...existantes, { id: 'NOUVELLE', titre, statut: 'active', produitEndoflife: null, suiviEndoflife: null }], liste.produits).find((r) => r.technologie === 'NOUVELLE')
        if (nouvelle !== undefined) {
          produit = nouvelle.produit
          rattachementAuto = true
        }
      }
      const id = await prochainId(deps.depot, 'technologie')
      const jour = deps.horloge.aujourdhui()
      const ecrit = await enregistrer(
        deps,
        {
          id, type: 'technologie', statut: 'active', titre, categorie: categorie.data, produitEndoflife: produit, suiviEndoflife: suivi?.data ?? null,
          corps: entree.corps ?? '', creeLe: jour, creePar: auteur,
        },
        auteur,
        noteAction(rattachementAuto ? 'rattachementAutomatique' : 'creerTechnologie'),
      )
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
