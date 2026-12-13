import { err, ok, SuiviEndoflife, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsSeuilsNotation } from '../requetes/notation.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { listeProduits, validerProduit } from './produits-endoflife.ts'
import type { DepsCycleDeVie } from './synchroniser-technologies.ts'

export type EntreeRattacherTechnologie = {
  id: string
  /** Produit de la liste officielle, ou `null`. */
  produitEndoflife: string | null
  /** `manuel` : « pas suivi par endoflife.date », ou `null`. Les deux champs nuls remettent « non rattachée » (« Annuler »). */
  suiviEndoflife: string | null
}

type SuiviPose = Technologie['suiviEndoflife']

/** Valeurs présentes et cohérentes : suivi `manuel` et produit s'excluent ; un produit posé est validé sur son motif. */
const lireRattachement = (entree: EntreeRattacherTechnologie): Result<{ suivi: SuiviPose; produit: string | null }, ErreurCommande> => {
  if (entree.produitEndoflife === undefined) return err(validation('produitEndoflife', 'valeur_invalide'))
  if (entree.suiviEndoflife === undefined) return err(validation('suiviEndoflife', 'valeur_invalide'))
  const suivi = entree.suiviEndoflife === null ? null : SuiviEndoflife.safeParse(entree.suiviEndoflife)
  if (suivi !== null && !suivi.success) return err(validation('suiviEndoflife', 'valeur_invalide'))
  const motif = entree.produitEndoflife === null ? null : validerProduit({ etat: 'libre', raison: 'desactivee' }, entree.produitEndoflife)
  if (motif !== null && !motif.ok) return motif
  if (motif !== null && suivi !== null) return err(validation('suiviEndoflife', 'suivi_incoherent'))
  return ok({ suivi: suivi === null ? null : suivi.data, produit: motif === null ? null : motif.valeur })
}

/** Contrôles avant écriture : un produit qui change est validé contre la liste (RG-RAT-05). */
const controlerRattachement = async (
  deps: DepsEcriture & DepsCycleDeVie & DepsSeuilsNotation, entree: EntreeRattacherTechnologie,
): Promise<Result<{ suivi: SuiviPose; produit: string | null }, ErreurCommande>> => {
  const lu = lireRattachement(entree)
  if (!lu.ok) return lu
  const { produit } = lu.valeur
  if (produit === null) return lu
  const actuel = await charger(deps.depot, entree.id, 'technologie')
  if (!actuel.ok) return actuel
  if (actuel.valeur.statut === 'active' && actuel.valeur.produitEndoflife !== produit) {
    const valide = validerProduit(await listeProduits(deps)(), produit)
    if (!valide.ok) return valide
  }
  return lu
}

/**
 * Rattache une technologie à endoflife.date (UX-E10-F15, RG-RAT-03 à 06, 11 ; LLD N15-4, N15-5) : architecte, rôle contrôlé d'abord ;
 * technologie active seulement (`etat_incompatible`). Produit et `manuel` ensemble : `suivi_incoherent`. Un produit qui change est validé
 * (motif, puis liste) ; un produit égal à l'actuel ne l'est pas (RG-RAT-05). Rien n'est appelé : les dates arrivent à la synchronisation (RG-RAT-12).
 * Rien ne change : aucune écriture.
 */
export const rattacherTechnologie =
  (deps: DepsEcriture & DepsCycleDeVie & DepsSeuilsNotation) =>
  async (entree: EntreeRattacherTechnologie): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'rattacherTechnologie', entree.id)
    if (!acces.ok) return acces
    const pre = await controlerRattachement(deps, entree)
    if (!pre.ok) return pre
    const { suivi, produit } = pre.valeur
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'technologie')
      if (!lu.ok) return lu
      const tech = lu.valeur
      if (tech.statut !== 'active') return err({ code: 'etat_incompatible', id: tech.id, statut: tech.statut })
      const suiviPose = suivi
      if (tech.produitEndoflife === produit && tech.suiviEndoflife === suiviPose) return ok(tech)
      const ecrit = await enregistrer(deps, { ...tech, produitEndoflife: produit, suiviEndoflife: suiviPose }, acces.valeur.id, noteAction('rattacherTechnologie'))
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
