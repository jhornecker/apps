import type { CouleurStatut } from '~/utils/statuts'

/** Forme de `GET /objets/:id/lots` telle que le front la lit (le contrat complet est côté API). */
export type LienLotApi =
  | { type: 'touche'; cible: string; nature: string }
  | { type: 'depend_de'; cible: string; nature: string; criticite: string; justification: string | null; livrableAttendu: string | null }
export type PeriodeApi = { debut: string; fin: string }
export type LotInitApi = {
  id: string; titre: string; statut: string; livrables: string | null; dureeTrimestres: number | null; liens: readonly LienLotApi[]
  statutsAtteignables: readonly string[]; supprimable: boolean; alertes: readonly string[]; periode: PeriodeApi | null
  alertesDependances?: readonly { code: string; niveau: 'rouge' | 'orange'; cible: string; classeePar: string | null }[]
}
export type ConsolidationApi = {
  lots: readonly { id: string | null; statut: string; implicite: boolean; periode: PeriodeApi | null; alerte: string | null }[]
  implicite: boolean; periode: PeriodeApi | null; avancement: { livres: number; total: number }
  etat: 'non_demarree' | 'en_cours' | 'livree'; alerte: 'orange' | 'rouge' | null
}
export type LotsInitiativeApi = { initiative: string; etape: string; modifiable: boolean; demarrage: string | null; dureeTrimestres: number | null; minimum: number; reste: number; lots: readonly LotInitApi[]; consolidation: ConsolidationApi }

export const STATUTS_LOT = ['a_planifier', 'planifie', 'en_cours', 'livre', 'abandonne'] as const

const COULEURS_LOT: Readonly<Record<string, CouleurStatut>> = { a_planifier: 'brouillon', planifie: 'attente', en_cours: 'derogation', livre: 'conforme', abandonne: 'brouillon' }
const COULEURS_ETAT: Readonly<Record<string, CouleurStatut>> = { non_demarree: 'brouillon', en_cours: 'attente', livree: 'conforme' }
const COULEURS_ALERTE: Readonly<Record<string, CouleurStatut>> = { orange: 'attente', rouge: 'ecart' }

export const couleurStatutLot = (statut: string): CouleurStatut => COULEURS_LOT[statut] ?? 'brouillon'
export const couleurEtat = (etat: string): CouleurStatut => COULEURS_ETAT[etat] ?? 'brouillon'
export const couleurAlerte = (niveau: string): CouleurStatut => COULEURS_ALERTE[niveau] ?? 'brouillon'

/** Part d'avancement en pourcentage entier (0 si rien à livrer) : affichage seulement, le calcul fait foi côté serveur. */
export const pourcentage = (a: { livres: number; total: number }): number => (a.total === 0 ? 0 : Math.round((a.livres / a.total) * 100))

/** Dépendances (« dépend de ») d'un lot, dans l'ordre déclaré. */
export const dependances = (lot: Pick<LotInitApi, 'liens'>): readonly Extract<LienLotApi, { type: 'depend_de' }>[] =>
  lot.liens.filter((l): l is Extract<LienLotApi, { type: 'depend_de' }> => l.type === 'depend_de')

/** Applications touchées par un lot. */
export const touches = (lot: Pick<LotInitApi, 'liens'>): readonly Extract<LienLotApi, { type: 'touche' }>[] =>
  lot.liens.filter((l): l is Extract<LienLotApi, { type: 'touche' }> => l.type === 'touche')

/** Un lot est désigné par `INI-009-L1` (cible d'une dépendance) ; une initiative entière par `INI-009`. */
export const estCibleLot = (cible: string): boolean => /^INI-\d{3,}-L\d+$/.test(cible)

/** Livrables d'un lot : une ligne = un livrable (le champ reste une seule chaîne côté serveur). */
export const livrablesDe = (lot: Pick<LotInitApi, 'livrables'>): readonly string[] =>
  (lot.livrables ?? '').split('\n').map((l) => l.trim()).filter((l) => l !== '')

export const LIVRABLES_VISIBLES = 5

/** Une dépendance vers une décision n'est plus créée depuis l'écran des lots ; celles qui existent restent lisibles. */
export const estCibleDecision = (cible: string): boolean => /^(?:DEC|ADR)-\d{3,}$/.test(cible)

/** Alertes d'un lot, à plat : alertes de cycle de vie et alertes de dépendances (niveau, cible). */
export type AlerteAffichee = { code: string; niveau: 'rouge' | 'orange'; cible: string | null; lot: string }
export const alertesAffichees = (lots: readonly LotInitApi[]): readonly AlerteAffichee[] =>
  lots.flatMap((l) => [
    ...l.alertes.map((code): AlerteAffichee => ({ code, niveau: 'orange', cible: null, lot: l.id })),
    ...(l.alertesDependances ?? []).map((a): AlerteAffichee => ({ code: a.code, niveau: a.niveau, cible: a.cible, lot: l.id })),
  ])
