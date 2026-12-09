import { z } from 'zod'
import type { IniId } from './id.ts'
import { indexDe, trimestreDe, Trimestre, type DateIso } from './temps.ts'
import { statutLotImplicite, type LotInitiative, type StatutLot } from './lots.ts'

// `Trimestre`, `indexDe` et `trimestreDe` vivent dans `temps.ts` (UX-E12-L1 : `lots.ts` en a besoin, sans cycle) et sont réexportés ici.
export { Trimestre, indexDe, trimestreDe } from './temps.ts'

/** Placement d'un lot, lu sur les dates de l'initiative et de ses lots : début et durée en trimestres. */
export const Placement = z.strictObject({ debut: Trimestre, duree: z.number().int().min(1).max(40) })
export type Placement = z.infer<typeof Placement>

/** Trimestre d'une date ISO (`2026-11-30` → `2026-T4`). */
export const trimestreDeDate = (date: DateIso): Trimestre => `${date.slice(0, 4)}-T${String(Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1)}`

/** Trimestres consécutifs. */
export const trimestresDepuis = (debut: Trimestre, nombre: number): readonly Trimestre[] => Array.from({ length: nombre }, (_, i) => trimestreDe(indexDe(debut) + i))

export type Periode = { readonly debut: Trimestre; readonly fin: Trimestre }

/** Plus petite période qui contient toutes les périodes données (`null` si aucune). */
export const periodeEnglobante = (periodes: readonly Periode[]): Periode | null =>
  periodes.reduce<Periode | null>(
    (acc, p) => {
      if (acc === null) return p
      return { debut: indexDe(acc.debut) <= indexDe(p.debut) ? acc.debut : p.debut, fin: indexDe(acc.fin) >= indexDe(p.fin) ? acc.fin : p.fin }
    },
    null,
  )

export const periodeDe = (p: Placement): Periode => ({ debut: p.debut, fin: trimestreDe(indexDe(p.debut) + p.duree - 1) })

export const NIVEAUX_ALERTE = ['orange', 'rouge'] as const
export type NiveauAlerte = (typeof NIVEAUX_ALERTE)[number]

/** La pire alerte : rouge avant orange ; `null` sans alerte. */
export const pireAlerte = (niveaux: readonly (NiveauAlerte | null | undefined)[]): NiveauAlerte | null => {
  let pire: NiveauAlerte | null = null
  for (const n of niveaux) if (n !== null && n !== undefined && (pire === null || NIVEAUX_ALERTE.indexOf(n) > NIVEAUX_ALERTE.indexOf(pire))) pire = n
  return pire
}

export const ETATS_EXECUTION = ['non_demarree', 'en_cours', 'livree'] as const
export type EtatExecution = (typeof ETATS_EXECUTION)[number]

/** Initiative vue par la consolidation : seuls ces champs comptent. */
export type InitiativeConsolidable = { readonly id: IniId; readonly statut: string; readonly lots: readonly LotInitiative[] }

/** Ce que la consolidation reçoit des dates de l'initiative et de ses lots et des contrôles (dépendances, adhérences, portes). */
export type ContexteConsolidation = {
  /** Placements tirés des dates de l'initiative et de ses lots, par ID de lot (par ID d'initiative pour le lot implicite). Vide : aucune période. */
  readonly placements?: Readonly<Record<string, Placement>>
  /** Alerte la plus grave de chaque lot (calculée ailleurs), par ID de lot (ID de l'initiative pour le lot implicite). */
  readonly alertes?: Readonly<Record<string, NiveauAlerte>>
}

export type LotConsolide = {
  /** `null` pour le lot implicite d'une initiative sans lot. */
  readonly id: string | null
  readonly statut: StatutLot
  readonly implicite: boolean
  readonly periode: Periode | null
  readonly alerte: NiveauAlerte | null
}

export type Consolidation = {
  readonly lots: readonly LotConsolide[]
  /** L'initiative n'a aucun lot : un lot implicite unique tient lieu (RG-LOT-02). */
  readonly implicite: boolean
  readonly periode: Periode | null
  readonly avancement: { readonly livres: number; readonly total: number }
  readonly etat: EtatExecution
  readonly alerte: NiveauAlerte | null
}

/**
 * RG-LOT-04 : période, avancement, état d'exécution et pire alerte de l'initiative, **calculés** (jamais saisis) sur ses lots non
 * abandonnés, d'après les dates de l'initiative et de ses lots. Sans lot, le lot implicite unique (RG-LOT-02) porte l'étape de l'initiative.
 * - période : du début le plus tôt à la fin la plus tardive des lots placés (aucune période sans placement) ;
 * - avancement : lots livrés sur lots non abandonnés ;
 * - état : `non_demarree` si aucun lot en cours ou livré ; `livree` si tous les lots non abandonnés sont livrés ; `en_cours` sinon ;
 * - alerte : la pire des alertes des lots non abandonnés.
 */
export const consoliderInitiative = (initiative: InitiativeConsolidable, contexte: ContexteConsolidation = {}): Consolidation => {
  const placements = contexte.placements ?? {}
  const alertes = contexte.alertes ?? {}
  const implicite = initiative.lots.length === 0
  const sources: { id: string | null; cle: string; statut: StatutLot }[] = implicite
    ? [{ id: null, cle: initiative.id, statut: statutLotImplicite(initiative.statut) }]
    : initiative.lots.map((l) => ({ id: l.id, cle: l.id, statut: l.statut }))
  const lots: LotConsolide[] = sources.map((s) => {
    const placement = placements[s.cle]
    return { id: s.id, statut: s.statut, implicite, periode: placement === undefined ? null : periodeDe(placement), alerte: alertes[s.cle] ?? null }
  })
  const actifs = lots.filter((l) => l.statut !== 'abandonne')
  const livres = actifs.filter((l) => l.statut === 'livre').length
  const periodes = actifs.flatMap((l) => (l.periode === null ? [] : [l.periode]))
  const periode: Periode | null = periodeEnglobante(periodes)
  const demarre = actifs.some((l) => l.statut === 'en_cours' || l.statut === 'livre')
  let etat: EtatExecution
  if (actifs.length > 0 && livres === actifs.length) etat = 'livree'
  else if (demarre) etat = 'en_cours'
  else etat = 'non_demarree'
  return { lots, implicite, periode, avancement: { livres, total: actifs.length }, etat, alerte: pireAlerte(actifs.map((l) => l.alerte)) }
}
