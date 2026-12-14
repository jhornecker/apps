import { useState } from '#imports'

/**
 * Décisions de rapprochement SIMULÉES (maquette) : gardées en mémoire de la session de navigation, rien n'est écrit sur le serveur.
 * « pas_la_meme » : la paire n'est plus proposée ; « liees » : lien posé, les deux restent ; « fusion » : la seconde est archivée au profit de la première.
 */
export type DecisionRapprochement = { type: 'pas_la_meme' | 'liees' | 'fusion'; gardee?: string }
export const useRapprochement = () => {
  const decisions = useState<Record<string, DecisionRapprochement>>('rapprochement-decisions', () => ({}))
  const decider = (cle: string, d: DecisionRapprochement): void => {
    decisions.value = { ...decisions.value, [cle]: d }
  }
  const decidee = (cle: string): boolean => decisions.value[cle] !== undefined
  const liees = (cles: readonly string[]): string[] => cles.filter((c) => decisions.value[c]?.type === 'liees')
  return { decisions, decider, decidee, liees }
}
