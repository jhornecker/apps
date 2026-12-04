import { z } from 'zod'
import { compareDatesIso, type DateIso } from './temps.ts'
import type { Decision, TypeDecision } from './objets/decision.ts'
import type { Instance, TypeInstance } from './objets/instance.ts'
import { effetPriorise, type Priorite } from './priorisation.ts'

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

const TOUS_TYPES_DECISION: readonly TypeDecision[] = ['priorisation', 'arbitrage', 'derogation', 'planification', 'porte', 'avis_architecture', 'adr', 'arbitrage_budgetaire']
const TOUS_TYPES_INSTANCE: readonly TypeInstance[] = ['comite_portefeuille', 'comite_dsi', 'revue_architecture']

export const typesDecisionDisponibles = (extensions: readonly Extension[]): readonly TypeDecision[] =>
  TOUS_TYPES_DECISION.filter((t) =>
    (extensions.includes('architecture') || !TYPES_DECISION_ARCHITECTURE.includes(t)) && (extensions.includes('budget') || !TYPES_DECISION_BUDGET.includes(t)))

export const typesInstanceDisponibles = (extensions: readonly Extension[]): readonly TypeInstance[] =>
  extensions.includes('architecture') ? TOUS_TYPES_INSTANCE : TOUS_TYPES_INSTANCE.filter((t) => !TYPES_INSTANCE_ARCHITECTURE.includes(t))

/** L'objet est-il visible avec ces extensions ? Les décisions `adr` et `arbitrage_budgetaire`, les instances `revue_architecture` et l'exercice (extension Budget) en dépendent. */
export const objetVisible = (objet: { readonly type: string; readonly typeDecision?: string; readonly typeInstance?: string }, extensions: readonly Extension[]): boolean => {
  if (objet.type === 'exercice') return extensions.includes('budget')
  if (objet.type === 'decision' && objet.typeDecision !== undefined && !extensions.includes('budget') && (TYPES_DECISION_BUDGET as readonly string[]).includes(objet.typeDecision)) return false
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
    case 'priorisation':
    case 'arbitrage':
    case 'derogation':
    case 'planification':
    case 'arbitrage_budgetaire':
      return 'comite_portefeuille'
    case 'porte':
      return 'comite_dsi'
    case 'avis_architecture':
    case 'adr':
      return 'revue_architecture'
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
export const ALERTES_DECISION = ['aucune_seance_prevue', 'portefeuille_inconnu', 'election_sans_effet', 'porte_sans_effet', 'avis_sans_effet', 'derogation_sans_effet', 'priorisation_sans_effet'] as const
export type AlerteDecision = (typeof ALERTES_DECISION)[number]

/** Scénario vu par l'alerte d'élection : son statut et la décision qui l'a élu. */
type ScenarioElection = { readonly id: string; readonly statut: string; readonly eluPar: string | null }
/** Initiative vue par les alertes de porte et d'avis : ses portes (L4-E10). */
type InitiativePortes = { readonly id: string; readonly portes: { readonly a: { readonly decision: string | null }; readonly b: { readonly decision: string | null; readonly avisArchi: string | null } } }
type ContexteAlertes = {
  readonly seances: readonly SeanceAgenda[]
  readonly portefeuilles: readonly string[]
  readonly aujourdhui: DateIso
  /** Scénarios désignés par les liens `elit` (L4-E08) ; absent : l'alerte d'élection n'est pas calculée. */
  readonly scenarios?: readonly ScenarioElection[]
  /** Initiatives désignées par les liens `franchit` et `avis_sur` (L4-E10) ; absent : ces alertes ne sont pas calculées. */
  readonly initiatives?: readonly InitiativePortes[]
  /** Dépendances déclarées (source et cible telles que déclarées, L4-E02) ; absent : l'alerte `derogation_sans_effet` n'est pas calculée. */
  readonly dependances?: readonly { readonly source: string; readonly cible: string }[]
  /** Priorité et rang des initiatives (L4-E05) et décisions de priorisation acceptées les plus récentes de leur portefeuille ; absents : l'alerte `priorisation_sans_effet` n'est pas calculée. */
  readonly priorites?: readonly { readonly id: string; readonly priorite: Priorite; readonly rang: number | null }[]
  readonly dernieresPriorisations?: ReadonlySet<string>
}

export const alertesDecision = (
  decision: Pick<Decision, 'id' | 'typeDecision' | 'typeInstance' | 'portefeuille' | 'statut' | 'liens'>,
  contexte: ContexteAlertes,
): readonly AlerteDecision[] => {
  const alertes: AlerteDecision[] = []
  if (decision.portefeuille !== null && !contexte.portefeuilles.includes(decision.portefeuille)) alertes.push('portefeuille_inconnu')
  // Soumise mais inscrite à aucune séance, alors qu'aucune séance à venir n'existe pour son instance.
  if (decision.statut === 'soumise' && !decision.liens.some((l) => l.type === 'inscrit_a') && prochaineSeance(decision, contexte.seances, contexte.aujourdhui) === null) {
    alertes.push('aucune_seance_prevue')
  }
  // Décision de planification acceptée dont le scénario n'est pas élu par elle (scénario archivé entre-temps, ou écriture interrompue).
  if (decision.typeDecision === 'planification' && decision.statut === 'acceptee' && contexte.scenarios !== undefined) {
    const lien = decision.liens.find((l) => l.type === 'elit')
    if (lien !== undefined) {
      const cible = contexte.scenarios.find((s) => s.id === lien.cible)
      if (cible?.statut !== 'elu' || cible.eluPar !== decision.id) alertes.push('election_sans_effet')
    }
  }
  // Décision de porte ou d'avis acceptée dont l'effet n'est pas porté par l'initiative (cible disparue, écriture interrompue).
  if (decision.statut === 'acceptee' && contexte.initiatives !== undefined) {
    if (decision.typeDecision === 'porte') {
      const lien = decision.liens.find((l) => l.type === 'franchit')
      if (lien?.type === 'franchit') {
        const cible = contexte.initiatives.find((i) => i.id === lien.cible)
        if (cible?.portes[lien.porte].decision !== decision.id) alertes.push('porte_sans_effet')
      }
    }
    if (decision.typeDecision === 'avis_architecture') {
      const lien = decision.liens.find((l) => l.type === 'avis_sur')
      if (lien !== undefined) {
        const cible = contexte.initiatives.find((i) => i.id === lien.cible)
        // Un avis plus récent peut avoir remplacé celui-ci : seule une initiative sans aucun avis le signale.
        if ((cible?.portes.b.avisArchi ?? null) === null) alertes.push('avis_sans_effet')
      }
    }
  }
  // Dérogation de dépendance acceptée dont la dépendance (ou, sans précision, toute dépendance de la source) n'existe plus.
  if (decision.statut === 'acceptee' && decision.typeDecision === 'derogation' && contexte.dependances !== undefined) {
    const lien = decision.liens.find((l) => l.type === 'deroge')
    if (lien?.type === 'deroge' && !contexte.dependances.some((d) => d.source === lien.cible && (lien.dependance === null || d.cible === lien.dependance))) alertes.push('derogation_sans_effet')
  }
  // Priorisation acceptée (la plus récente de son portefeuille) dont un lien n'est pas porté par l'initiative (cible disparue, écriture interrompue).
  if (decision.statut === 'acceptee' && decision.typeDecision === 'priorisation' && contexte.priorites !== undefined && contexte.dernieresPriorisations?.has(decision.id) === true) {
    const sansEffet = decision.liens.some((l) => {
      if (l.type !== 'priorise') return false
      const cible = contexte.priorites?.find((i) => i.id === l.cible)
      const attendu = effetPriorise(l)
      return cible?.priorite !== attendu.priorite || cible.rang !== attendu.rang
    })
    if (sansEffet) alertes.push('priorisation_sans_effet')
  }
  return alertes
}
