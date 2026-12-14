// Types de réponse du domaine « rapprochement » (UX-E24, LLD docs/lld/rapprochement-doublons.md § 4). Aucune règle ici : le serveur calcule la proximité, les raisons et les gestes.
import type { EnjeuIdee, PersonnesIdees, StatutIdee } from './idees.types'

export type Proximite = 'tres' | 'peu'
export type IdeeProche = {
  id: string; titre: string; statut: StatutIdee; votes: number; demandeur: string; enjeux: EnjeuIdee[]
  proximite: Proximite; motsCommuns: string[]; enjeuxCommuns: string[]
}
export type SortieIdeesProches = { proches: IdeeProche[]; personnes: PersonnesIdees }
export type IdeeLiee = { id: string; titre: string; statut: StatutIdee; par: string; le: string }
export type IdeeFusionnee = { id: string; titre: string; le: string }
export type SortieRapprochementIdee = SortieIdeesProches & {
  liees: IdeeLiee[]
  fusionnees: IdeeFusionnee[]
  gestes: { decider: boolean; fusionner: boolean }
}

export type CodeRaison = 'memes_applications' | 'meme_enjeu' | 'meme_gap' | 'meme_portefeuille' | 'meme_sponsor' | 'mots_proches'
export type RaisonDoublon = { code: CodeRaison; elements: string[] }
export type CoupleDoublon = { a: string; b: string; proximite: Proximite; score: number; raisons: RaisonDoublon[] }
export type SortieDoublonsInitiatives = { couples: CoupleDoublon[]; libelles: Record<string, string> }

export type DecisionPaire = { cle: string; decision: 'distinctes' | 'liees' | 'fusionnees' }
export type SortieFusionIdees = { gardee: string; absorbee: string; votes: number; enjeuxIgnores: string[] }
export type SortieAnnulationFusionIdee = { gardee: string; absorbee: string; votes: number }
export type OrigineValeur = 'gardee' | 'absorbee'
export type LotNonRepris = { id: string; titre: string; statut: string }
export type DependanceVersAbsorbee = { source: string; cible: string }
export type SortieFusionInitiatives = { gardee: string; absorbee: string; decision: string; lotsNonRepris: LotNonRepris[]; dependancesVersAbsorbee: DependanceVersAbsorbee[] }
export type SortieAnnulationFusionInitiative = { gardee: string; absorbee: string }

/** Ce que les dialogues de comparaison savent d'une idée avant de lire sa fiche. */
export type IdeeBase = Pick<IdeeProche, 'id' | 'titre' | 'statut' | 'votes' | 'demandeur'>
