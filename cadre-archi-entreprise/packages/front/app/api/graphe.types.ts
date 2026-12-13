// Types du graphe d'architecture d'une application (éléments, échanges, contradictions), tels que le serveur les rend. Aucune règle ici.

export type TypeElement = 'acteur' | 'systeme_externe' | 'conteneur'
export type ModeEchange = 'utilisation' | 'api_synchrone' | 'api_asynchrone' | 'commande' | 'evenement' | 'batch'
export type Confiance = 'haute' | 'moyenne' | 'basse'
export type PreuveApi = { source: string; repere: string | null; extrait: string | null }
export type ElementGrapheApi = { cle: string; type: TypeElement; nom: string; application: string | null; description: string | null; preuve: PreuveApi | null; confiance: Confiance | null }
export type EchangeGrapheApi = { cle: string; de: string; vers: string; mode: ModeEchange; libelle: string; preuve: PreuveApi | null; confiance: Confiance | null }
export type ContradictionApi = {
  cle: string
  sujet: string
  porteSur: string | null
  versions: PreuveApi[]
  issue: 'retenue' | 'ignoree' | 'question' | null
  retenue: number | null
  question: string | null
}
export type GrapheApi = { elements: ElementGrapheApi[]; echanges: EchangeGrapheApi[]; contradictions: ContradictionApi[] }
export type TraitLienApi = { mode: ModeEchange | null; enQuestion: boolean }
