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
  auteur: string
  /** Date de la demande (jour, `AAAA-MM-JJ`). */
  date: string
}
export type EtatConsommeSimule = {
  /** Consommé réel (euros) par libellé de trimestre ; absent = pas de relevé. */
  consommes: Record<string, number>
  /** Prévu modulé (euros) par libellé de trimestre ; absent = prévu d'origine. */
  modules: Record<string, number>
  rallonge: RallongeSimulee | null
  /** Dernier relevé saisi (trimestre, euros, jour, auteur) ; nul sans relevé. */
  dernierReleve: { libelle: string; montant: number; date: string; auteur: string } | null
}

let dernierNumero = 0
/** Prochain numéro libre : après le plus grand du jeu (`base`) et après ceux déjà attribués dans cette session. */
export const prochainNumeroDecision = (base: number): number => { dernierNumero = Math.max(dernierNumero, base) + 1; return dernierNumero }
const etats = reactive<Record<string, EtatConsommeSimule>>({})

export const useConsommeSimule = (id: string): EtatConsommeSimule => {
  etats[id] ??= { consommes: {}, modules: {}, rallonge: null, dernierReleve: null }
  return etats[id]
}
/** Pour les tests : repart d'un état vide. */
export const reinitialiserConsommeSimule = (): void => {
  for (const k of Object.keys(etats)) Reflect.deleteProperty(etats, k)
  dernierNumero = 0
}
