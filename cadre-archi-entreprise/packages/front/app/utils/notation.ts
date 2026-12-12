import type { CodeTime } from '~/utils/capacites'
import type { CouleurStatut } from '~/utils/statuts'

// Écrans de la notation (UX-E10-L4, LLD docs/lld/UX-E10-F09.md) : forme des réponses de l'API, recopiée des sorties zod de l'application
// (le front n'importe pas le domaine). Aucune règle ici : notes, écarts, quadrants, priorités, positions et droits viennent du serveur.

export type Criticite = 'basse' | 'moyenne' | 'haute'
export type Provenance = 'saisi' | 'importe' | 'assistant' | 'calcul'
export type ModeNote = 'proposee' | 'forcee' | 'manuelle'
export type Priorite = 'haute' | 'moyenne' | 'basse'
export type NiveauFin = 'supportee' | 'moins_de_2_ans' | 'hors_support'
export type CritereSaisi = 'dette' | 'stabilite' | 'completude' | 'satisfaction' | 'contournements'
export type Axe = 'sante' | 'adequation'

/** Raisons d'un geste refusé (serveur : `RaisonGeste`) ; libellés `notation.geste.raison.<code>`. */
export type RaisonGeste =
  | 'role' | 'a_venir' | 'desactivee' | 'validee' | 'contradictions' | 'graphe_vide' | 'graphe_valide' | 'graphe_non_valide' | 'extension_inactive' | 'aucune_nc' | 'aucun_point' | 'adr_deja_redige'
  | 'assistant_inactif' | 'valeur_non_declaree' | 'qualification_vide' | 'statut' | 'perimetre' | 'sans_perimetre' | 'incorporee'
export type Geste = { permis: boolean; raison: RaisonGeste | null }
export type OptionRetenue = { valeur: string; note: number; mode: ModeNote }
export type Trace = { provenance: Provenance; par: string; le: string }
export type SignalRevue = { motif: string; ref: string | null; le: string }
/** Signal prêt à afficher : technologie et version en clair, fin retenue et mois qui restent (calculés par le serveur). */
export type SignalEcran = SignalRevue & { objet: string | null; fin: string | null; dansMois: number | null }
export type Marques = { placeeALaMain: boolean; forcee: boolean; sansMotif: boolean }
export type TimeLigne = { propose: CodeTime | null; decide: CodeTime | null; ecart: boolean }
export type Proposition = { note: number | null; moyenne: number | null; comptes: { critere: string; valeur: number }[]; plafonnee: boolean; criteresAuPlusBas: string[] }

export type AxeNotation = {
  proposition: Proposition
  retenue: number | null
  mode: ModeNote | null
  implicite: boolean
  motif: string | null
  proposeeAuGeste: number | null
  provenance: Provenance | null
  par: string | null
  le: string | null
  nouvelleProposition: number | null
}

export type NotationApplication = {
  application: string
  criteres: Record<CritereSaisi, (Trace & { valeur: string }) | null>
  nombreUtilisateurs: (Trace & { valeur: number }) | null
  sante: AxeNotation
  adequation: AxeNotation
  time: TimeLigne & { justification: string | null }
  marques: Marques
  prioriteRefonte: Priorite | null
  finDeSupport: { le: string | null; atteinte: boolean; connueLe: string | null; ref: string | null; source: 'technologie' | 'repli'; niveau: NiveauFin } | null
  revue: { statut: 'a_noter' | 'a_jour' | 'a_revoir'; aRevoir: boolean; revueLe: string | null; revueImplicite: boolean; prochaineRevue: string | null; motifs: SignalRevue[] }
  seuils: {
    prioriteRefonte: { adequationMax: number; utilisateursHaute: number; utilisateursMoyenne: number }
    horizonFinSupportMois: number
    delaiRevueMois: number
    synchronisationAuto: boolean
  }
}

export type AxeApercu = { proposition: Proposition; options: OptionRetenue[]; choix: { mode: ModeNote; note: number } | null; motifDemande: boolean }
export type ApercuNotation = {
  sante: AxeApercu
  adequation: AxeApercu
  architecture: { note: number | null; niveau: 'architecte' | 'familles' | 'regles' | null }
  finDeSupport: { niveau: NiveauFin; le: string | null; ref: string | null; objet: string | null } | null
  time: TimeLigne
  prioriteRefonte: Priorite | null
}

export type TechnologieUtilisee = {
  technologie: string
  titre: string
  versions: { cycle: string; fin: string | null; atteinte: boolean; niveau: NiveauFin | null }[]
  niveau: NiveauFin | null
}

export type ArchitectureApi = {
  application: string
  note: number | null
  niveau: 'architecte' | 'familles' | 'regles' | null
  architecte: { note: number; commentaire: string | null; provenance: Provenance; par: string; le: string } | null
  familles: { note: number; avis: { cible: string; avis: string; par: string; le: string }[] } | null
  regles: { note: number; evaluation: string; valideeLe: string; conformes: number; ecarts: number; comptees: number } | null
  cibles: string[]
  comptesParFamille: { famille: string; conformes: number; ecarts: number; aConfirmer: number; nonApplicables: number }[]
  evaluation: { id: string; titre: string; valideeLe: string } | null
}

export type OngletNotationApi = {
  application: { id: string; titre: string; criticite: Criticite }
  notation: NotationApplication
  apercu: ApercuNotation
  choix: { sante: string | null; adequation: string | null }
  technologies: TechnologieUtilisee[]
  ajoutables: { technologie: string; titre: string; versions: string[] }[]
  signaux: SignalEcran[]
  architecture: ArchitectureApi
  /** Dernière demande à l'assistant (UX-E10-F12), `null` sans demande. */
  propositions: PropositionsNotationApi | null
  gestes: { noter: Geste; revue: Geste; architecture: Geste; technologies: Geste; assistant: Geste; propositions: Geste }
}

/** Propositions de l'assistant (UX-E10-F12) : état et effet rendus par le serveur ; `deja` : la valeur est déjà en place. */
export type CritereProposable = CritereSaisi | 'architecture'
/** Source lue par l'assistant, décrite par le code (audit M5a) : l'écran en compose le libellé, jamais le nom technique du bloc. */
export type SourcePropositionApi = { nom: string; nature: 'fiche' | 'document' | 'transcription' | 'initiative' | 'graphe' | 'regles'; objet: string | null; titre: string | null; date: string | null }
export type CitationNotationApi = { source: SourcePropositionApi | null; repere: string | null; locuteur: string | null; extrait: string }
export type PropositionNotationApi = {
  critere: CritereProposable
  valeur: string | number
  motif: string
  citations: CitationNotationApi[]
  etat: 'propose' | 'retenue' | 'ecartee' | 'deja'
  effet: { axe: Axe; note: number | null; plafonnee: boolean } | null
}
export type PropositionsNotationApi = { demandeeLe: string; sources: SourcePropositionApi[]; liste: PropositionNotationApi[]; enAttente: number }
/** Réponse de `demanderPropositionsNotation` ; `degrade` : assistant non configuré, rien n'est demandé. */
export type ResultatDemandeNotationApi = {
  degrade: boolean
  resultats: { application: string; statut: 'propose' | 'indisponible' | 'sortie_invalide' | 'erreur'; propositions: number; ecartees: number }[]
  /** Total des valeurs proposées sur le lot, rendu par le serveur. */
  propositions: number
}
/** La proposition de l'assistant sur un critère, s'il y en a une (recherche dans la liste rendue par le serveur). */
export const propositionDe = (lu: OngletNotationApi, critere: CritereProposable): PropositionNotationApi | null =>
  lu.propositions?.liste.find((p) => p.critere === critere) ?? null

/** Aperçu d'un import xlsx de la notation (UX-E10-F14) : lignes qui changent quelque chose, avec leurs erreurs. */
export type ValeurImport = string | number | null
export type LigneImportNotationApi = {
  ligne: number
  application: string
  titre: string | null
  changements: { champ: string; avant: ValeurImport; apres: ValeurImport }[]
  sante: { avant: number | null; apres: number | null }
  adequation: { avant: number | null; apres: number | null }
  erreurs: { colonne: string; code: string }[]
}
/** `aAppliquer` : lignes sans erreur qui changent quelque chose, compté par le serveur. */
export type ApercuImportNotationApi = { lignes: LigneImportNotationApi[]; inchangees: number; erreurs: number; aAppliquer: number }
/** Résultat de l'application d'un import : une écriture en échec n'arrête pas les suivantes. */
export type ResultatImportNotationApi = { appliquees: number; ecartees: number; applications: string[]; echecs: { application: string; code: string }[] }

export type SyntheseNotationApi = {
  notation: NotationApplication; decisionTime: { id: string; le: string } | null; signaux: SignalEcran[]
  /** Propositions de l'assistant en attente et leur effet (RG-IAN-07), rendues par le serveur. */
  assistant: PropositionNotationApi[]
  noter: Geste
}

export type AxeParc = {
  retenue: number | null; mode: ModeNote | null; motif: string | null; proposee: number | null; options: OptionRetenue[]
  /** Note qui résulterait des propositions de l'assistant en attente sur l'axe (UX-E10-F12). */
  assistant: { note: number | null; propositions: number } | null
}
export type LigneParc = {
  application: string
  titre: string
  criticite: Criticite
  utilisateurs: number | null
  sante: AxeParc
  adequation: AxeParc
  time: TimeLigne
  marques: Marques
  prioriteRefonte: Priorite | null
  revue: { statut: 'a_noter' | 'a_jour' | 'a_revoir'; motifs: SignalEcran[] }
  modifiable: boolean
}
export type NotationParcApi = {
  compteurs: { applications: number; placees: number; sansNote: number; aRevoir: number; propositions: number }
  tri: { cle: string; sens: 'asc' | 'desc' } | null
  lignes: LigneParc[]
  gestes: { exporter: Geste; importer: Geste; assistant: Geste; propositions: Geste }
}

export type Tranche = 'proche' | 'moyenne' | 'lointaine' | 'sans_objet'
export type PointCarte = {
  application: string
  titre: string
  criticite: Criticite
  sante: number
  adequation: number
  utilisateurs: number | null
  rayon: number | null
  rang: number
  tranche: Tranche
  propose: CodeTime
  decide: CodeTime | null
  ecart: boolean
  aRevoir: boolean
  marques: Marques
}
type Ref = { application: string; titre: string }
export type CarteTimeApi = {
  compteurs: { applications: number; placees: number; nonPlacees: number; ecarts: number; aRevoir: number }
  points: PointCarte[]
  priorites: (Ref & { utilisateurs: number | null; adequation: number; priorite: Priorite; propose: CodeTime | null })[]
  nonPlacees: (Ref & { manques: { axe: Axe; proposee: number | null; assistant: number | null }[]; decide: CodeTime | null })[]
  aRevoir: (Ref & { motif: SignalEcran })[]
  ecarts: (Ref & { propose: CodeTime; decide: CodeTime; justification: string | null })[]
  legende: { tailles: { utilisateurs: number; rayon: number }[]; tranches: { code: Tranche; de: number | null; a: number | null }[] }
  filtres: { domaines: string[]; domaine: string | null; criticite: Criticite | null }
  gestes: { exporterPptx: Geste; noter: Geste }
}

/** Niveaux de chaque critère saisi, du meilleur au plus mauvais (codes neutres du domaine, ordre d'affichage de la maquette 06). */
export const NIVEAUX_CRITERE: Readonly<Record<CritereSaisi, readonly string[]>> = {
  dette: ['faible', 'moyenne', 'forte'],
  stabilite: ['bonne', 'moyenne', 'mauvaise'],
  completude: ['complete', 'partielle', 'insuffisante'],
  satisfaction: ['bonne', 'moyenne', 'mauvaise'],
  contournements: ['aucun', 'quelques_uns', 'nombreux'],
}
export const CRITERES_SANTE = ['dette', 'stabilite'] as const satisfies readonly CritereSaisi[]
export const CRITERES_ADEQUATION = ['completude', 'satisfaction', 'contournements'] as const satisfies readonly CritereSaisi[]
export const CRITICITES: readonly Criticite[] = ['basse', 'moyenne', 'haute']
export const AVIS_FAMILLE = ['conforme', 'ecarts_mineurs', 'ecart_majeur'] as const

/** Couleur de statut d'un classement TIME (pastilles, quadrants) : même code couleur que la maquette 02. */
export const COULEUR_TIME: Readonly<Record<CodeTime, CouleurStatut>> = { invest: 'conforme', migrate: 'attente', eliminate: 'ecart', tolerate: 'brouillon' }
export const COULEUR_PRIORITE: Readonly<Record<Priorite, CouleurStatut>> = { haute: 'ecart', moyenne: 'attente', basse: 'brouillon' }
export const COULEUR_CRITICITE: Readonly<Record<Criticite, CouleurStatut>> = { haute: 'ecart', moyenne: 'attente', basse: 'brouillon' }

/** Lien vers l'onglet Notation d'une application. */
export const lienNotation = (id: string): string => `/fiches/${encodeURIComponent(id)}?onglet=notation`
