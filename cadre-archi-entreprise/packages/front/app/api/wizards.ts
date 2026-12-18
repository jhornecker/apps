import type { ApercuCreationApi, DirectionsApi, EntreeApercuCreationApi, PreparationPorteApi, ProchaineEtapeApi } from './wizards.types'
import type { TransportApi } from './transport'

/**
 * Client d'API des wizards du porteur (UX-E40) : aperçu de création, directions du Paramétrage, préparation d'une porte, prochaine étape, et les commandes
 * « une étape, une écriture ». Le front n'y écrit aucune règle : tout ce qui s'affiche est calculé par le serveur.
 */
export const PREFIXES = ['settings/directions'] as const

const enc = encodeURIComponent

export const creerApiWizards = (t: TransportApi) => ({
  lireDirections: (): Promise<DirectionsApi> => t.lire<DirectionsApi>('settings/directions'),
  previsualiserCreation: (e: EntreeApercuCreationApi): Promise<ApercuCreationApi> => t.ecrire<ApercuCreationApi>('commandes/previsualiserCreation', 'POST', e),
  lirePreparationPorte: (e: { id: string; porte: 'a' | 'b' }): Promise<PreparationPorteApi> => t.lire<PreparationPorteApi>(`initiatives/${enc(e.id)}/gate-preparation?porte=${e.porte}`),
  lireProchaineEtape: (e: { id: string }): Promise<ProchaineEtapeApi> => t.lire<ProchaineEtapeApi>(`initiatives/${enc(e.id)}/next-step`),
  completerOpportunite: (e: { id: string; empreinte: string } & Record<string, unknown>): Promise<unknown> => t.ecrire<unknown>('commandes/completerOpportunite', 'POST', e),
  previsualiserChargeEquipes: (e: { id: string; avecLots: boolean } & Record<string, unknown>): Promise<Record<string, unknown>> => t.ecrire<Record<string, unknown>>('commandes/previsualiserChargeEquipes', 'POST', e),
  proposerNoteCadrage: (e: { id: string; piece?: string }): Promise<{ degrade: boolean; piece: string; perimetre: string; horsPerimetre: string; enjeux: readonly string[] }> => t.ecrire('commandes/proposerNoteCadrage', 'POST', e),
  deposerDocumentGouvernance: (e: { initiative: string; type: string; nom: string; contenuBase64: string }): Promise<unknown> => t.ecrire<unknown>('commandes/deposerDocumentGouvernance', 'POST', e),
  enregistrerLots: (e: { id: string; avecLots: boolean } & Record<string, unknown>): Promise<unknown> => t.ecrire<unknown>('commandes/enregistrerLots', 'POST', e),
  chiffrerInitiative: (e: { id: string; empreinte: string; porte: 'a' | 'b' } & Record<string, unknown>): Promise<unknown> => t.ecrire<unknown>('commandes/chiffrerInitiative', 'POST', e),
  redigerNoteCadrage: (e: { id: string; empreinte: string; perimetre: string } & Record<string, unknown>): Promise<unknown> => t.ecrire<unknown>('commandes/redigerNoteCadrage', 'POST', e),
  definirChargeTransverse: (e: { id: string; empreinte: string; pourcentage?: number; jours?: number }): Promise<unknown> => t.ecrire<unknown>('commandes/definirChargeTransverse', 'POST', e),
})

export type ApiWizards = ReturnType<typeof creerApiWizards>
export const useApiWizards = (): ApiWizards => creerApiWizards(useApi())
