import type {
  EntreeCreerDonneeMaitreApi, EntreeEnregistrerCirculationApi, EntreeEnregistrerStructureApi, EntreeModifierDonneeMaitreApi, FicheDonneeMaitreApi, FiltreStatutDonneesMaitres, ListeDonneesMaitresApi,
} from './donnees-maitres.types'
import type { ContenuSchemaApi } from './schemas'
import type { TransportApi } from './transport'
import type { PositionApi, PropositionImportApi, PropositionMiseEnPageApi } from '~/utils/schemas'

/** Client d'API des données maîtres (UX-E23, routes `routes-donnees-maitres.ts`) : seul endroit où les chemins `master-data/…` et ces commandes sont écrits. */
export const PREFIXES = ['master-data/', 'master-data$'] as const

export type EntreeProposerMiseEnPageCirculation = { id: string; contenu: ContenuSchemaApi; consigne?: string; precedente?: PositionApi[] }
/** Fichier en base64 (png, jpg ou pptx) ; `diapositive` ne sert qu'à un pptx. */
export type EntreeReconstruireCirculation = { id: string; fichier: string; diapositive?: number; consigne?: string }

export const creerApiDonneesMaitres = (t: TransportApi) => ({
  /** `requete` : paramètres déjà encodés (`q=…&statut=…`), rien si vide. */
  listerDonneesMaitres: (e: { requete: string }): Promise<ListeDonneesMaitresApi> =>
    t.lire<ListeDonneesMaitresApi>(e.requete === '' ? 'master-data' : `master-data?${e.requete}`),
  lireDonneeMaitre: (e: { id: string }): Promise<FicheDonneeMaitreApi> => t.lire<FicheDonneeMaitreApi>(`master-data/${encodeURIComponent(e.id)}`),
  creerDonneeMaitre: (e: EntreeCreerDonneeMaitreApi): Promise<{ id: string }> => t.ecrire<{ id: string }>('commandes/creerDonneeMaitre', 'POST', e),
  modifierDonneeMaitre: (e: EntreeModifierDonneeMaitreApi): Promise<{ id: string }> => t.ecrire<{ id: string }>('commandes/modifierDonneeMaitre', 'POST', e),
  enregistrerCirculation: (e: EntreeEnregistrerCirculationApi): Promise<{ revision: number }> => t.ecrire<{ revision: number }>('commandes/enregistrerCirculation', 'POST', e),
  enregistrerStructure: (e: EntreeEnregistrerStructureApi): Promise<{ revision: number }> => t.ecrire<{ revision: number }>('commandes/enregistrerStructure', 'POST', e),
  retirerCibleCirculation: (e: { id: string }): Promise<{ ok: true }> => t.ecrire<{ ok: true }>('commandes/retirerCibleCirculation', 'POST', e),
  proposerMiseEnPageCirculation: (e: EntreeProposerMiseEnPageCirculation): Promise<PropositionMiseEnPageApi> =>
    t.ecrire<PropositionMiseEnPageApi>('commandes/proposerMiseEnPageCirculation', 'POST', e),
  /** Refaire le graphe depuis une image ou une diapositive : proposition (graphe avec sa boîte centrale, `marques.maitre`), rien n'est écrit. */
  reconstruireCirculationDepuisFichier: (e: EntreeReconstruireCirculation): Promise<PropositionImportApi> =>
    t.ecrire<PropositionImportApi>('commandes/reconstruireCirculationDepuisFichier', 'POST', e),
  retirerDonneeMaitre: (e: { id: string }): Promise<{ id: string }> => t.ecrire<{ id: string }>('commandes/retirerDonneeMaitre', 'POST', e),
  restaurerDonneeMaitre: (e: { id: string }): Promise<{ id: string }> => t.ecrire<{ id: string }>('commandes/restaurerDonneeMaitre', 'POST', e),
})
export type ApiDonneesMaitres = ReturnType<typeof creerApiDonneesMaitres>
export const useApiDonneesMaitres = (): ApiDonneesMaitres => creerApiDonneesMaitres(useApi())
export type { FiltreStatutDonneesMaitres }
