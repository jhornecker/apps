import type {
  AdequationFonctionnelleApi, AdequationTechniqueApi, ChoixAxeApi, SaisieFonctionnelleApi, SaisieTechniqueApi, SyntheseAdequationApi,
} from './adequation.types'
import type { EcranSeuilsApi, ApercuSeuilsApi } from './notation-seuils.types'
import type {
  ApercuImportNotationApi, ApercuNotation, CarteTimeApi, ExportNotationParcApi, FichierExporteApi, NotationParcApi, OngletNotationApi,
  ResultatDemandeNotationApi, ResultatImportNotationApi, SyntheseNotationApi, TechnologieRechercheeApi,
} from './notation.types'
import type { TransportApi } from './transport'
import type { ElementApi, Niveau, PositionApi, PropositionImportApi, PropositionMiseEnPageApi, RelationApi, SourceApi } from '~/utils/schemas'

/** Client d'API de la notation des applications, des seuils et des évaluations d'architecture (UX-E10-L1 à L6). Seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['notation/', 'parametrage/notation'] as const

/** Corps d'une commande sur un objet : l'identifiant et les champs propres à la commande, validés par le serveur. */
type Corps = { id: string } & Record<string, unknown>
const avecRequete = (chemin: string, requete: string): string => (requete === '' ? chemin : `${chemin}?${requete}`)
const app = (id: string): string => `applications/${encodeURIComponent(id)}`

export const creerApiNotation = (t: TransportApi) => ({
  // Lectures : notation
  lireOngletNotation: (e: { id: string }): Promise<OngletNotationApi> => t.lire<OngletNotationApi>(`${app(e.id)}/notation/onglet`),
  /** Fenêtre d'ajout d'une technologie : `q` = nom + version (« redis 6 »), rapprochement fait par le serveur. */
  rechercherTechnologies: (e: { id: string; q: string }): Promise<TechnologieRechercheeApi[]> =>
    t.lire<TechnologieRechercheeApi[]>(avecRequete(`${app(e.id)}/technology-search`, e.q === '' ? '' : `q=${encodeURIComponent(e.q)}`)),
  lireSyntheseNotation: (e: { id: string }): Promise<SyntheseNotationApi> => t.lire<SyntheseNotationApi>(`${app(e.id)}/notation/synthese`),
  /** `requete` : paramètres de l'aperçu déjà encodés. */
  lireApercuNotation: (e: { id: string; requete: string }): Promise<ApercuNotation> => t.lire<ApercuNotation>(`${app(e.id)}/notation/apercu?${e.requete}`),
  /** `requete` : `tri=…&sens=…`, vide sans tri. */
  lireNotationParc: (e: { requete: string }): Promise<NotationParcApi> => t.lire<NotationParcApi>(avecRequete('notation/parc', e.requete)),
  lireCarteTime: (e: { requete: string }): Promise<CarteTimeApi> => t.lire<CarteTimeApi>(avecRequete('notation/carte-time', e.requete)),
  lireEcranSeuilsNotation: (): Promise<EcranSeuilsApi> => t.lire<EcranSeuilsApi>('parametrage/notation/ecran'),
  lireApercuSeuilsNotation: (e: { requete: string }): Promise<ApercuSeuilsApi> => t.lire<ApercuSeuilsApi>(avecRequete('parametrage/notation/apercu', e.requete)),
  // Lectures et aperçus : adéquation de la fiche (UX-E19). Les aperçus appliquent la saisie du brouillon en mémoire, sans rien écrire.
  lireSyntheseAdequation: (e: { id: string }): Promise<SyntheseAdequationApi> => t.lire<SyntheseAdequationApi>(`${app(e.id)}/adequation/synthese`),
  lireAdequationFonctionnelle: (e: { id: string }): Promise<AdequationFonctionnelleApi> => t.lire<AdequationFonctionnelleApi>(`${app(e.id)}/adequation/fonctionnelle`),
  lireAdequationTechnique: (e: { id: string }): Promise<AdequationTechniqueApi> => t.lire<AdequationTechniqueApi>(`${app(e.id)}/adequation/technique`),
  apercuAdequationFonctionnelle: (e: { id: string } & SaisieFonctionnelleApi): Promise<AdequationFonctionnelleApi> =>
    t.ecrire<AdequationFonctionnelleApi>('commandes/apercuAdequationFonctionnelle', 'POST', e),
  apercuAdequationTechnique: (e: { id: string } & SaisieTechniqueApi): Promise<AdequationTechniqueApi> =>
    t.ecrire<AdequationTechniqueApi>('commandes/apercuAdequationTechnique', 'POST', e),
  // Écritures : adéquation (un onglet, une écriture, avis obligatoire)
  noterAdequationFonctionnelle: (e: { id: string; avis: string; retenue?: ChoixAxeApi } & SaisieFonctionnelleApi): Promise<void> =>
    t.ecrire<undefined>('commandes/noterAdequationFonctionnelle', 'POST', e),
  noterAdequationTechnique: (e: { id: string; avis?: string; retenue?: ChoixAxeApi } & SaisieTechniqueApi): Promise<void> =>
    t.ecrire<undefined>('commandes/noterAdequationTechnique', 'POST', e),
  validerGrapheApplication: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/validerGrapheApplication', 'POST', e),
  trancherContradictionApplication: (e: { id: string; cle: string; issue: string | null; retenue?: number | null; question?: string | null }): Promise<void> =>
    t.ecrire<undefined>('commandes/trancherContradictionApplication', 'POST', e),
  ouvrirNcDepuisVerdict: (e: { id: string; gravite: string; regles?: string[] }): Promise<{ nc: unknown[] }> => t.ecrire<{ nc: unknown[] }>('commandes/ouvrirNcDepuisVerdict', 'POST', e),
  retenirVerdictsProposesApplication: (e: { id: string; regles?: string[] }): Promise<unknown> => t.ecrire<unknown>('commandes/retenirVerdictsProposesApplication', 'POST', e),
  ecarterVerdictProposeApplication: (e: { id: string; regle: string }): Promise<void> => t.ecrire<undefined>('commandes/ecarterVerdictProposeApplication', 'POST', e),
  exporterSchemaApplication: (e: { id: string; niveau: string }): Promise<FichierExporteApi> => t.ecrire<FichierExporteApi>('commandes/exporterSchemaApplication', 'POST', e),
  // Schéma propre à l'application (UX-E22-F08) : la lecture est celle de l'onglet d'adéquation technique (`graphe.propres`)
  /** `revision` est celle lue (0 sans schéma enregistré) : le serveur refuse `conflit_version` (409) si elle a changé. */
  enregistrerSchemaApplication: (e: { id: string; niveau: Niveau; revision: number; contenu: { elements: ElementApi[]; relations: RelationApi[] } }): Promise<{ source: SourceApi; revision: number }> =>
    t.ecrire<{ source: SourceApi; revision: number }>('commandes/enregistrerSchemaApplication', 'POST', e),
  proposerMiseEnPageSchemaApplication: (e: { id: string; niveau: Niveau; contenu: { elements: ElementApi[]; relations: RelationApi[] }; consigne?: string; precedente?: PositionApi[] }): Promise<PropositionMiseEnPageApi> =>
    t.ecrire<PropositionMiseEnPageApi>('commandes/proposerMiseEnPageSchemaApplication', 'POST', e),
  reconstruireSchemaApplicationDepuisFichier: (e: { id: string; niveau: Niveau; fichier: string; diapositive?: number; consigne?: string }): Promise<PropositionImportApi> =>
    t.ecrire<PropositionImportApi>('commandes/reconstruireSchemaApplicationDepuisFichier', 'POST', e),
  // Écritures : notation
  noterApplication: (e: Corps): Promise<void> => t.ecrire<undefined>('commandes/noterApplication', 'POST', e),
  renseignerCriteres: (e: { id: string; nombreUtilisateurs: number | null }): Promise<void> => t.ecrire<undefined>('commandes/renseignerCriteres', 'POST', e),
  retenirNotes: (e: Corps): Promise<void> => t.ecrire<undefined>('commandes/retenirNotes', 'POST', e),
  marquerAdequationRevue: (e: { id: string; onglet: 'fonctionnelle' | 'technique' }): Promise<void> => t.ecrire<undefined>('commandes/marquerAdequationRevue', 'POST', e),
  marquerNotationRevue: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/marquerNotationRevue', 'POST', e),
  modifierSeuilsNotation: (e: Record<string, unknown>): Promise<void> => t.ecrire<undefined>('commandes/modifierSeuilsNotation', 'POST', e),
  demanderPropositionsNotation: (e: { applications: string[] } | { sansNote: true }): Promise<ResultatDemandeNotationApi> =>
    t.ecrire<ResultatDemandeNotationApi>('commandes/demanderPropositionsNotation', 'POST', e),
  retenirPropositionsNotation: (e: { id: string; criteres?: string[]; axe?: string }): Promise<void> => t.ecrire<undefined>('commandes/retenirPropositionsNotation', 'POST', e),
  ecarterPropositionNotation: (e: { id: string; critere: string }): Promise<void> => t.ecrire<undefined>('commandes/ecarterPropositionNotation', 'POST', e),
  exporterNotationParc: (): Promise<ExportNotationParcApi> => t.ecrire<ExportNotationParcApi>('commandes/exporterNotationParc', 'POST', {}),
  previsualiserImportNotation: (e: { nom: string; contenuBase64: string }): Promise<ApercuImportNotationApi> =>
    t.ecrire<ApercuImportNotationApi>('commandes/previsualiserImportNotation', 'POST', e),
  appliquerImportNotation: (e: { nom: string; contenuBase64: string; retenus: string[] }): Promise<ResultatImportNotationApi> =>
    t.ecrire<ResultatImportNotationApi>('commandes/appliquerImportNotation', 'POST', e),
})
export type ApiNotation = ReturnType<typeof creerApiNotation>
export const useApiNotation = (): ApiNotation => creerApiNotation(useApi())
