import { ok, ProduitEndoflife, propositionProduit, PropositionProduit, rechercherProduits as rechercherDansListe, vouliezVousDire, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { listeProduits } from '../commandes/produits-endoflife.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DepsCycleDeVie } from '../commandes/synchroniser-technologies.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'
import type { DepsSeuilsNotation } from './notation.ts'

/** Borne du nom et de la saisie (LLD N15-7), reprise par l'API. */
export const MAX_RECHERCHE_PRODUIT = 80

export const SortieRechercheProduits = z.strictObject({
  /** État de la liste officielle : `verifiee` (éventuellement `ancienne`) ou `libre` (raison `desactivee` | `indisponible`). */
  liste: z.strictObject({ etat: z.enum(['verifiee', 'libre']), raison: z.enum(['desactivee', 'indisponible']).nullable(), ancienne: z.boolean() }),
  proposition: PropositionProduit.nullable(),
  resultats: z.array(ProduitEndoflife),
  /** La saisie est un produit connu (liste disponible), ou un nom valide au motif (mode libre). */
  connu: z.boolean(),
  /** La saisie **normalisée** (sans accent ni majuscule) quand elle est un produit connu ou valide au motif ; sinon nul. C'est la valeur que le front envoie. */
  retenu: ProduitEndoflife.nullable(),
  vouliezVousDire: z.array(ProduitEndoflife),
})
export type SortieRechercheProduits = z.infer<typeof SortieRechercheProduits>

export type EntreeRechercherProduits = { nom?: string | undefined; q?: string | undefined }

/**
 * Recherche d'un produit endoflife.date (UX-E10-F15, RG-RAT-01 à 03 ; LLD N15-7) : tout rôle reconnu. Rend la proposition faite d'après le nom,
 * les résultats de la recherche (une recherche vide rend les voisins de la proposition) et, pour une saisie inconnue, « Vouliez-vous dire ».
 * Liste indisponible ou désactivée : mode libre, aucun résultat, proposition non vérifiée.
 */
export const rechercherProduitsEndoflife =
  (deps: DepsRequete & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (entree: EntreeRechercherProduits = {}): Promise<Result<SortieRechercheProduits, ErreurCommande>> => {
    const acces = autoriser(deps, 'rechercherProduitsEndoflife')
    if (!acces.ok) return acces
    const nom = (entree.nom ?? '').slice(0, MAX_RECHERCHE_PRODUIT)
    const q = (entree.q ?? '').slice(0, MAX_RECHERCHE_PRODUIT)
    const liste = await listeProduits(deps)()
    const saisie = q.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
    if (liste.etat === 'libre') {
      const libreValide = saisie !== '' && ProduitEndoflife.safeParse(saisie).success
      return ok({
        liste: { etat: 'libre', raison: liste.raison, ancienne: false },
        proposition: propositionProduit(nom, null),
        resultats: [],
        connu: libreValide,
        retenu: libreValide ? saisie : null,
        vouliezVousDire: [],
      })
    }
    const proposition = propositionProduit(nom, liste.produits)
    const connu = saisie !== '' && liste.produits.includes(saisie)
    const voisins = (): string[] => {
      if (proposition === null) return []
      const proches = rechercherDansListe(liste.produits, proposition.produit)
      return proches.length > 0 ? proches : vouliezVousDire(liste.produits, proposition.produit, 10)
    }
    return ok({
      liste: { etat: 'verifiee', raison: null, ancienne: liste.ancienne },
      proposition,
      resultats: saisie === '' ? voisins() : rechercherDansListe(liste.produits, saisie),
      connu,
      retenu: connu ? saisie : null,
      vouliezVousDire: saisie === '' || connu ? [] : vouliezVousDire(liste.produits, saisie),
    })
  }
