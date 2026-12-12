import type { LotApi, LotEcritureApi, ObjetImporteApi, ResultatQualificationEdbApi, ResumeLotApi } from './import.types'
import type { TransportApi } from './transport'

/** Client d'API de l'import et de la revue (L2-E01, L2-E03) et des lots d'écriture du MCP (UX-E14) : seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['import/', 'lots-ecriture'] as const

export type DocumentDepose = { nom: string; contenuBase64: string }

export const creerApiImport = (t: TransportApi) => ({
  lireLotsImport: (): Promise<ResumeLotApi[]> => t.lire<ResumeLotApi[]>('import/lots'),
  lireLotImport: (e: { id: string }): Promise<LotApi> => t.lire<LotApi>(`import/lots/${encodeURIComponent(e.id)}`),
  /** Classeur de gabarit déposé : lu sans assistant. */
  importerDocuments: (e: DocumentDepose): Promise<LotApi> => t.ecrire<LotApi>('commandes/importerDocuments', 'POST', e),
  /** Documents déposés (pptx, docx, pdf, md) : l'assistant propose des objets ; `types` borne ce qu'il propose. */
  extraireDepuisDocuments: (e: { documents: DocumentDepose[]; types?: ObjetImporteApi['type'][] }): Promise<{ degrade: boolean; lot: LotApi | null }> =>
    t.ecrire<{ degrade: boolean; lot: LotApi | null }>('commandes/extraireDepuisDocuments', 'POST', e),
  validerObjetImporte: (e: { lot: string; cle: string }): Promise<void> => t.ecrire<undefined>('commandes/validerObjetImporte', 'POST', e),
  validerObjetsImportes: (e: { lot: string; cles: string[] }): Promise<void> => t.ecrire<undefined>('commandes/validerObjetsImportes', 'POST', e),
  rejeterObjetImporte: (e: { lot: string; cle: string }): Promise<void> => t.ecrire<undefined>('commandes/rejeterObjetImporte', 'POST', e),
  qualifierDepuisEdb: (e: { id: string; documents: { nom: string; nature: string; texte: string }[] }): Promise<ResultatQualificationEdbApi> =>
    t.ecrire<ResultatQualificationEdbApi>('commandes/qualifierDepuisEdb', 'POST', e),

  // Lots d'écriture du MCP
  lireLotsEcriture: (): Promise<LotEcritureApi[]> => t.lire<LotEcritureApi[]>('lots-ecriture'),
  lireLotEcriture: (e: { id: string }): Promise<LotEcritureApi> => t.lire<LotEcritureApi>(`lots-ecriture/${encodeURIComponent(e.id)}`),
  /** `vu` : ce que l'humain a vu (date de modification et nombre d'opérations) ; le serveur refuse si le lot a changé depuis. */
  validerLot: (e: { id: string; vu: { modifieLe: string; operations: number } }): Promise<LotEcritureApi> => t.ecrire<LotEcritureApi>('commandes/validerLot', 'POST', e),
  appliquerLot: (e: { id: string }): Promise<LotEcritureApi> => t.ecrire<LotEcritureApi>('commandes/appliquerLot', 'POST', e),
  refuserLot: (e: { id: string }): Promise<LotEcritureApi> => t.ecrire<LotEcritureApi>('commandes/refuserLot', 'POST', e),
})
export type ApiImport = ReturnType<typeof creerApiImport>
export const useApiImport = (): ApiImport => creerApiImport(useApi())
