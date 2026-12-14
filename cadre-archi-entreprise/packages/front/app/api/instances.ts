import type {
  AgendaApi, CommentaireImporte, DecisionsProposeesApi, EcheancesApi, EntreeGererActionRevue, EntreePlanifierRevue, EntreeProposerArbitrage,
  EntreeStatutTacheAdr, EntreeValiderPropositionsRevue, FournisseurTranscription, FournisseursTranscriptionApi, GroupeDecisionsEnAttenteApi,
  InvitationApi, ResultatAppliquerIssuesApi, ResultatImporterCommentairesApi, ResultatImporterTranscriptionApi, ResultatPlanifierRevueApi,
  ResultatProposerArbitrageApi, ResultatProposerIssuesApi, ResultatProposerOrdreDuJourApi, ResultatValiderOrdreDuJourApi,
  ResultatValiderPropositionsRevueApi, SourceTranscription, VueJurisprudenceApi, VuePropositionsApi, VueTranscriptionApi,
} from './instances.types'
import type { TransportApi } from './transport'

/** Client d'API des instances : agenda, séances (ordre du jour, actions, compte rendu), transcriptions, décisions et jurisprudence. Seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['agenda', 'instances/', 'transcriptions/', 'decisions/', 'decisions-en-attente', 'jurisprudence/'] as const

export const creerApiInstances = (t: TransportApi) => ({
  // Lectures
  /** Tous les agendas, ou ceux d'un type d'instance (`comite_mep`). */
  lireAgenda: (e: { typeInstance?: string } = {}): Promise<AgendaApi[]> =>
    t.lire<AgendaApi[]>(e.typeInstance === undefined ? 'agenda' : `agenda?typeInstance=${encodeURIComponent(e.typeInstance)}`),
  lireEcheances: (): Promise<EcheancesApi> => t.lire<EcheancesApi>('agenda/echeances'),
  lireTranscription: (e: { revue: string }): Promise<{ vue: VueTranscriptionApi | null }> =>
    t.lire<{ vue: VueTranscriptionApi | null }>(`instances/${encodeURIComponent(e.revue)}/transcription`),
  lireFournisseursTranscription: (): Promise<FournisseursTranscriptionApi> => t.lire<FournisseursTranscriptionApi>('transcriptions/fournisseurs'),
  lireInvitation: (e: { revue: string }): Promise<InvitationApi> => t.lire<InvitationApi>(`instances/${encodeURIComponent(e.revue)}/invitation`),
  lirePropositionsTranscription: (e: { revue: string }): Promise<{ vue: VuePropositionsApi | null }> =>
    t.lire<{ vue: VuePropositionsApi | null }>(`instances/${encodeURIComponent(e.revue)}/propositions`),
  lireAlertesDecision: (e: { id: string }): Promise<{ alertes: string[] }> => t.lire<{ alertes: string[] }>(`decisions/${encodeURIComponent(e.id)}/alertes`),
  lireDecisionsEnAttente: (e: { groupe: 'enjeu' }): Promise<GroupeDecisionsEnAttenteApi[]> =>
    t.lire<GroupeDecisionsEnAttenteApi[]>(`decisions-en-attente?groupe=${e.groupe}`),
  lireJurisprudence: (e: { id: string }): Promise<VueJurisprudenceApi> => t.lire<VueJurisprudenceApi>(`jurisprudence/${encodeURIComponent(e.id)}`),

  // Séances
  planifierRevue: (e: EntreePlanifierRevue): Promise<ResultatPlanifierRevueApi> => t.ecrire<ResultatPlanifierRevueApi>('commandes/planifierRevue', 'POST', e),
  proposerOrdreDuJour: (e: { revue: string }): Promise<ResultatProposerOrdreDuJourApi> => t.ecrire<ResultatProposerOrdreDuJourApi>('commandes/proposerOrdreDuJour', 'POST', e),
  validerOrdreDuJour: (e: { revue: string; sujets: { id: string; ordre: number }[] }): Promise<ResultatValiderOrdreDuJourApi> =>
    t.ecrire<ResultatValiderOrdreDuJourApi>('commandes/validerOrdreDuJour', 'POST', e),
  desinscrireAdr: (e: { revue: string; id: string }): Promise<void> => t.ecrire<undefined>('commandes/desinscrireAdr', 'POST', e),
  gererActionRevue: (e: EntreeGererActionRevue): Promise<void> => t.ecrire<undefined>('commandes/gererActionRevue', 'POST', e),
  retenirCompteRendu: (e: { revue: string; remplacer?: boolean }): Promise<void> => t.ecrire<undefined>('commandes/retenirCompteRendu', 'POST', e),
  redigerCompteRendu: (e: { revue: string; compteRendu: string }): Promise<void> => t.ecrire<undefined>('commandes/redigerCompteRendu', 'POST', e),
  cloreRevue: (e: { revue: string; actions: [] }): Promise<void> => t.ecrire<undefined>('commandes/cloreRevue', 'POST', e),

  // Transcriptions
  importerTranscription: (e: { revue: string; fournisseur: FournisseurTranscription } & SourceTranscription): Promise<ResultatImporterTranscriptionApi> =>
    t.ecrire<ResultatImporterTranscriptionApi>('commandes/importerTranscription', 'POST', e),
  importerCommentaires: (e: { revue: string; commentaires: CommentaireImporte[] }): Promise<ResultatImporterCommentairesApi> =>
    t.ecrire<ResultatImporterCommentairesApi>('commandes/importerCommentaires', 'POST', e),
  proposerIssuesDepuisTranscription: (e: { revue: string }): Promise<ResultatProposerIssuesApi> =>
    t.ecrire<ResultatProposerIssuesApi>('commandes/proposerIssuesDepuisTranscription', 'POST', e),
  validerPropositionsRevue: (e: EntreeValiderPropositionsRevue): Promise<ResultatValiderPropositionsRevueApi> =>
    t.ecrire<ResultatValiderPropositionsRevueApi>('commandes/validerPropositionsRevue', 'POST', e),
  appliquerIssuesRetenues: (e: { revue: string }): Promise<ResultatAppliquerIssuesApi> => t.ecrire<ResultatAppliquerIssuesApi>('commandes/appliquerIssuesRetenues', 'POST', e),

  // Décisions
  proposerArbitrage: (e: EntreeProposerArbitrage): Promise<ResultatProposerArbitrageApi> => t.ecrire<ResultatProposerArbitrageApi>('commandes/proposerArbitrage', 'POST', e),
  gererTacheAdr: (e: EntreeStatutTacheAdr): Promise<void> => t.ecrire<undefined>('commandes/gererTacheAdr', 'POST', e),
  proposerDecisionsComparables: (e: { initiative: string }): Promise<DecisionsProposeesApi> => t.ecrire<DecisionsProposeesApi>('commandes/proposerDecisionsComparables', 'POST', e),
})
export type ApiInstances = ReturnType<typeof creerApiInstances>
export const useApiInstances = (): ApiInstances => creerApiInstances(useApi())
