import { z } from 'zod'
import { DecisionId, IniId, LotIniId, ScnId } from '../id.ts'
import { CodeParametre } from '../portefeuilles.ts'
import { Placement } from '../consolidation.ts'
import { SquadScenario } from '../capacite.ts'
import { champsCommuns } from './commun.ts'

/** Cycle : brouillon → soumis → elu ; archive. `elu` n'est posé que par l'acceptation d'une décision de planification (ADR projet). */
export const StatutScenario = z.enum(['brouillon', 'soumis', 'elu', 'archive'])
export type StatutScenario = z.infer<typeof StatutScenario>

/** Clé d'un placement : un lot (`INI-009-L1`) ou, pour le lot implicite d'une initiative sans lot, l'initiative (`INI-009`). */
export const CleLot = z.union([LotIniId, IniId])
export type CleLot = z.infer<typeof CleLot>

/** Placement d'un lot dans un scénario : début et durée en trimestres (spec-roadmap › Scénario). */
export const PlacementScenario = z.strictObject({ lot: CleLot, ...Placement.shape })
export type PlacementScenario = z.infer<typeof PlacementScenario>

/**
 * Un scénario : le placement des lots d'un portefeuille. Plusieurs coexistent, un seul est élu. `eluPar` est la décision de
 * planification qui l'a élu ; nul pour la référence créée par la migration (élue sans décision).
 */
export const Scenario = z.strictObject({
  id: ScnId,
  type: z.literal('scenario'),
  statut: StatutScenario,
  portefeuille: CodeParametre,
  placements: z.array(PlacementScenario).max(2000).default([]),
  eluPar: DecisionId.nullable().default(null),
  /** Engagements de squads du scénario (extension Capacité, L5-E01) : s'ajoutent à l'enveloppe du portefeuille. */
  squads: z.array(SquadScenario).max(200).default([]),
  ...champsCommuns,
})
export type Scenario = z.infer<typeof Scenario>
