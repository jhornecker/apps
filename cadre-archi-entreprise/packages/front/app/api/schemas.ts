import type { ResultatSchemaApi, VueSchemaApi } from '~/utils/schemas'
import type { ResultatDossierApi } from './objets.types'
import type { TransportApi } from './transport'

/** Client d'API des schémas C1 et C2 d'une initiative et du dossier d'architecture complet (routes `routes-schemas.ts`) : seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['schemas/'] as const

export type EntreeGenererSchema = { initiative: string; niveau: 'c1' | 'c2'; precision?: string }
/** Régénération : `contenu` remplace la source (modifiée à la main), absent : le schéma est redessiné depuis sa source. */
export type EntreeRegenererSchema = { initiative: string; niveau: 'c1' | 'c2'; contenu?: unknown }

export const creerApiSchemas = (t: TransportApi) => ({
  lireSchema: (e: { initiative: string; niveau: 'c1' | 'c2' }): Promise<{ schema: VueSchemaApi | null }> =>
    t.lire<{ schema: VueSchemaApi | null }>(`schemas/${encodeURIComponent(e.initiative)}/${e.niveau}`),
  genererSchema: (e: EntreeGenererSchema): Promise<ResultatSchemaApi> => t.ecrire<ResultatSchemaApi>('commandes/genererSchema', 'POST', e),
  regenererSchema: (e: EntreeRegenererSchema): Promise<ResultatSchemaApi> => t.ecrire<ResultatSchemaApi>('commandes/regenererSchema', 'POST', e),
  genererDossier: (e: { initiative: string; format: 'pptx' | 'docx' }): Promise<ResultatDossierApi> => t.ecrire<ResultatDossierApi>('commandes/genererDossier', 'POST', e),
})
export type ApiSchemas = ReturnType<typeof creerApiSchemas>
export const useApiSchemas = (): ApiSchemas => creerApiSchemas(useApi())
