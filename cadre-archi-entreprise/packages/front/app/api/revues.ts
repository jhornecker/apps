import type {
  DecisionRevueApi, EntreeDocumentApi, EntreeModifierRevueApi, EntreeOptionApi, EntreePreparerRevueApi, EntreeRendreDecisionApi, IssueRevueApi, RevuesApi,
} from './revues.types'
import type { TransportApi } from './transport'

/**
 * Client d'API des revues d'engagement (UX-E21-R6) : lectures `initiatives/:id/reviews` et `decisions/committee/:decision/review`, commandes sous
 * `initiatives/:id/reviews/…` et `decisions/committee/:decision/…`. Le front n'écrit aucune règle : gestes, volet, préremplissage viennent du serveur.
 * Les commandes passent par `commandes/<nom>` : le transport les envoie sur le chemin et la méthode du catalogue (`genere/chemins-commandes.ts`).
 */
export const PREFIXES = ['decisions/committee/'] as const

const enc = encodeURIComponent

export const creerApiRevues = (t: TransportApi) => ({
  lireRevues: (e: { id: string }): Promise<RevuesApi> => t.lire<RevuesApi>(`initiatives/${enc(e.id)}/reviews`),
  lireDecisionRevue: (e: { decision: string }): Promise<DecisionRevueApi> => t.lire<DecisionRevueApi>(`decisions/committee/${enc(e.decision)}/review`),

  preparerRevue: (e: EntreePreparerRevueApi): Promise<unknown> => t.ecrire<unknown>('commandes/preparerRevue', 'POST', e),
  modifierRevue: (e: EntreeModifierRevueApi): Promise<unknown> => t.ecrire<unknown>('commandes/modifierRevue', 'POST', e),
  retirerRevue: (e: { id: string; revue: string; motif: string }): Promise<unknown> => t.ecrire<unknown>('commandes/retirerRevue', 'POST', e),
  renseignerAttendu: (e: { id: string; revue: string; code: string; statut: string; note?: string | null }): Promise<unknown> => t.ecrire<unknown>('commandes/renseignerAttenduRevue', 'POST', e),
  forcerAttendu: (e: { id: string; revue: string; code: string; motif: string }): Promise<unknown> => t.ecrire<unknown>('commandes/forcerAttendu', 'POST', e),
  demanderAvisArchitecture: (e: { id: string; revue: string }): Promise<unknown> => t.ecrire<unknown>('commandes/demanderAvisArchitectureRevue', 'POST', e),
  /** Rend la décision ouverte (brouillon) : son identifiant est celui de l'objet rendu. */
  proposerDecisionRevue: (e: { id: string; revue: string; issue?: IssueRevueApi | null; montant?: number | null; dureeTrimestres?: number | null }): Promise<{ id?: string }> =>
    t.ecrire<{ id?: string }>('commandes/proposerDecisionRevue', 'POST', e),

  definirOptionsDecision: (e: { decision: string; options: readonly EntreeOptionApi[] }): Promise<unknown> => t.ecrire<unknown>('commandes/definirOptionsDecision', 'POST', e),
  definirDocumentDecision: (e: { decision: string; document: EntreeDocumentApi | null }): Promise<unknown> => t.ecrire<unknown>('commandes/definirDocumentDecision', 'POST', e),
  rendreDecisionRevue: (e: EntreeRendreDecisionApi): Promise<unknown> => t.ecrire<unknown>('commandes/rendreDecisionRevue', 'POST', e),
})
export type ApiRevues = ReturnType<typeof creerApiRevues>
export const useApiRevues = (): ApiRevues => creerApiRevues(useApi())
