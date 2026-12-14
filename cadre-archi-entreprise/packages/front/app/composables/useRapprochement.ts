
/**
 * Décisions de rapprochement SIMULÉES (maquette) : gardées en mémoire de la session de navigation, rien n'est écrit sur le serveur.
 * « pas_la_meme » : la paire n'est plus proposée ; « liees » : lien posé, les deux restent ; « fusion » : la seconde est archivée au profit de la première.
 */
export type DecisionRapprochement = { type: 'pas_la_meme' | 'liees' | 'fusion'; gardee?: string; par?: string; le?: string }
/** Lien déjà posé dans la maquette : IDE-007 et IDE-009 partagent les mêmes données de livraison (simulé). */
const DEJA_POSEES: Record<string, DecisionRapprochement> = { 'IDE-007|IDE-009': { type: 'liees', par: 'A. Durand', le: '2026-12-12' } }
export const useRapprochement = () => {
  const decisions = useState<Record<string, DecisionRapprochement>>('rapprochement-decisions', () => ({ ...DEJA_POSEES }))
  const decider = (cle: string, d: DecisionRapprochement): void => {
    decisions.value = { ...decisions.value, [cle]: d }
  }
  const decidee = (cle: string): boolean => decisions.value[cle] !== undefined
  const liees = (cles: readonly string[]): string[] => cles.filter((c) => decisions.value[c]?.type === 'liees')
  return { decisions, decider, decidee, liees }
}
