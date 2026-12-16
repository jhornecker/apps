import type { CouleurStatut } from '~/utils/statuts'
import type { LienLotApi, LotInitApi } from '~/api/roadmap.types'

export type { LienLotApi, PeriodeApi, LotInitApi, ConsolidationApi, LotsInitiativeApi } from '~/api/roadmap.types'

const COULEURS_LOT: Readonly<Record<string, CouleurStatut>> = { a_planifier: 'brouillon', planifie: 'attente', en_cours: 'nuance', livre: 'conforme', abandonne: 'brouillon' }
const COULEURS_ETAT: Readonly<Record<string, CouleurStatut>> = { non_demarree: 'brouillon', en_cours: 'attente', livree: 'conforme' }

export const couleurStatutLot = (statut: string): CouleurStatut => COULEURS_LOT[statut] ?? 'brouillon'
export const couleurEtat = (etat: string): CouleurStatut => COULEURS_ETAT[etat] ?? 'brouillon'

/** Part d'avancement en pourcentage entier (0 si rien à livrer) : affichage seulement, le calcul fait foi côté serveur. */
export const pourcentage = (a: { livres: number; total: number }): number => (a.total === 0 ? 0 : Math.round((a.livres / a.total) * 100))

/** Dépendances (« dépend de ») d'un lot, dans l'ordre déclaré. */
export const dependances = (lot: Pick<LotInitApi, 'liens'>): readonly Extract<LienLotApi, { type: 'depend_de' }>[] =>
  lot.liens.filter((l): l is Extract<LienLotApi, { type: 'depend_de' }> => l.type === 'depend_de')

/** Applications touchées par un lot. */
export const touches = (lot: Pick<LotInitApi, 'liens'>): readonly Extract<LienLotApi, { type: 'touche' }>[] =>
  lot.liens.filter((l): l is Extract<LienLotApi, { type: 'touche' }> => l.type === 'touche')

/** Livrables d'un lot : une ligne = un livrable (le champ reste une seule chaîne côté serveur). */
export const livrablesDe = (lot: Pick<LotInitApi, 'livrables'>): readonly string[] =>
  (lot.livrables ?? '').split('\n').map((l) => l.trim()).filter((l) => l !== '')

export const LIVRABLES_VISIBLES = 5

/** Alertes d'un lot, à plat : alertes de cycle de vie et alertes de dépendances (niveau, cible). */
export type AlerteAffichee = { code: string; niveau: 'rouge' | 'orange'; cible: string | null; lot: string }
export const alertesAffichees = (lots: readonly LotInitApi[]): readonly AlerteAffichee[] =>
  lots.flatMap((l) => [
    ...l.alertes.map((code): AlerteAffichee => ({ code, niveau: 'orange', cible: null, lot: l.id })),
    ...(l.alertesDependances ?? []).map((a): AlerteAffichee => ({ code: a.code, niveau: a.niveau, cible: a.cible, lot: l.id })),
  ])

/** UX-E12-L2 : code de l'alerte non bloquante d'un lot daté avant le démarrage de l'initiative (servie par le serveur). */
export const ALERTE_AVANT_DEMARRAGE = 'lot_avant_demarrage'
export const avantDemarrage = (lot: Pick<LotInitApi, 'alertes'>): boolean => lot.alertes.includes(ALERTE_AVANT_DEMARRAGE)

/** Ce qu'un lot compte dans la somme des lots, comme le serveur : un lot sans taille compte un trimestre, un lot abandonné ne compte plus. */
export const compteDuLot = (lot: Pick<LotInitApi, 'statut' | 'dureeTrimestres'> | undefined): number =>
  lot === undefined || lot.statut === 'abandonne' ? 0 : (lot.dureeTrimestres ?? 1)

/**
 * Taille de l'initiative après enregistrement d'une durée de lot, si elle doit grandir pour la contenir (`null` sinon : elle ne change pas). Simple information avant envoi :
 * le serveur recalcule et fait foi. `dureeLot` est ce que le lot compte aujourd'hui (`compteDuLot`, 0 pour un lot à créer), `voulue` ce qu'il comptera.
 */
export const croissanceTaille = (dureeLot: number, voulue: number, reste: number | undefined, dureeInitiative: number | null | undefined, sansLotActif = false): number | null => {
  if (reste === undefined || dureeInitiative === null || dureeInitiative === undefined) return null
  // Sans lot actif, l'initiative garde sa taille (lot implicite) : le premier lot ne la fait grandir que s'il la dépasse à lui seul (comme le serveur).
  const somme = sansLotActif ? voulue : dureeInitiative - reste - dureeLot + voulue
  return somme > dureeInitiative ? somme : null
}
