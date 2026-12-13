import type { LectureEvaluationApi, OngletEvaluationsApi, ResultatProposerVerdictsApi, ResultatRetenirVerdictsApi } from './evaluation.types'
import type {
  AdequationFonctionnelleApi, AdequationTechniqueApi, ChoixAxeApi, SaisieFonctionnelleApi, SaisieTechniqueApi, SyntheseAdequationApi,
} from './adequation.types'
import type { EcranSeuilsApi, ApercuSeuilsApi } from './notation-seuils.types'
import type {
  ApercuImportNotationApi, ApercuNotation, CarteTimeApi, ExportNotationParcApi, FichierExporteApi, NotationParcApi, OngletNotationApi,
  ResultatDemandeNotationApi, ResultatImportNotationApi, SyntheseNotationApi,
} from './notation.types'
import type { TransportApi } from './transport'

/** Client d'API de la notation des applications, des seuils et des évaluations d'architecture (UX-E10-L1 à L6). Seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['notation/', 'parametrage/notation', 'evaluations/'] as const

/** Corps d'une commande sur un objet : l'identifiant et les champs propres à la commande, validés par le serveur. */
type Corps = { id: string } & Record<string, unknown>
const avecRequete = (chemin: string, requete: string): string => (requete === '' ? chemin : `${chemin}?${requete}`)
const app = (id: string): string => `applications/${encodeURIComponent(id)}`

export const creerApiNotation = (t: TransportApi) => ({
  // Lectures : notation
  lireOngletNotation: (e: { id: string }): Promise<OngletNotationApi> => t.lire<OngletNotationApi>(`${app(e.id)}/notation/onglet`),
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
  noterAdequationTechnique: (e: { id: string; avis: string; retenue?: ChoixAxeApi } & SaisieTechniqueApi): Promise<void> =>
    t.ecrire<undefined>('commandes/noterAdequationTechnique', 'POST', e),
  validerGrapheApplication: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/validerGrapheApplication', 'POST', e),
  trancherContradictionApplication: (e: { id: string; cle: string; issue: string | null; retenue?: number | null; question?: string | null }): Promise<void> =>
    t.ecrire<undefined>('commandes/trancherContradictionApplication', 'POST', e),
  ouvrirNcDepuisVerdict: (e: { id: string; gravite: string; regles?: string[] }): Promise<{ nc: unknown[] }> => t.ecrire<{ nc: unknown[] }>('commandes/ouvrirNcDepuisVerdict', 'POST', e),
  exporterSchemaApplication: (e: { id: string; niveau: string }): Promise<FichierExporteApi> => t.ecrire<FichierExporteApi>('commandes/exporterSchemaApplication', 'POST', e),
  // Écritures : notation
  noterApplication: (e: Corps): Promise<void> => t.ecrire<undefined>('commandes/noterApplication', 'POST', e),
  renseignerCriteres: (e: { id: string; nombreUtilisateurs: number | null }): Promise<void> => t.ecrire<undefined>('commandes/renseignerCriteres', 'POST', e),
  retenirNotes: (e: Corps): Promise<void> => t.ecrire<undefined>('commandes/retenirNotes', 'POST', e),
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
  // Lectures : évaluations d'architecture
  lireEvaluation: (e: { id: string }): Promise<LectureEvaluationApi> => t.lire<LectureEvaluationApi>(`evaluations/${encodeURIComponent(e.id)}`),
  lireOngletEvaluations: (e: { id: string }): Promise<OngletEvaluationsApi> => t.lire<OngletEvaluationsApi>(`${app(e.id)}/evaluations/onglet`),
  // Écritures : évaluations d'architecture et note d'architecture
  noterArchitecture: (e: { id: string; note: number; commentaire: string | null }): Promise<void> => t.ecrire<undefined>('commandes/noterArchitecture', 'POST', e),
  evaluerFamilles: (e: { id: string; avis: { cible: string; avis: string | null }[] }): Promise<void> => t.ecrire<undefined>('commandes/evaluerFamilles', 'POST', e),
  lancerEvaluation: (e: { application: string }): Promise<{ id: string }> => t.ecrire<{ id: string }>('commandes/lancerEvaluation', 'POST', e),
  modifierGraphe: (e: { id: string; graphe: unknown }): Promise<void> => t.ecrire<undefined>('commandes/modifierGraphe', 'POST', e),
  importerGrapheMarkdown: (e: { id: string; markdown: string }): Promise<void> => t.ecrire<undefined>('commandes/importerGrapheMarkdown', 'POST', e),
  trancherContradiction: (e: Corps & { cle: string }): Promise<void> => t.ecrire<undefined>('commandes/trancherContradiction', 'POST', e),
  validerGraphe: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/validerGraphe', 'POST', e),
  enregistrerVerdict: (e: Corps & { regle: string }): Promise<void> => t.ecrire<undefined>('commandes/enregistrerVerdict', 'POST', e),
  creerNcDepuisEvaluation: (e: { id: string; regles?: string[] }): Promise<{ nc: unknown[] }> => t.ecrire<{ nc: unknown[] }>('commandes/creerNcDepuisEvaluation', 'POST', e),
  redigerAdrEvaluation: (e: { id: string; decideur: string; seance?: string }): Promise<void> => t.ecrire<undefined>('commandes/redigerAdrEvaluation', 'POST', e),
  validerEvaluation: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/validerEvaluation', 'POST', e),
  telechargerSchemaEvaluation: (e: { id: string; niveau: string }): Promise<FichierExporteApi> => t.ecrire<FichierExporteApi>('commandes/telechargerSchemaEvaluation', 'POST', e),
  proposerVerdicts: (e: { id: string }): Promise<ResultatProposerVerdictsApi> => t.ecrire<ResultatProposerVerdictsApi>('commandes/proposerVerdicts', 'POST', e),
  retenirVerdictsProposes: (e: { id: string; regles?: string[] }): Promise<ResultatRetenirVerdictsApi> => t.ecrire<ResultatRetenirVerdictsApi>('commandes/retenirVerdictsProposes', 'POST', e),
  ecarterVerdictPropose: (e: { id: string; regle: string }): Promise<void> => t.ecrire<undefined>('commandes/ecarterVerdictPropose', 'POST', e),
})
export type ApiNotation = ReturnType<typeof creerApiNotation>
export const useApiNotation = (): ApiNotation => creerApiNotation(useApi())
