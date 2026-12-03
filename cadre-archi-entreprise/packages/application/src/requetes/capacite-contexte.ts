import {
  anneeDeDepart, calculerCapacite, chargerLots, ChargeJh, fenetreDe, finEffective, IniId, LotIniId, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, parametresDuGabarit, PlacementScenario, SquadScenario, TailleMacro,
  type Initiative, type InitiativeCapacite, type LotChiffre, type PretSquad, type ParametragePortefeuilles, type Placement, type Portefeuille, type Result, type Scenario, type Trimestre, type VueCapacite,
} from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { tous } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

/**
 * Hypothèses du bac à sable : des modifications **transitoires** (jamais écrites) appliquées au calcul d'un scénario. Elles
 * permettent le recalcul en direct en comité sans toucher au référentiel (spec-roadmap › Bac à sable).
 */
export const SchemaHypotheses = z.strictObject({
  /** Début et durée d'un lot, à la place de ceux du scénario. */
  placements: z.array(PlacementScenario).max(500).optional(),
  /** Taille ou charge d'un lot ou d'une initiative. */
  tailles: z.array(z.strictObject({ cle: z.union([LotIniId, IniId]), taille: TailleMacro.nullable().optional(), chargeJh: ChargeJh.nullable().optional() })).max(500).optional(),
  /** Lots ou initiatives retirés du calcul. */
  exclus: z.array(z.union([LotIniId, IniId])).max(500).optional(),
  /** Engagements de squads, à la place de ceux du scénario. */
  squads: z.array(SquadScenario).max(200).optional(),
})
export type Hypotheses = z.input<typeof SchemaHypotheses>

export const versInitiativeCapacite = (i: Initiative): InitiativeCapacite => ({
  id: i.id, titre: i.titre, statut: i.statut, priorite: i.priorite, rang: i.rang, taille: i.taille, chargeJh: i.chargeJh, devParTrimestre: i.devParTrimestre, confiance: i.confiance, accompagnementPct: i.accompagnementPct,
  lots: i.lots.map((l) => ({ id: l.id, titre: l.titre, statut: l.statut, taille: l.taille, chargeJh: l.chargeJh, devParTrimestre: l.devParTrimestre, confiance: l.confiance })),
})

const appliquerHypotheses = (initiatives: readonly InitiativeCapacite[], h: z.infer<typeof SchemaHypotheses>): readonly InitiativeCapacite[] => {
  const exclus = new Set<string>(h.exclus ?? [])
  const tailles = new Map((h.tailles ?? []).map((t) => [t.cle as string, t]))
  const poser = <T extends { taille: TailleMacro | null; chargeJh: number | null; devParTrimestre?: number | null | undefined }>(e: T, cle: string): T => {
    const t = tailles.get(cle)
    if (t === undefined) return e
    // Une hypothèse de taille ou de charge remplace les développeurs saisis (qui, sinon, pilotent).
    return { ...e, devParTrimestre: null, taille: t.taille === undefined ? e.taille : t.taille, chargeJh: t.chargeJh === undefined ? e.chargeJh : t.chargeJh }
  }
  return initiatives
    .filter((i) => !exclus.has(i.id))
    .map((i) => ({ ...poser(i, i.id), lots: i.lots.filter((l) => !exclus.has(l.id)).map((l) => poser(l, l.id)) }))
}

/** Ce que le calcul lit d'un scénario : un scénario réel, ou la composition « souhaitée » d'un portefeuille sans élu (sans squad, en brouillon). */
export type ScenarioCapacite = Pick<Scenario, 'portefeuille' | 'placements' | 'squads' | 'statut'>

export type ContexteCapacite = {
  readonly scenario: ScenarioCapacite
  readonly portefeuille: Portefeuille | null
  readonly parametrage: ParametragePortefeuilles
  readonly annee: number
  readonly annees: readonly number[]
  readonly trimestres: readonly Trimestre[]
  readonly initiatives: readonly InitiativeCapacite[]
  readonly placements: Readonly<Record<string, Placement>>
  readonly squads: Scenario['squads']
  readonly lots: readonly LotChiffre[]
  /** Squads prêtées par ce portefeuille à d'autres (scénarios élus), qui se retranchent de sa capacité. */
  readonly prets: readonly PretSquad[]
  readonly vue: VueCapacite
}

/** Squads d'autres portefeuilles empruntées à celui-ci, dans leur scénario **élu** (RG-PF-02 : comptées chez le prêteur). */
const pretsDe = async (deps: DepsPortefeuilles, code: string, parametrage: ParametragePortefeuilles) => {
  const scenarios = await tous(deps.index, 'scenario', 'elu')
  return scenarios
    .filter((s) => s.portefeuille !== code)
    .flatMap((s) => s.squads.filter((q) => q.pretePar === code).map((q) => ({ debut: q.debut, fin: finEffective(q, parametrage.parametresCaf.engagementMinMois) })))
}

/**
 * Charge le portefeuille, ses initiatives et le paramétrage, applique les hypothèses du bac à sable, et calcule la vue de capacité :
 * lecture commune de `lireCapacite`, de la comparaison, du lissage et de l'export. Aucun contrôle d'accès : l'appelant l'a fait.
 */
export const contexteCapacite = async (
  deps: DepsPortefeuilles & { horloge: { aujourdhui(): string } }, scenario: ScenarioCapacite, options: { annee?: number | undefined; hypotheses?: Hypotheses | undefined } = {},
): Promise<Result<ContexteCapacite, ErreurCommande>> => {
  const h = SchemaHypotheses.parse(options.hypotheses ?? {})
  const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
  const parametrage = etat.parametrage
  const portefeuille = parametrage.portefeuilles.find((p) => p.code === scenario.portefeuille) ?? null
  const initiatives = appliquerHypotheses(
    (await tous(deps.index, 'initiative')).filter((i) => i.portefeuille === scenario.portefeuille).map(versInitiativeCapacite).toSorted((a, b) => {
      if (a.id < b.id) return -1
      if (a.id > b.id) return 1
      return 0
    }),
    h,
  )
  const exclus = new Set<string>(h.exclus ?? [])
  const placements: Record<string, Placement> = {}
  for (const p of [...scenario.placements, ...(h.placements ?? [])]) if (!exclus.has(p.lot)) placements[p.lot] = { debut: p.debut, duree: p.duree }
  const squads = h.squads ?? scenario.squads
  const annee = options.annee ?? anneeDeDepart(Object.values(placements).map((p) => p.debut), deps.horloge.aujourdhui())
  const fenetre = fenetreDe(annee)
  const prets = await pretsDe(deps, scenario.portefeuille, parametrage)
  const gabarits = portefeuille?.gabarits ?? []
  const vue = calculerCapacite({
    portefeuille: scenario.portefeuille, trimestres: fenetre.trimestres, parametres: parametrage.parametresCaf, gabarits, enveloppe: portefeuille?.enveloppeSquads ?? null, squads, prets,
    initiatives, accompagnementDefaut: portefeuille?.accompagnementPct ?? null, placements, scenarioElu: scenario.statut === 'elu',
  })
  const annees = [...new Set([annee - 1, annee, annee + 1, annee + 2, ...Object.values(placements).map((p) => Number(p.debut.slice(0, 4)))])].sort((a, b) => a - b)
  const lots = chargerLots(initiatives, parametresDuGabarit(parametrage.parametresCaf, gabarits[0]), portefeuille?.accompagnementPct ?? null, placements)
  return ok({ scenario, portefeuille, parametrage, annee, annees, trimestres: fenetre.trimestres, initiatives, placements, squads, lots, prets, vue })
}

