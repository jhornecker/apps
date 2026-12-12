import { comparerIds } from './ordre-ids.ts'
import type { ArcPrerequis } from './ordre-construction.ts'
import { indexDe, type Trimestre } from './temps.ts'

/**
 * Conflits de dates de l'ordre de construction : fonction **pure et déterministe**. Un lien « source attend cible » est en conflit quand les deux
 * initiatives sont placées et que le prérequis (cible) démarre **après** l'initiative qui l'attend (source). Un signal : rien ne bloque.
 * - Un lien dont une des deux extrémités n'est pas placée n'est ni tenu ni en conflit (on ne devine pas une date).
 * - Un lien interne à une boucle de dépendances n'est pas évalué : la boucle est déjà à trancher, ses dates n'ont pas de sens avant.
 * - `ecart` est le nombre de trimestres de retard du prérequis (au moins 1).
 */
export type NoeudDate = { readonly id: string; readonly demarrage: Trimestre | null }
export type ConflitDate = { readonly amont: string; readonly aval: string; readonly ecart: number }
export type ConflitsDates = {
  readonly conflits: readonly ConflitDate[]
  /** Liens évalués (deux extrémités placées, hors boucle) dont le prérequis ne démarre pas après l'initiative qui l'attend. */
  readonly liensTenus: number
  /** Prérequis qui retarde le plus d'initiatives (égalité : le plus grand retard cumulé, puis ID), `null` sans conflit. */
  readonly pointBloquant: { readonly initiative: string; readonly touchees: number } | null
}

export const calculerConflitsDates = (noeuds: readonly NoeudDate[], prerequis: readonly ArcPrerequis[], dansBoucle: ReadonlySet<string>): ConflitsDates => {
  const demarrage = new Map(noeuds.map((n) => [n.id, n.demarrage] as const))
  const vus = new Set<string>()
  const conflits: ConflitDate[] = []
  let liensTenus = 0
  for (const p of prerequis) {
    const cle = `${p.source}>${p.cible}`
    if (p.source === p.cible || vus.has(cle) || (dansBoucle.has(p.source) && dansBoucle.has(p.cible))) continue
    vus.add(cle)
    const aval = demarrage.get(p.source) ?? null
    const amont = demarrage.get(p.cible) ?? null
    if (aval === null || amont === null) continue
    const ecart = indexDe(amont) - indexDe(aval)
    if (ecart > 0) conflits.push({ amont: p.cible, aval: p.source, ecart })
    else liensTenus += 1
  }
  conflits.sort((x, y) => y.ecart - x.ecart || comparerIds(x.amont, y.amont) || comparerIds(x.aval, y.aval))
  const parAmont = new Map<string, { touchees: number; retard: number }>()
  for (const c of conflits) {
    const v = parAmont.get(c.amont) ?? { touchees: 0, retard: 0 }
    parAmont.set(c.amont, { touchees: v.touchees + 1, retard: v.retard + c.ecart })
  }
  const [meilleur] = [...parAmont.entries()].sort((x, y) => y[1].touchees - x[1].touchees || y[1].retard - x[1].retard || comparerIds(x[0], y[0]))
  return { conflits, liensTenus, pointBloquant: meilleur === undefined ? null : { initiative: meilleur[0], touchees: meilleur[1].touchees } }
}
