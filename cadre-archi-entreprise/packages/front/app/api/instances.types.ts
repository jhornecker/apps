// Types de réponse du domaine « instances » (agenda, transcriptions, décisions) : déplacés de `utils/` et des composants (LLD clients d'API § 2.2). Aucune règle ici.
import type { NomsApi, PersonneApi } from '~/utils/personnes'

/** Une séance de l'agenda d'une instance, telle que la rend `GET /agenda` (calculée par le serveur). */
export type SeanceApi = { id: string; titre: string; date: string; statut: string; dureeMin: number; decisions: number; pleine: boolean }
export type AgendaApi = { typeInstance: string; portefeuille: string | null; seances: readonly SeanceApi[]; prochaine: string | null }
/** Les échéances des 30 prochains jours, telles que les rend `GET /agenda/echeances` (fenêtre bornée par le serveur). */
export type EcheanceApi = {
  id: string; titre: string; date: string; statut: string; dureeMin: number; typeInstance: string; portefeuille: string | null
  decisions: readonly { id: string; titre: string; statut: string }[]
  pleine: boolean
}
export type EcheancesApi = { aujourdhui: string; jusquau: string; horizonJours: number; seances: readonly EcheanceApi[] }

// --- Séance : ordre du jour ---
/** Sujet proposé pour l'ordre du jour d'une revue (`proposerOrdreDuJour`) : calculé par le serveur. */
export type SujetOrdreDuJourApi = { type: 'decision' | 'initiative'; id: string; titre: string; raisons: string[]; attenteJours?: number; reports: number; signale: boolean }
export type ResultatProposerOrdreDuJourApi = { sujets: SujetOrdreDuJourApi[] }
export type ResultatValiderOrdreDuJourApi = { adrNonPrets: string[] }
/** Gestion d'une action de suivi d'une revue (`gererActionRevue`) : modification d'une action par son rang, ou retrait. */
export type EntreeGererActionRevue =
  | { revue: string; operation: 'modifier'; index: number; action: ActionSuivi }
  | { revue: string; operation: 'retirer'; index: number }

// --- Transcription ---
export type FournisseurTranscription = 'teams' | 'plaud' | 'manuel'
export type SegmentTranscription = { locuteur: string; debut: string | null; texte: string }
export type VueTranscriptionApi = {
  transcription: { fournisseur: FournisseurTranscription; reference: string; importeLe: string; importePar: string; intervenants: string[]; segments: SegmentTranscription[] }
  empreinte: string
  /** Nom de la personne qui a importé la transcription (annuaire), par identifiant. */
  noms?: NomsApi
}
export type FournisseursTranscriptionApi = { fournisseurs: FournisseurTranscription[]; defaut: FournisseurTranscription }
export type InvitationApi = { sujet: string; texte: string }
/** Ce que la séance reçoit à l'import : une référence de réunion (Teams, Plaud) ou un fichier déposé. */
export type SourceTranscription = { reunion: string } | { fichier: { nom: string; contenuBase64: string } }
export type ResultatImporterTranscriptionApi = { transcription: { nombreSegments: number } }
/** Passages cités pour commenter un objet ; `note` facultative. */
export type CommentaireImporte = { objet: string; segments: readonly number[]; note?: string }
export type ResultatImporterCommentairesApi = { ignores: unknown[] }

// --- Propositions de l'assistant à partir de la transcription ---
export type IssueDecision = 'accepte' | 'refuse' | 'reporte' | 'complement_demande'
export type StatutProposition = 'propose' | 'retenue' | 'ecartee' | 'appliquee'
export type CitationTranscription = { segment: number; extrait: string }
export type TacheProposeeApi = { libelle: string; responsable: string; echeance: string }
export type PropositionIssueApi = {
  adr: string; issue: IssueDecision; citation: CitationTranscription; motif: string; statut: StatutProposition; issueRetenue: IssueDecision | null
  taches: TacheProposeeApi[]; commentaire: string
}
export type PropositionActionApi = { libelle: string; responsable: string; echeance: string | null; citation: CitationTranscription; statut: StatutProposition }
export type VuePropositionsApi = { propositions: { modele: string; versionPrompt: string; issues: PropositionIssueApi[]; actions: PropositionActionApi[] }; obsolete: boolean }
export type ResultatProposerIssuesApi = {
  degrade: boolean
  /** Propositions écrites (UX-E32) ; `compteRendu` : markdown composé par le serveur, écrit sur la séance seulement à la validation. */
  propositions?: {
    compteRendu: string | null
    issues: readonly { adr: string; issue: string; citation: { segment: number } }[]
    actions: readonly { libelle: string; responsable: string; citation: { segment: number } }[]
  } | null
}
/** Décision de l'architecte sur une proposition d'issue : écarter, ou retenir (issue, commentaire et, pour un report, une tâche). */
export type DecisionIssue =
  | { adr: string; decision: 'ecarter' }
  | { adr: string; decision: 'retenir'; issue: IssueDecision; commentaire: string; taches?: TacheProposeeApi[] }
/** Décision sur une proposition d'action, désignée par son rang. */
export type DecisionAction =
  | { index: number; decision: 'ecarter' }
  | { index: number; decision: 'retenir'; libelle: string | undefined; responsable: string | undefined; echeance?: string }
export type EntreeValiderPropositionsRevue =
  | { revue: string; issues: DecisionIssue[]; actions: [] }
  | { revue: string; issues: []; actions: DecisionAction[] }
export type ResultatValiderPropositionsRevueApi = { actionsAjoutees: number }
export type ResultatAppliquerIssuesApi = { appliquees: string[]; refusees: { adr: string }[] }

// --- Jurisprudence ---
export type DecisionJurisprudenceApi = { adr: string; titre: string; statut: string; dateDecision: string | null; relation: string; initiative: string | null; evaluation: string | null }
export type GroupeJurisprudenceApi = { regle: string; titre: string; decisions: DecisionJurisprudenceApi[]; total: number }
export type ComparableApi = { adr: string; titre: string; statut: string; dateDecision: string | null; initiative: string | null; score: number; raisons: { code: string; ref: string }[] }
export type VueJurisprudenceApi = { cible: { type: 'regle' | 'adr' | 'initiative'; id: string }; regles: GroupeJurisprudenceApi[]; comparables: ComparableApi[] }
export type DecisionsProposeesApi = { degrade: boolean; propositions: { adr: string; titre: string; statut: string; dateDecision: string | null; motif: string }[] }

// --- Décisions ---
/** Décisions soumises en attente, groupées (`GET /decisions-en-attente?groupe=enjeu`). */
export type GroupeDecisionsEnAttenteApi = { cle: string | null; adrs: { adr: string; attenteJours: number; requisAvant: string | null }[] }
export type ResultatProposerArbitrageApi = { decision: { id: string }; corps: 'redige' | 'vide' }
export type EntreeProposerArbitrage = {
  nature: 'dependance_non_tenue' | 'adherence_conflit'; initiatives: readonly string[]; ecartJours?: number; portefeuille?: string
}
/** Changement de statut d'une tâche d'ADR (`gererTacheAdr`) ; les autres opérations passent par le formulaire de commande. */
export type EntreeStatutTacheAdr = { adr: string; operation: 'statut'; id: string; statut: string }
export type EntreePlanifierRevue = { typeInstance: string; date: string; dureeMin: number; titre: string }
export type ResultatPlanifierRevueApi = { id?: string } | null
/** Une action de suivi d'une revue, telle que la porte la fiche. */
export type ActionSuivi = { libelle: string; responsable: PersonneApi; echeance: string; statut: string }

// --- Geste de décision (UX-E29) : lectures calculées par le serveur, aucune règle côté front ---
export type ValeursCelluleApi = Readonly<Record<string, string | number | null>>
export type CelluleEffetApi = { code: string; ton: 'neutre' | 'bien' | 'mal'; valeurs: ValeursCelluleApi; precision?: { code: string; valeurs: ValeursCelluleApi } }
export type BarreCalendrierApi = { initiative: string; debut: string | null; fin: string | null; abandonnee: boolean }
export type DossierDecisionApi = { complet: boolean; presents: number; attendus: number; manquants: string[] }
export type EffetOptionApi = { code: string; initiative: string | null; jours: number | null; trimestres: number | null; montant?: number | null; capex?: number | null }
export type OptionGesteApi = {
  id: string; titre: string; resume: string; recommandee: boolean; accepte: string; origine: 'personne' | 'assistant' | 'calcul'; effet: EffetOptionApi | null
  lignes: Record<string, CelluleEffetApi>; automatiques: string[]; calendrier: BarreCalendrierApi[]; signaux: string[]; ignore: string | null
}
export type GesteDecisionApi = {
  id: string; titre: string; statut: string; decideur: unknown; nature: string | null; ecartJours: number | null; optionRetenue: string | null
  options: OptionGesteApi[]; aujourdhui: BarreCalendrierApi[]; dossier: DossierDecisionApi
  /** Séance où la décision est inscrite sans issue, et séances où l'inscrire ou la replanifier (la courante y figure toujours). */
  seance: SeancePossibleApi | null; seancesPossibles: SeancePossibleApi[]
  /** Geste « Proposer » : brouillon → soumise (`soumettreDecision`). */
  proposer: { permis: boolean; raison: 'etat' | 'role' | 'decision_sans_texte' | null }
  document: DocumentGesteApi | null
  aSavoir: {
    initiatives: { initiative: string; titre: string; debut: string | null; montantAnnee: number | null }[]
    comparable: { decision: string; titre: string; optionRetenue: string | null; titreOption: string | null; raisons: string[] } | null
  }
  peutRendre: { permis: boolean; raison: 'role' | 'etat' | 'porte' | null; auNomDuDecideur: boolean }
  /** Gestes de la décision unique (UX-E36), servis par le serveur : critères libres, réouverture, rattachement d'une porte à une revue. */
  gestes: {
    definirCriteres: { permis: boolean; raison: 'role' | 'etat' | 'type' | null; max: number }
    rouvrir: { permis: boolean; raison: 'role' | 'etat' | 'type' | null }
    rattacher: { permis: boolean; raison: 'role' | 'etat' | 'type' | 'deja' | 'aucune_revue' | null; revues: { revue: string; type: string; initiative: string }[] }
  }
  empreintes: Record<string, string>
  application: { le: string; lignes: { cle: string; objet: string; avant: string | null; apres: string | null }[]; retirees: string[] } | null
}
export type SeancePossibleApi = { id: string; typeInstance: string; date: string; statut: string; jours: number | null }
export type DocumentGesteApi = { nature: 'lien'; url: string; libelle: string; par: string; le: string } | { nature: 'fichier'; nom: string; par: string; le: string }
/** Bloc de la séance où le point est rangé (calculé par le serveur, jamais lu sur le titre). */
export type CategoriePointApi = 'design_authority' | 'porte_a' | 'porte_b' | 'autres'
export type PointSeanceApi = {
  decision: string; titre: string; statut: string; categorie: CategoriePointApi; ordre: number; dureeMin: number | null; issue: string | null; optionRetenue: string | null
  dossier: DossierDecisionApi; options: { id: string; titre: string; recommandee: boolean; code: string | null }[]; application: { lignes: number; retirees: number } | null
}
export type SeanceGesteApi = {
  revue: string; titre: string; statut: string; date: string; demarreeLe: string | null; dureeMin: number; animateur: unknown; points: PointSeanceApi[]
  avancement: { rendus: number; total: number }; dureePoints: number; depassement: number | null; peutDemarrer: boolean; peutRendre: boolean; aVenir: boolean
}
export type EntreeRendreDecisionApi = {
  id: string; revue?: string; optionRetenue: string; motif?: string; retirees?: string[]
  taches?: { libelle: string; responsable?: unknown; echeance?: string | null }[]; empreintes: Record<string, string>
  /** Demande budgétaire accordée partiellement (UX-E39) : parts CAPEX et OPEX accordées, en euros. */
  accorde?: { capex: number; opex: number }
}
export type OptionComprise = { titre: string; effet: EffetOptionApi | null; accepte: string; origine: 'assistant' | 'personne'; degrade: boolean }
export type OptionProposeeApi = { titre: string; resume: string; accepte: string; effet: EffetOptionApi; origine: 'assistant' | 'calcul' }
export type SuiteProposeeApi = { libelle: string; responsable: string | null; delaiJours: number | null }

/** Un scénario proposé par l'assistant (rien n'est écrit) : `refus` non nul = contrôle du code échoué (code neutre), le scénario est montré avec sa raison. */
export type ScenarioProposeApi = { titre: string; resume: string; montant: number | null; dureeTrimestres: number | null; lots: string[]; refus: string | null }
export type CriterePoseApi = { libelle: string; valeurs: { scenario: string; texte: string }[]; refus: string | null; origine: 'document' | 'assistant' }
export type ResultatScenariosApi = { source: 'pptx' | 'echange'; degrade: boolean; scenarios: ScenarioProposeApi[]; criteres?: CriterePoseApi[] }
export type EntreeProposerScenariosApi = { decision: string; source: 'pptx' | 'echange'; message?: string; piece?: string }
