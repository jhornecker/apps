import { z } from 'zod'
import { ajouterJours, compareDatesIso, type DateIso } from './temps.ts'
import type { Decision, TypeDecision } from './objets/decision.ts'
import type { Instance, TypeInstance } from './objets/instance.ts'

/** Extensions de Cadre. Le cœur ne dépend d'aucune ; une extension inactive ne laisse aucune trace (spec-roadmap › Périmètres produit). */
export const EXTENSIONS = ['architecture', 'capacite', 'budget'] as const
export const Extension = z.enum(EXTENSIONS)
export type Extension = z.infer<typeof Extension>

/** Extensions actives par défaut : un référentiel du MVP est un référentiel d'architecture (ADR projet « ID, statuts et séances »). */
export const EXTENSIONS_PAR_DEFAUT: readonly Extension[] = ['architecture']

/** Types de décision qui n'existent qu'avec l'extension Architecture (RG-DEC-02). */
export const TYPES_DECISION_ARCHITECTURE: readonly TypeDecision[] = ['adr']
/** Types d'instance qui n'existent qu'avec l'extension Architecture (RG-DEC-02). */
export const TYPES_INSTANCE_ARCHITECTURE: readonly TypeInstance[] = ['revue_architecture']

/** Types de décision qui n'existent qu'avec l'extension Budget (UX-E04-F04) : créés par `acterSnapshot` seulement. */
export const TYPES_DECISION_BUDGET: readonly TypeDecision[] = ['arbitrage_budgetaire']

const TOUS_TYPES_DECISION: readonly TypeDecision[] = ['arbitrage', 'porte', 'avis_architecture', 'adr', 'arbitrage_budgetaire']
const TOUS_TYPES_INSTANCE: readonly TypeInstance[] = ['comite_portefeuille', 'comite_dsi', 'revue_architecture', 'comite_mep', 'comite_investissement']

export const typesDecisionDisponibles = (extensions: readonly Extension[]): readonly TypeDecision[] =>
  TOUS_TYPES_DECISION.filter((t) =>
    (extensions.includes('architecture') || !TYPES_DECISION_ARCHITECTURE.includes(t)) && (extensions.includes('budget') || !TYPES_DECISION_BUDGET.includes(t)))

export const typesInstanceDisponibles = (extensions: readonly Extension[]): readonly TypeInstance[] =>
  extensions.includes('architecture') ? TOUS_TYPES_INSTANCE : TOUS_TYPES_INSTANCE.filter((t) => !TYPES_INSTANCE_ARCHITECTURE.includes(t))

/** L'objet est-il visible avec ces extensions ? Les décisions `adr` et `arbitrage_budgetaire`, les instances `revue_architecture` et l'exercice (extension Budget) en dépendent. */
export const objetVisible = (objet: { readonly type: string; readonly typeDecision?: string; readonly typeInstance?: string }, extensions: readonly Extension[]): boolean => {
  if (objet.type === 'exercice') return extensions.includes('budget')
  if (objet.type === 'decision' && objet.typeDecision !== undefined && !extensions.includes('budget') && (TYPES_DECISION_BUDGET as readonly string[]).includes(objet.typeDecision)) return false
  // UX-E23 : les données maîtres sont une rubrique de l'extension Architecture.
  if (objet.type === 'donnee_maitre') return extensions.includes('architecture')
  if (extensions.includes('architecture')) return true
  if (objet.type === 'decision') return objet.typeDecision === undefined || !(TYPES_DECISION_ARCHITECTURE as readonly string[]).includes(objet.typeDecision)
  if (objet.type === 'instance') return objet.typeInstance === undefined || !(TYPES_INSTANCE_ARCHITECTURE as readonly string[]).includes(objet.typeInstance)
  return true
}

/**
 * Instance qui prend un type de décision par défaut (spec-roadmap › Registre, « Questions ouvertes » : élection par le comité du
 * portefeuille ; porte A : comité du portefeuille, porte B : comité DSI — le défaut retient la porte B, la porte A se choisit).
 */
export const instanceParDefaut = (type: TypeDecision): TypeInstance => {
  switch (type) {
    case 'arbitrage':
    case 'arbitrage_budgetaire':
      return 'comite_portefeuille'
    case 'porte':
      return 'comite_investissement'
    case 'avis_architecture':
    case 'adr':
      return 'revue_architecture'
  }
}

/** Ce qu'un comité accepte à son ordre du jour (UX-E39, LLD § 2.6) : un sujet est une demande budgétaire, une porte, un avis ou ADR d'architecture, ou un autre point. */
export type SujetSeance = 'demande_budgetaire' | 'porte' | 'avis_ou_adr' | 'autre'

/** Sujet que représente une décision au regard des comités. */
export const sujetDeDecision = (d: Pick<Decision, 'typeDecision'> & { readonly demandeBudgetaire?: unknown }): SujetSeance =>
  d.demandeBudgetaire !== undefined && d.demandeBudgetaire !== null ? 'demande_budgetaire' : d.typeDecision === 'porte' ? 'porte' : d.typeDecision === 'avis_architecture' || d.typeDecision === 'adr' ? 'avis_ou_adr' : 'autre'

/**
 * Règle `sujetsAdmis` : le comité d'investissement prend les demandes budgétaires et les portes A et B ; la revue d'architecture, les avis et ADR ; le comité MEP, aucune
 * décision (ses versions passent par UX-E16 et UX-E37) ; le comité DSI et le comité de portefeuille gardent leur comportement d'avant (tout sauf une demande budgétaire).
 */
export const sujetAdmis = (typeInstance: TypeInstance, sujet: SujetSeance): boolean => {
  switch (typeInstance) {
    case 'comite_investissement': return sujet === 'demande_budgetaire' || sujet === 'porte'
    case 'revue_architecture': return sujet === 'avis_ou_adr'
    case 'comite_mep': return false
    default: return sujet !== 'demande_budgetaire'
  }
}

/** Instance effective d'une décision : celle qu'elle porte, sinon le défaut de son type. */
export const instanceDeDecision = (decision: Pick<Decision, 'typeDecision' | 'typeInstance'>): TypeInstance => decision.typeInstance ?? instanceParDefaut(decision.typeDecision)

/** La séance appartient-elle à l'instance de la décision ? (même type d'instance ; portefeuille égal ou non précisé d'un côté) */
export const seanceConvient = (decision: Pick<Decision, 'typeDecision' | 'typeInstance' | 'portefeuille'>, seance: Pick<Instance, 'typeInstance' | 'portefeuille'>): boolean =>
  seance.typeInstance === instanceDeDecision(decision) && (decision.portefeuille === null || seance.portefeuille === null || decision.portefeuille === seance.portefeuille)

type SeanceAgenda = Pick<Instance, 'id' | 'typeInstance' | 'portefeuille' | 'statut' | 'date'>

/** Agenda d'une instance : ses séances triées par date puis par ID (ordre stable). */
export const agendaInstance = <T extends SeanceAgenda>(seances: readonly T[], filtre: { readonly typeInstance: TypeInstance; readonly portefeuille?: string | null }): readonly T[] =>
  seances
    .filter((s) => s.typeInstance === filtre.typeInstance && (filtre.portefeuille == null || s.portefeuille === null || s.portefeuille === filtre.portefeuille))
    .toSorted((a, b) => compareDatesIso(a.date, b.date) || Number(a.id > b.id) - Number(a.id < b.id))

/** Horizon des échéances d'instances affichées à côté du calendrier : les 30 jours qui suivent aujourd'hui (jours calendaires). */
export const HORIZON_ECHEANCES_JOURS = 30

/**
 * Échéances des instances : les séances encore à tenir (planifiée ou ordre du jour validé), datées d'aujourd'hui jusqu'à `horizonJours` jours plus tard
 * (bornes comprises), dans l'ordre chronologique puis par ID.
 */
/** LA règle d'une séance « encore à tenir » : planifiée ou ordre du jour validé. Instances et Flash la lisent, pour compter les mêmes séances. */
export const estSeanceATenir = (statut: string): boolean => statut === 'planifiee' || statut === 'ordre_du_jour_valide'

export const echeancesInstances = <T extends SeanceAgenda>(seances: readonly T[], aujourdhui: DateIso, horizonJours: number = HORIZON_ECHEANCES_JOURS): readonly T[] => {
  const limite = ajouterJours(aujourdhui, horizonJours)
  return seances
    .filter((s) => estSeanceATenir(s.statut) && compareDatesIso(s.date, aujourdhui) >= 0 && compareDatesIso(s.date, limite) <= 0)
    .toSorted((a, b) => compareDatesIso(a.date, b.date) || Number(a.id > b.id) - Number(a.id < b.id))
}

/**
 * Prochaine séance d'une décision soumise : la première séance **planifiée** (l'ordre du jour n'est pas encore validé), datée
 * d'aujourd'hui ou plus tard, de l'instance de la décision. `null` : aucune (l'alerte `aucune_seance_prevue` est levée, rien ne bloque).
 */
export const prochaineSeance = <T extends SeanceAgenda>(
  decision: Pick<Decision, 'typeDecision' | 'typeInstance' | 'portefeuille'>,
  seances: readonly T[],
  aujourdhui: DateIso,
): T | null =>
  agendaInstance(
    seances.filter((s) => s.statut === 'planifiee' && compareDatesIso(s.date, aujourdhui) >= 0 && seanceConvient(decision, s)),
    { typeInstance: instanceDeDecision(decision) },
  )[0] ?? null

/** Alertes d'une décision, calculées à la lecture, jamais stockées ni bloquantes. */
export const ALERTES_DECISION = ['aucune_seance_prevue', 'portefeuille_inconnu', 'porte_sans_effet', 'avis_sans_effet'] as const
export type AlerteDecision = (typeof ALERTES_DECISION)[number]

/** Initiative vue par les alertes de porte et d'avis : ses revues d'engagement (UX-E21). */
type InitiativePortes = { readonly id: string; readonly revues: readonly { readonly id: string; readonly decision: string | null; readonly avisArchi: string | null }[] }
type ContexteAlertes = {
  readonly seances: readonly SeanceAgenda[]
  readonly portefeuilles: readonly string[]
  readonly aujourdhui: DateIso
  /** Initiatives désignées par les liens `franchit` et `avis_sur` (L4-E10) ; absent : ces alertes ne sont pas calculées. */
  readonly initiatives?: readonly InitiativePortes[]
}

type DecisionAlertee = Pick<Decision, 'id' | 'typeDecision' | 'typeInstance' | 'portefeuille' | 'statut' | 'liens'>

/** Une décision de porte acceptée dont l'effet n'est pas porté par l'initiative (cible disparue, écriture interrompue). */
const porteSansEffet = (decision: DecisionAlertee, initiatives: readonly InitiativePortes[]): boolean => {
  if (decision.typeDecision !== 'porte') return false
  const lien = decision.liens.find((l) => l.type === 'franchit')
  if (lien?.type !== 'franchit') return false
  const cible = initiatives.find((i) => i.id === lien.cible)
  return cible?.revues.find((r) => r.id === lien.revue)?.decision !== decision.id
}

/** Un avis d'architecture accepté dont l'effet n'est pas porté : un avis plus récent peut avoir remplacé celui-ci, seule une revue sans aucun avis le signale. */
const avisSansEffet = (decision: DecisionAlertee, initiatives: readonly InitiativePortes[]): boolean => {
  if (decision.typeDecision !== 'avis_architecture') return false
  const lien = decision.liens.find((l) => l.type === 'avis_sur')
  if (lien?.type !== 'avis_sur') return false
  const cible = initiatives.find((i) => i.id === lien.cible)
  return (cible?.revues.find((r) => r.id === lien.revue)?.avisArchi ?? null) === null
}

export const alertesDecision = (decision: DecisionAlertee, contexte: ContexteAlertes): readonly AlerteDecision[] => {
  const alertes: AlerteDecision[] = []
  if (decision.portefeuille !== null && !contexte.portefeuilles.includes(decision.portefeuille)) alertes.push('portefeuille_inconnu')
  // Soumise mais inscrite à aucune séance, alors qu'aucune séance à venir n'existe pour son instance.
  if (decision.statut === 'soumise' && !decision.liens.some((l) => l.type === 'inscrit_a') && prochaineSeance(decision, contexte.seances, contexte.aujourdhui) === null) {
    alertes.push('aucune_seance_prevue')
  }
  if (decision.statut === 'acceptee' && contexte.initiatives !== undefined) {
    if (porteSansEffet(decision, contexte.initiatives)) alertes.push('porte_sans_effet')
    if (avisSansEffet(decision, contexte.initiatives)) alertes.push('avis_sans_effet')
  }
  return alertes
}
