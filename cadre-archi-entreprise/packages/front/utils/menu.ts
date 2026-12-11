import { mepDisponible } from './mep'

/** Rubriques du menu latéral (spec : Navigation générale). Les libellés sont `navigation.<cle>`. */
export type SourceBadge = 'initiativesEnInstruction' | 'gapsSansInitiative' | 'decisionsEnAttente' | 'ncOuvertes' | 'reglesActives' | 'technologiesActives'

export type Rubrique = {
  readonly cle: string
  readonly route: string
  readonly groupe: 'principal' | 'extension' | 'extension_budget' | 'configuration'
  /** Rubrique d'une extension : absente du menu (et de tout écran) tant qu'elle est inactive. */
  readonly extension?: 'architecture' | 'budget'
  /** Rubrique réservée à certains rôles (le contrôle reste dans le use case) : absente du menu des autres, et tant que les rôles ne sont pas connus. */
  readonly roles?: readonly ('architecte' | 'decideur' | 'porteur' | 'lecteur')[]
  readonly badge?: SourceBadge
  /** Écran atteint depuis une autre rubrique (une étape de l'exercice budgétaire) : jamais une entrée du menu. */
  readonly horsMenu?: true
  /** Écran présent en maquette seulement (serveur simulé) : absent du menu en production. */
  readonly maquette?: true
}

export const RUBRIQUES: readonly Rubrique[] = [
  { cle: 'flash', route: '/flash', groupe: 'principal' },
  { cle: 'roadmap', route: '/roadmap', groupe: 'principal' },
  { cle: 'initiatives', route: '/initiatives', groupe: 'principal', badge: 'initiativesEnInstruction' },
  { cle: 'adherences', route: '/adherences', groupe: 'principal' },
  { cle: 'decisions', route: '/decisions', groupe: 'principal', badge: 'decisionsEnAttente' },
  { cle: 'instances', route: '/instances', groupe: 'principal' },
  // Comité de mise en production : simulé en maquette (`mepDisponible`), absent de la production tant que son serveur n'existe pas.
  { cle: 'comite_mep', route: '/comite-mep', groupe: 'principal', maquette: true },
  { cle: 'applications', route: '/applications', groupe: 'principal' },
  { cle: 'technologies', route: '/technologies', groupe: 'principal', badge: 'technologiesActives' },
  // Extension Architecture, en bas du menu.
  { cle: 'matrice_gaps', route: '/matrice-gaps', groupe: 'extension', extension: 'architecture', badge: 'gapsSansInitiative' },
  { cle: 'nc', route: '/nc', groupe: 'extension', extension: 'architecture', badge: 'ncOuvertes' },
  { cle: 'regles', route: '/regles', groupe: 'extension', extension: 'architecture', badge: 'reglesActives' },
  { cle: 'enjeux', route: '/enjeux', groupe: 'extension', extension: 'architecture' },
  { cle: 'capacites', route: '/capacites', groupe: 'extension', extension: 'architecture' },
  // Extension Budget (UX-E04), sous son propre titre : rien n'apparaît tant qu'elle est inactive.
  { cle: 'budget', route: '/budget', groupe: 'extension_budget', extension: 'budget' },
  // Campagne budgétaire (UX-E04-F08) : cadre commun des vues (barre de vue, bandeau) ; la grille d'arbitrage en est la première vue.
  { cle: 'arbitrage', route: '/arbitrage', groupe: 'extension_budget', extension: 'budget', horsMenu: true },
  { cle: 'portefeuilles', route: '/portefeuilles', groupe: 'configuration' },
  { cle: 'import', route: '/import', groupe: 'configuration' },
  { cle: 'parametrage', route: '/parametrage', groupe: 'configuration' },
  // Santé de l'outil (L5-E02) : réservée à l'administrateur, c'est-à-dire l'architecte.
  { cle: 'sante', route: '/sante', groupe: 'configuration', roles: ['architecte'] },
]

/** Rubrique d'un type d'objet (pour le fil d'Ariane d'une fiche). */
const RUBRIQUE_PAR_TYPE: Readonly<Record<string, string>> = {
  initiative: 'initiatives', decision: 'decisions', regle: 'regles', enjeu: 'enjeux', capacite: 'capacites', gap: 'matrice_gaps', application: 'applications', technologie: 'technologies', evaluation: 'applications', nc: 'nc', instance: 'instances',
}
export const rubriqueDeType = (type: string): Rubrique | undefined => RUBRIQUES.find((r) => r.cle === RUBRIQUE_PAR_TYPE[type])

/** Rubriques visibles avec ces extensions : celles d'une extension inactive disparaissent. */
export const rubriquesVisibles = (extensions: readonly string[], roles: readonly string[] = []): readonly Rubrique[] =>
  RUBRIQUES.filter((r) => r.horsMenu !== true && (r.maquette !== true || mepDisponible()) && (r.extension === undefined || extensions.includes(r.extension)) && (r.roles === undefined || r.roles.some((x) => roles.includes(x))))

export const rubriqueDeRoute = (chemin: string): Rubrique | undefined =>
  RUBRIQUES.find((r) => chemin === r.route || chemin.startsWith(`${r.route}/`))

export type Badge = { readonly valeur: number; readonly alerte: boolean }
export type Badges = Partial<Record<SourceBadge, Badge>>

/** Élément du fil d'Ariane : sans `to`, c'est la page courante. */
export type ElementFil = { libelle: string; to?: string }
