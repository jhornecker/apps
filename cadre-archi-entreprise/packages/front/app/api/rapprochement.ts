import type {
  DecisionPaire, OrigineValeur, SortieAnnulationFusionIdee, SortieAnnulationFusionInitiative, SortieDoublonsInitiatives, SortieFusionIdees, SortieFusionInitiatives,
  SortieIdeesProches, SortieRapprochementIdee,
} from './rapprochement.types'
import type { TransportApi } from './transport'

/** Client d'API du rapprochement des doublons (UX-E24) : seul endroit où les chemins `ideas/similar`, `ideas/{id}/similar`, `initiatives/duplicates` et les commandes ci-dessous sont écrits. */
export const PREFIXES = ['ideas/similar', 'initiatives/duplicates'] as const

export const creerApiRapprochement = (t: TransportApi) => ({
  /** Au dépôt : idées à l'étude proches d'un titre et d'enjeux saisis (rien n'est écrit). */
  ideesProchesDuTexte: (e: { titre: string; enjeux: readonly string[] }): Promise<SortieIdeesProches> => {
    const p = new URLSearchParams({ titre: e.titre })
    if (e.enjeux.length > 0) p.set('enjeux', e.enjeux.join(','))
    return t.lire<SortieIdeesProches>(`ideas/similar?${p.toString()}`)
  },
  rapprochementIdee: (e: { id: string }): Promise<SortieRapprochementIdee> => t.lire<SortieRapprochementIdee>(`ideas/${encodeURIComponent(e.id)}/similar`),
  doublonsInitiatives: (): Promise<SortieDoublonsInitiatives> => t.lire<SortieDoublonsInitiatives>('initiatives/duplicates'),
  separerIdees: (e: { a: string; b: string }): Promise<DecisionPaire> => t.ecrire<DecisionPaire>('commandes/separerIdees', 'POST', e),
  lierIdees: (e: { a: string; b: string }): Promise<DecisionPaire> => t.ecrire<DecisionPaire>('commandes/lierIdees', 'POST', e),
  fusionnerIdees: (e: { gardee: string; absorbee: string }): Promise<SortieFusionIdees> => t.ecrire<SortieFusionIdees>('commandes/fusionnerIdees', 'POST', e),
  annulerFusionIdee: (e: { id: string }): Promise<SortieAnnulationFusionIdee> => t.ecrire<SortieAnnulationFusionIdee>('commandes/annulerFusionIdee', 'POST', e),
  separerInitiatives: (e: { a: string; b: string }): Promise<DecisionPaire> => t.ecrire<DecisionPaire>('commandes/separerInitiatives', 'POST', e),
  lierInitiatives: (e: { a: string; b: string }): Promise<DecisionPaire & { lien: { type: string; cible: string } }> =>
    t.ecrire<DecisionPaire & { lien: { type: string; cible: string } }>('commandes/lierInitiatives', 'POST', e),
  fusionnerInitiatives: (e: { gardee: string; absorbee: string; budgetDe: OrigineValeur; datesDe: OrigineValeur }): Promise<SortieFusionInitiatives> =>
    t.ecrire<SortieFusionInitiatives>('commandes/fusionnerInitiatives', 'POST', e),
  annulerFusionInitiative: (e: { id: string }): Promise<SortieAnnulationFusionInitiative> =>
    t.ecrire<SortieAnnulationFusionInitiative>('commandes/annulerFusionInitiative', 'POST', e),
})
export type ApiRapprochement = ReturnType<typeof creerApiRapprochement>
export const useApiRapprochement = (): ApiRapprochement => creerApiRapprochement(useApi())
