import type { ChoixEquipeApi, EquipeLueApi } from '~/utils/equipes'
import type { CouleurStatut } from '~/utils/statuts'

/** Forme de `GET /objets/:id/lots` telle que le front la lit (le contrat complet est côté API). */
export type LienLotApi =
  | { type: 'touche'; cible: string; nature: string }
  | { type: 'depend_de'; cible: string; nature: string; criticite: string; justification: string | null; livrableAttendu: string | null }
export type PeriodeApi = { debut: string; fin: string }
export type LotInitApi = {
  id: string; titre: string; statut: string; livrables: string | null; dureeTrimestres: number | null; liens: readonly LienLotApi[]
  statutsAtteignables: readonly string[]; supprimable: boolean; alertes: readonly string[]; periode: PeriodeApi | null
  /** UX-E12-L1 et L2 : trimestre saisi (`null` : à la suite), équipe, lot précédent d'un lot « à la suite » (`null` : il suit le démarrage de l'initiative). */
  demarrage?: string | null; equipe?: string | null; suiteDe?: string | null
  /** Équipe propre du lot (déclarée ou ancien texte non reconnu) et équipe qui le porte (la sienne, sinon celle de l'initiative). */
  equipePropre?: EquipeLueApi | null; equipeEffective?: EquipeLueApi | null
  taille?: string | null; chargeJh?: number | null; confiance?: string | null
  alertesDependances?: readonly { code: string; niveau: 'rouge' | 'orange'; cible: string; classeePar: string | null }[]
}
export type ConsolidationApi = {
  lots: readonly { id: string | null; statut: string; implicite: boolean; periode: PeriodeApi | null; alerte: string | null }[]
  implicite: boolean; periode: PeriodeApi | null; avancement: { livres: number; total: number }
  etat: 'non_demarree' | 'en_cours' | 'livree'; alerte: 'orange' | 'rouge' | null
}
export type LotsInitiativeApi = { initiative: string; etape: string; modifiable: boolean; demarrage: string | null; dureeTrimestres: number | null; minimum: number; reste: number; lots: readonly LotInitApi[]; consolidation: ConsolidationApi
  /** Équipe affectée à l'initiative (ses lots en héritent) et équipes proposées à la saisie, groupées par le serveur. */
  equipeInitiative?: EquipeLueApi | null; choixEquipes?: readonly ChoixEquipeApi[]
  /** Capacité active : un lot peut porter des jours estimés. */
  estimationJours?: boolean
}

const COULEURS_LOT: Readonly<Record<string, CouleurStatut>> = { a_planifier: 'brouillon', planifie: 'attente', en_cours: 'derogation', livre: 'conforme', abandonne: 'brouillon' }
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

/**
 * Taille de l'initiative après enregistrement d'une durée de lot, si elle doit grandir pour la contenir (`null` sinon). Simple information avant envoi :
 * le serveur recalcule et fait foi.
 */
export const croissanceTaille = (dureeLot: number, voulue: number, reste: number | undefined, dureeInitiative: number | null | undefined): number | null => {
  if (reste === undefined || dureeInitiative === null || dureeInitiative === undefined) return null
  const manque = voulue - dureeLot - reste
  return manque > 0 ? dureeInitiative + manque : null
}
