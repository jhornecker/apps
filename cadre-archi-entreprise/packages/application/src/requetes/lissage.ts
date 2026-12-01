import { dimensionnementStable, err, lisser, ok, ScnId, type DimensionnementStable, type ResultatLissage, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerCapacite } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsCompositions } from './compositions.ts'
import { contexteLissage } from './lissage-contexte.ts'
import type { DepsRequete } from './commun.ts'

export type LotLisse = ResultatLissage['lots'][number] & { readonly titreInitiative: string; readonly titreLot: string | null; readonly priorite: string; readonly placementSource: { readonly debut: string; readonly duree: number } | null }
export type VueLissage = {
  readonly scenario: { readonly id: string; readonly titre: string; readonly portefeuille: string }
  /** Squads fixes du lissage affiché et tolérance de retard (trimestres). */
  readonly squads: number
  readonly tolerance: number
  readonly lots: readonly LotLisse[]
  readonly stats: ResultatLissage['stats']
  readonly stable: Omit<DimensionnementStable, 'resultat'> & { readonly retardMax: number | null }
}

const Entree = z.strictObject({ scenario: ScnId, squads: z.number().int().min(1).max(50).optional(), tolerance: z.number().int().min(0).max(8).optional() })
export type EntreeLireLissage = { scenario: string; squads?: number | undefined; tolerance?: number | undefined }

/**
 * Lissage d'un scénario (L5-E01-F04, RG-CAP-07) : le placement lissé des lots du portefeuille sur des squads fixes, et le **plus petit
 * nombre de squads stables** qui le tient dans la tolérance de retard. Calcul pur et déterministe, rien n'est écrit : le placement
 * ne devient un scénario que par `proposerPlacementLisse`.
 */
export const lireLissage =
  (deps: DepsCompositions & DepsRequete) =>
  async (entree: EntreeLireLissage): Promise<Result<VueLissage, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireLissage', typeof entree.scenario === 'string' ? entree.scenario : undefined)
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const scenario = await deps.index.lire(lu.data.scenario)
    if (scenario?.type !== 'scenario') return err({ code: 'objet_introuvable', id: lu.data.scenario })
    const ctx = await contexteLissage(deps, scenario, { tolerance: lu.data.tolerance })
    if (!ctx.ok) return ctx
    const { entree: e, squadsParDefaut, lots: chiffres } = ctx.valeur
    const squads = lu.data.squads ?? squadsParDefaut
    const r = lisser({ ...e, squads })
    const stable = dimensionnementStable(e)
    const titres = new Map(chiffres.map((l) => [l.cle, l]))
    const sources = ctx.valeur.capacite.placements
    const { resultat, ...reste } = stable
    return ok({
      scenario: { id: scenario.id, titre: scenario.titre, portefeuille: scenario.portefeuille },
      squads, tolerance: e.parametres.toleranceRetardTrimestres,
      lots: r.lots.map((l) => ({
        ...l, titreInitiative: titres.get(l.cle)?.titreInitiative ?? l.initiative, titreLot: titres.get(l.cle)?.titreLot ?? null, priorite: titres.get(l.cle)?.priorite ?? 'p3', placementSource: sources[l.cle] ?? null,
      })),
      stats: r.stats,
      stable: { ...reste, retardMax: resultat?.stats.retardMax ?? null },
    })
  }
