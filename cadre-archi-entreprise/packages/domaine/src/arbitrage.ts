import type { IniId } from './id.ts'
import type { NatureEcart, OptionArbitrage } from './objets/decision.ts'

/** Ce que l'arbitrage sait d'une initiative : son état et son nombre de lots (seules données utiles aux options). */
export type InitiativeArbitrage = { readonly id: IniId; readonly statut: string; readonly nombreLots: number }

const FINALES: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])
const estFinale = (i: InitiativeArbitrage): boolean => FINALES.has(i.statut)

/** Options de décalage ou d'avance, selon la nature de l'écart. */
const optionsDecalage = (
  nature: NatureEcart,
  initiatives: readonly [InitiativeArbitrage, InitiativeArbitrage],
  jours: number | null,
): readonly OptionArbitrage[] => {
  const [premiere, seconde] = initiatives
  if (nature !== 'dependance_non_tenue') {
    return initiatives.filter((i) => !estFinale(i)).map((i): OptionArbitrage => ({ code: 'decaler', initiative: i.id, jours: null }))
  }
  // On décale la dépendante de l'écart, ou on avance la prérequise ; l'une comme l'autre n'a de sens que si elle n'est pas terminée.
  const options: OptionArbitrage[] = []
  if (!estFinale(premiere)) options.push({ code: 'decaler', initiative: premiere.id, jours })
  if (!estFinale(seconde)) options.push({ code: 'avancer', initiative: seconde.id, jours })
  return options
}

/**
 * Options d'un arbitrage proposé depuis une alerte (L4-E07-F02), **calculées par du code**, déterministes, sans doublon, dans un
 * ordre stable. `initiatives` : la première est la **dépendante** (ou la première des deux en conflit), la seconde la prérequise
 * (ou la seconde). Une initiative terminée ou abandonnée n'est jamais décalée ni abandonnée ; une initiative à un lot ou moins ne
 * se découpe pas ; l'option « assumer » accepte l'écart et ne vise aucune initiative.
 */
export const optionsArbitrage = (
  nature: NatureEcart,
  initiatives: readonly [InitiativeArbitrage, InitiativeArbitrage],
  ecartJours: number | null,
): readonly OptionArbitrage[] => {
  const jours = ecartJours !== null && ecartJours >= 1 ? Math.trunc(ecartJours) : null
  const actives = initiatives.filter((i) => !estFinale(i))
  return [
    ...optionsDecalage(nature, initiatives, jours),
    ...actives.filter((i) => i.nombreLots > 1).map((i): OptionArbitrage => ({ code: 'decouper', initiative: i.id, jours: null })),
    ...actives.map((i): OptionArbitrage => ({ code: 'abandonner', initiative: i.id, jours: null })),
    { code: 'assumer', initiative: null, jours: null },
  ]
}
