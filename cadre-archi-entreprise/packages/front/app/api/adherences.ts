import type {
  DependancesInitiativeApi, DependancesNonTenuesApi, MatriceAdherencesApi, OrdreConstructionApi, ReponsePropositionAdherenceApi,
} from './adherences.types'
import type { TransportApi } from './transport'

/** Client d'API des adhérences et des dépendances (L4-E02, L4-E03) : seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['adherences', 'dependances'] as const

/** Qualification d'une paire : ignorée (voisinage) ou dépendance confirmée. Les autres qualifications passent par le serveur (conflit, doublon). */
export type EntreeQualifierAdherence =
  | { a: string; b: string; qualification: 'voisinage' }
  | { a: string; b: string; qualification: 'dependance'; sens: string; nature: string; criticite: string; aConfirmer: boolean; justification: string | null }
export type EntreeDeclarerDependance = { source: string; cible: string; nature: string; criticite: string; justification?: string | null; livrableAttendu?: string | null; aConfirmer?: boolean }

export const creerApiAdherences = (t: TransportApi) => ({
  /** `requete` : critères déjà encodés (`portee=…&portefeuilles=…`). */
  lireMatriceAdherences: (e: { requete: string }): Promise<MatriceAdherencesApi> => t.lire<MatriceAdherencesApi>(e.requete === '' ? 'adherences/matrice' : `adherences/matrice?${e.requete}`),
  lireOrdreConstruction: (): Promise<OrdreConstructionApi> => t.lire<OrdreConstructionApi>('adherences/ordre'),
  lireDependancesNonTenues: (e: { portefeuille?: string; origine?: string }): Promise<DependancesNonTenuesApi> => {
    const q = new URLSearchParams()
    if (e.portefeuille !== undefined && e.portefeuille !== '') q.set('portefeuille', e.portefeuille)
    if (e.origine !== undefined && e.origine !== '') q.set('origine', e.origine)
    return t.lire<DependancesNonTenuesApi>(q.size > 0 ? `dependances/non-tenues?${q.toString()}` : 'dependances/non-tenues')
  },
  lireDependancesInitiative: (e: { id: string }): Promise<DependancesInitiativeApi> => t.lire<DependancesInitiativeApi>(`objets/${encodeURIComponent(e.id)}/dependances`),
  qualifierAdherence: (e: EntreeQualifierAdherence): Promise<void> => t.ecrire<undefined>('commandes/qualifierAdherence', 'POST', e),
  proposerQualificationAdherence: (e: { a: string; b: string; exclure?: readonly { qualification: string; sens?: string }[] }): Promise<ReponsePropositionAdherenceApi> =>
    t.ecrire<ReponsePropositionAdherenceApi>('commandes/proposerQualificationAdherence', 'POST', e),
  abandonnerInitiative: (e: { initiative: string; autre: string; motif: string }): Promise<void> => t.ecrire<undefined>('commandes/abandonnerInitiative', 'POST', e),
  retirerDependance: (e: { source: string; cible: string }): Promise<void> => t.ecrire<undefined>('commandes/retirerDependance', 'POST', e),
  declarerDependance: (e: EntreeDeclarerDependance): Promise<void> => t.ecrire<undefined>('commandes/declarerDependance', 'POST', e),
})
export type ApiAdherences = ReturnType<typeof creerApiAdherences>
export const useApiAdherences = (): ApiAdherences => creerApiAdherences(useApi())
