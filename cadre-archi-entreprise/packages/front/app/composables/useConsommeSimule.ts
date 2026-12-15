import { reactive } from 'vue'

/**
 * SIMULÉ (maquette UX-E36) : consommé réel, modulation des trimestres et demande de rallonge d'une initiative, gardés en mémoire dans le
 * navigateur (rien n'est écrit côté serveur, rien ne survit à un rechargement). Le serveur les portera après la LLD ; la décision de
 * rallonge (DEC-041) n'existe pas dans la liste des décisions de la maquette.
 */
export type RallongeSimulee = {
  /** En euros. */
  montant: number
  justification: string
  ventilation: { capex: number; opex: number }
  statut: 'attente' | 'accordee' | 'refusee'
  decision: string
}
export type EtatConsommeSimule = {
  /** Consommé réel (euros) par libellé de trimestre ; absent = pas de relevé. */
  consommes: Record<string, number>
  /** Prévu modulé (euros) par libellé de trimestre ; absent = prévu d'origine. */
  modules: Record<string, number>
  rallonge: RallongeSimulee | null
}

const etats = reactive<Record<string, EtatConsommeSimule>>({})
let numero = 41

export const useConsommeSimule = (id: string): EtatConsommeSimule => {
  etats[id] ??= { consommes: {}, modules: {}, rallonge: null }
  return etats[id]
}
export const prochaineDecisionSimulee = (): string => `DEC-0${String(numero++)}`
/** Pour les tests : repart d'un état vide. */
export const reinitialiserConsommeSimule = (): void => {
  for (const k of Object.keys(etats)) Reflect.deleteProperty(etats, k)
  numero = 41
}
