import type { ElementApi, Niveau, PositionApi, PropositionImportApi, PropositionMiseEnPageApi, RelationApi, ResultatEnregistrementApi, ResultatSchemaApi, VueSchemaApi } from '~/utils/schemas'
import type { ResultatDossierApi } from './objets.types'
import type { TransportApi } from './transport'

/** Client d'API des schémas C1 et C2 d'une initiative et du dossier d'architecture complet (routes `routes-schemas.ts`) : seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['schemas/', 'initiatives/'] as const

export type EntreeGenererSchema = { initiative: string; niveau: 'c1' | 'c2'; precision?: string }
/** Régénération : `contenu` remplace la source (modifiée à la main), absent : le schéma est redessiné depuis sa source. */
export type EntreeRegenererSchema = { initiative: string; niveau: 'c1' | 'c2'; contenu?: unknown }
/** Ce que l'architecte édite : boîtes (avec positions et technologies) et flux (avec mode), tels que le serveur les enregistre. */
export type ContenuSchemaApi = { elements: ElementApi[]; relations: RelationApi[] }
/** Enregistrement d'une face ; `revision` est celle lue (0 si la face n'existe pas encore) : le serveur refuse `conflit_version` si elle a changé. */
export type EntreeEnregistrerSchema = { initiative: string; niveau: Niveau; face: 'actuel' | 'cible'; revision: number; contenu: ContenuSchemaApi }
export type EntreeProposerMiseEnPage = { initiative: string; niveau: Niveau; contenu: ContenuSchemaApi; consigne?: string; precedente?: PositionApi[] }
/** Fichier lu puis oublié (base64) : image png ou jpg (5 Mo au plus) ou pptx (20 Mo au plus) avec le numéro de la diapositive (1 par défaut). */
export type EntreeReconstruireSchema = { initiative: string; niveau: Niveau; fichier: string; diapositive?: number; consigne?: string }

const cheminSchema = (e: { initiative: string; niveau: Niveau }): string => `initiatives/${encodeURIComponent(e.initiative)}/schemas/${e.niveau}`

export const creerApiSchemas = (t: TransportApi) => ({
  lireSchema: (e: { initiative: string; niveau: Niveau }): Promise<{ schema: VueSchemaApi | null }> => t.lire<{ schema: VueSchemaApi | null }>(cheminSchema(e)),
  enregistrerSchema: (e: EntreeEnregistrerSchema): Promise<ResultatEnregistrementApi> =>
    t.ecrire<ResultatEnregistrementApi>(cheminSchema(e), 'PATCH', { face: e.face, revision: e.revision, contenu: e.contenu }),
  retirerCibleSchema: (e: { initiative: string; niveau: Niveau }): Promise<{ ok: true }> => t.ecrire<{ ok: true }>(`${cheminSchema(e)}/target`, 'DELETE'),
  proposerMiseEnPageSchema: (e: EntreeProposerMiseEnPage): Promise<PropositionMiseEnPageApi> =>
    t.ecrire<PropositionMiseEnPageApi>('commandes/proposerMiseEnPageSchema', 'POST', e),
  reconstruireSchemaDepuisFichier: (e: EntreeReconstruireSchema): Promise<PropositionImportApi> =>
    t.ecrire<PropositionImportApi>('commandes/reconstruireSchemaDepuisFichier', 'POST', e),
  genererSchema: (e: EntreeGenererSchema): Promise<ResultatSchemaApi> => t.ecrire<ResultatSchemaApi>('commandes/genererSchema', 'POST', e),
  regenererSchema: (e: EntreeRegenererSchema): Promise<ResultatSchemaApi> => t.ecrire<ResultatSchemaApi>('commandes/regenererSchema', 'POST', e),
  /** Dossier de la porte ou de la revue (deck pptx rendu par le serveur et joint à l'initiative) : `{ piece: { nom, chemin }, version, degrade }`. */
  preparerDossierRevue: (e: { id: string; revue: string }): Promise<unknown> => t.ecrire<unknown>('commandes/preparerDossierRevue', 'POST', e),
  genererDossier: (e: { initiative: string; format: 'pptx' | 'docx' }): Promise<ResultatDossierApi> => t.ecrire<ResultatDossierApi>('commandes/genererDossier', 'POST', e),
})
export type ApiSchemas = ReturnType<typeof creerApiSchemas>
export const useApiSchemas = (): ApiSchemas => creerApiSchemas(useApi())
