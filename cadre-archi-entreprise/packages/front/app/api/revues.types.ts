import type { Geste } from './communs.types'
import type { NomsApi } from '~/utils/personnes'

/**
 * Forme des lectures des revues d'engagement telles que le front les lit (contrat de la LLD `docs/lld/revue-engagement.md` § 5.1 et 8.10) : le serveur
 * calcule tout (gestes, volet budgétaire, phrases par code, préremplissage) ; le front ne fait qu'afficher. Montants en euros, absents (nuls) quand le
 * budget n'est pas visible.
 */
export type TypeRevueApi = 'a' | 'b' | 'intermediaire'
export type EtatRevueApi = 'franchie' | 'ajournee' | 'refusee' | 'confirmee' | 'reduite' | 'refusee_demande' | 'suspendue' | 'arretee' | 'prevue' | 'a_planifier' | 'non_passee'
export type IssueRevueApi = 'go' | 'go_reserves' | 'go_partiel' | 'ajourne' | 'no_go' | 'confirme' | 'reduit' | 'refuse' | 'suspendu' | 'arrete'
export type MotifRevueApi = 'budget' | 'perimetre' | 'calendrier' | 'arbitrage' | 'autre'
export type NatureDemandeApi = 'initiale' | 'supplementaire'
export type MaturiteApi = 'indicative' | 'macro' | 'fermee'
export type ChoixDecisionApi = 'valide' | 'valide_en_partie' | 'refuse' | 'suspendu' | 'arrete' | 'ajourne'

export type LotRevueApi = { id: string; titre: string }
export type PerimetreRevueApi = { portee: 'initiative' | 'lots'; lots: readonly LotRevueApi[] }
export type SeanceRevueApi = { id: string; typeInstance: string; date: string; statut: string; jours: number | null }
/** Charge d'une séance proposée : points inscrits, minutes qu'ils occupent et durée de la séance. */
export type ChargeSeanceApi = { points: number; minutes: number; dureeMin: number }
export type SeancePossibleApi = SeanceRevueApi & { charge?: ChargeSeanceApi }
export type DemandeProposeeApi = { total: LigneVoletApi; ecart: LigneVoletApi; mention: 'chiffrage_initiative' | 'chiffrage_lots' | null }
export type LigneVoletApi = { montant: number | null; dureeTrimestres: number | null }
export type DecisionVoletApi = 'en_attente' | 'valide' | 'valide_en_partie' | 'reporte' | 'refuse' | 'arrete' | 'suspendu'
export type VoletBudgetApi = {
  avant: LigneVoletApi
  demande: { ecart: LigneVoletApi; nature: NatureDemandeApi }
  accorde: { ecart: LigneVoletApi; enTotalite: boolean } | null
  apres: LigneVoletApi
  inchange: boolean
  decision: DecisionVoletApi
}

export type IndicationAttenduApi =
  | { code: 'maturite'; maturite: MaturiteApi }
  | { code: 'avis'; avis: 'favorable' | 'avec_reserves' | 'defavorable' | null; seance: SeanceRevueApi | null }
  | { code: 'ecart'; montant: number | null; dureeTrimestres: number | null }
  | { code: 'inchange' }

export type AttenduRevueApi = {
  code: string; statut: 'fourni' | 'partiel' | 'non_demarre'; auto: boolean; force: boolean; note: string | null
  indication: IndicationAttenduApi | null; forcer: Geste | null
}
export type AvisPrealableApi = {
  seance: SeanceRevueApi | null; etat: 'a_demander' | 'demande' | 'favorable' | 'reserves' | 'defavorable'; position: 'avant' | 'apres' | null; decision: string | null
  seancesPossibles?: readonly SeancePossibleApi[]
}
export type InstantaneRevueApi = {
  figeLe: string; attendus: readonly { code: string; statut: string; auto: boolean; force: boolean }[]; volet: VoletBudgetApi | null; perimetre: { portee: 'initiative' | 'lots'; lots?: readonly string[] }
  maturite: MaturiteApi; avis: { decision: string; avis: string } | null; decision: string | null; decideur: string | { annuaire: string } | null; optionRetenue: string | null; nature: NatureDemandeApi
}
export type ReouvertureRevueApi = { le: string; par: unknown; motif: string; ancienne: string; issue: IssueRevueApi; instantane: InstantaneRevueApi | null }
export type GestesRevueApi = {
  modifier: Geste; changerSeance: Geste; retirer: Geste; demanderAvis: Geste; preparerDossier: Geste; proposerDecision: Geste
  /** « Rouvrir » une porte tranchée : `decision` est celle en vigueur (à remplacer). */
  rouvrir: Geste & { decision: string | null }
  /** « Télécharger le dossier de choix » : `decision` est celle dont on télécharge le dossier présenté. */
  telechargerDossier: Geste & { decision: string | null }
  issuesProposables: readonly { issue: IssueRevueApi; geste: Geste; /** Axes de valeur sans note (raison `valeur_non_declaree`). */ manque?: readonly string[] }[]
}
export type RevueApi = {
  id: string; type: TypeRevueApi; libelle: string; etat: EtatRevueApi; perimetre: PerimetreRevueApi; motif: MotifRevueApi | null; precision: string | null; nature: NatureDemandeApi
  instance: string; seance: SeanceRevueApi | null; regularisation: boolean; seancesPossibles: readonly SeancePossibleApi[]
  attendus: readonly AttenduRevueApi[]; score: { fournis: number; total: number; pourcent: number }
  budgetPropose: { avantVu: LigneVoletApi; ecart: { montant: number | null; dureeTrimestres: number | null }; budgetChangeDepuis: boolean; /** Qui a validé la demande, quand, d'où elle venait (UX-E32-F04). */ trace: { par: string; le: string; origine: 'personne' | 'assistant' | 'import' | 'chiffrage' } | null } | null
  /** La demande reprise du chiffrage, tant qu'elle n'est pas enregistrée (UX-E32-F04) : écrite par le serveur. */
  demandeProposee: DemandeProposeeApi | null
  voletBudget: VoletBudgetApi | null; horsDemande: readonly LotRevueApi[]; instantane: InstantaneRevueApi | null
  /** Réouvertures passées (la plus ancienne d'abord), jamais retirées. */
  reouvertures: readonly ReouvertureRevueApi[]
  issue: IssueRevueApi | null; trancheeLe: string | null; decision: { id: string; statut: string; titre: string } | null
  avisPrealable: AvisPrealableApi; alertes: readonly string[]; gestes: GestesRevueApi
}
export type RevuesApi = {
  initiative: string; revues: readonly RevueApi[]; lotsCouverts: { tous: boolean; lots: readonly LotRevueApi[] }; maturite: MaturiteApi
  situation: { code: string; revueEnCours: string | null; derniereRevue: { id: string; type: TypeRevueApi; issue: IssueRevueApi; trancheeLe: string } | null; nombreRevues: number }
  prochaineAction: { code: 'planifier_seance' | 'proposer_decision' | 'soumettre_decision' | 'rendre_decision'; revue: string; decision: string | null } | null
  preparer: Geste
}

export type DemandeRevueApi = { perimetre: PerimetreRevueApi; ecart: { montant: number | null; dureeTrimestres: number | null }; nature: NatureDemandeApi }
export type OptionRevueApi = {
  id: string; titre: string; resume: string; recommandee: boolean; etat: 'proposee' | 'retenue' | 'ecartee'; demande: DemandeRevueApi; volet: VoletBudgetApi | null; horsDemande: readonly LotRevueApi[]
}
export type DocumentRevueApi = { format: 'DOCX' | 'PPTX' | 'PDF' | 'XLSX' | 'LIEN'; par: string; le: string } & ({ nature: 'lien'; url: string; libelle: string } | { nature: 'fichier'; chemin: string })
export type SavoirAvantDeTrancherApi =
  | { code: 'avis_manquant' | 'avis_reserves' | 'avis_defavorable' | 'budget_a_change' | 'recommandation_differente' }
  | { code: 'avis_apres_revue'; seance: SeanceRevueApi | null }
  | { code: 'attendus_incomplets'; fournis: number; total: number }
export type DecisionRevueApi = {
  decision: { id: string; statut: string; titre: string }; initiative: { id: string; titre: string }; revue: RevueApi; seance: SeanceRevueApi | null
  decideur: string | { annuaire: string }; noms: NomsApi; demande: DemandeRevueApi; options: readonly OptionRevueApi[]; optionRetenue: string | null; recommandationDifferente: boolean
  document: DocumentRevueApi | null; volet: VoletBudgetApi | null; voletParOption: Readonly<Record<string, VoletBudgetApi | null>>
  prerempli: { optionRetenue: string; choix: ChoixDecisionApi; montantAccorde: number | null; dureeAccordee: number | null } | null
  choix: readonly { choix: ChoixDecisionApi; issue: IssueRevueApi | null; geste: Geste }[]
  aSavoirAvantDeTrancher: readonly SavoirAvantDeTrancherApi[]
  gestes: { rendre: Geste; modifierOptions: Geste; definirDocument: Geste }
}

/** Écart de budget demandé à saisir : un supplément (`ecart`), le serveur écrit le reste. */
export type BudgetProposeSaisieApi = { ecart: { montant?: number | null; dureeTrimestres?: number | null } }
export type PerimetreSaisieApi = { portee: 'initiative' } | { portee: 'lots'; lots: readonly string[] }
export type EntreePreparerRevueApi = {
  id: string; type: TypeRevueApi; perimetre?: PerimetreSaisieApi; motif?: MotifRevueApi | null; precision?: string | null; seance?: string | null; nature?: NatureDemandeApi | null; budgetPropose?: BudgetProposeSaisieApi | null
}
export type EntreeModifierRevueApi = {
  id: string; revue: string; seance?: string | null; perimetre?: PerimetreSaisieApi; motif?: MotifRevueApi | null; precision?: string | null; nature?: NatureDemandeApi | null; budgetPropose?: BudgetProposeSaisieApi | null
}
export type EntreeOptionApi = { id?: string; titre: string; resume?: string; recommandee?: boolean; effet?: { code: string; initiative: string | null; jours: number | null; trimestres: number | null } | null; accepte?: string; origine?: 'personne' | 'assistant' | 'calcul'; demande?: { perimetre: PerimetreSaisieApi; ecart: { montant: number | null; dureeTrimestres: number | null } } | null }
export type EntreeDocumentApi = { nature: 'lien'; url: string; libelle: string } | { nature: 'fichier'; chemin: string }
export type EntreeRendreDecisionApi = {
  decision: string; optionRetenue: string; choix: ChoixDecisionApi; avecReserves?: boolean; montantAccorde?: number | null; dureeAccordee?: number | null; motif?: string
}

export type ResultatDepotDossierApi = { piece: { nom: string }; passages: number }

/** Critère libre d'une décision ADR ou arbitrage (UX-E36) : un libellé et une valeur par option. */
export type CritereDecisionApi = { id: string; libelle: string; origine: 'personne' | 'document' | 'assistant'; valeurs: Record<string, string> }
/** Saisie d'un critère : sans `id`, un nouveau ; avec `id`, celui qui est modifié. La liste envoyée remplace celle de la décision. */
export type SaisieCritereApi = { id?: string; libelle: string; valeurs?: Record<string, string>; origine?: 'personne' | 'assistant' | 'document' }
