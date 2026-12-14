
/** Rubriques du menu latéral (spec : Navigation générale). Les libellés sont `navigation.<cle>`. */
export type SourceBadge = 'initiativesEnInstruction' | 'gapsSansInitiative' | 'decisionsEnAttente' | 'ncOuvertes' | 'reglesActives' | 'technologiesActives'

export type Rubrique = {
  readonly cle: string
  readonly route: string
  /** Regroupements du menu : Flash (seul, sans titre), Pilotage, Décisions & enjeux, Architecture, Administration. */
  readonly groupe: 'flash' | 'pilotage' | 'decisions_enjeux' | 'architecture' | 'administration'
  /** Rubrique d'une extension : absente du menu (et de tout écran) tant qu'elle est inactive. */
  readonly extension?: 'architecture' | 'budget'
  /** Rubrique réservée à certains rôles (le contrôle reste dans le use case) : absente du menu des autres, et tant que les rôles ne sont pas connus. */
  readonly roles?: readonly ('architecte' | 'decideur' | 'porteur' | 'lecteur')[]
  /** Rubrique ouverte à toute personne connectée, même sans rôle (idéation) : la seule que voit une personne sans rôle. */
  readonly ouverteATous?: true
  readonly badge?: SourceBadge
  /** Écran atteint depuis une autre rubrique (une étape de l'exercice budgétaire) : jamais une entrée du menu. */
  readonly horsMenu?: true
}

export const RUBRIQUES: readonly Rubrique[] = [
  // Flash seul en tête, sans titre de groupe.
  { cle: 'flash', route: '/flash', groupe: 'flash' },
  // Pilotage : ce qui se suit au quotidien. L'exercice budgétaire (extension Budget) est un fil de 4 étapes ; l'arbitrage en est une étape.
  { cle: 'initiatives', route: '/initiatives', groupe: 'pilotage', badge: 'initiativesEnInstruction' },
  { cle: 'roadmap', route: '/roadmap', groupe: 'pilotage' },
  { cle: 'budget', route: '/budget', groupe: 'pilotage', extension: 'budget' },
  // Campagne budgétaire (UX-E04-F08) : étape de l'exercice, jamais une entrée du menu.
  { cle: 'arbitrage', route: '/arbitrage', groupe: 'pilotage', extension: 'budget', horsMenu: true },
  { cle: 'applications', route: '/applications', groupe: 'pilotage' },
  // Décisions & enjeux : ce qui se tranche et ce que le SI doit servir.
  { cle: 'decisions', route: '/decisions', groupe: 'decisions_enjeux', badge: 'decisionsEnAttente' },
  { cle: 'instances', route: '/instances', groupe: 'decisions_enjeux' },
  { cle: 'enjeux', route: '/enjeux', groupe: 'decisions_enjeux', extension: 'architecture' },
  { cle: 'matrice_gaps', route: '/matrice-gaps', groupe: 'decisions_enjeux', extension: 'architecture', badge: 'gapsSansInitiative' },
  { cle: 'adherences', route: '/adherences', groupe: 'decisions_enjeux' },
  // Idées (UX-E17) : déposer, soutenir, commenter ; ouverte à toute personne connectée, la seule que voit une personne sans rôle.
  { cle: 'idees', route: '/idees', groupe: 'decisions_enjeux', ouverteATous: true },
  // Architecture : le patrimoine et ses règles ; Capacités, Non-conformités, Règles, Technologies à la fin.
  { cle: 'capacites', route: '/capacites', groupe: 'architecture', extension: 'architecture' },
  // Données maîtres (UX-E23) : absente de la liste du porteur du 14 déc., conservée ici (à confirmer).
  { cle: 'donnees_maitres', route: '/donnees-maitres', groupe: 'architecture', extension: 'architecture' },
  { cle: 'nc', route: '/nc', groupe: 'architecture', extension: 'architecture', badge: 'ncOuvertes' },
  { cle: 'regles', route: '/regles', groupe: 'architecture', extension: 'architecture', badge: 'reglesActives' },
  { cle: 'technologies', route: '/technologies', groupe: 'architecture', badge: 'technologiesActives' },
  // Administration (toujours présente).
  { cle: 'portefeuilles', route: '/portefeuilles', groupe: 'administration' },
  { cle: 'import', route: '/import', groupe: 'administration' },
  { cle: 'parametrage', route: '/parametrage', groupe: 'administration' },
  // Santé de l'outil (L5-E02) : réservée à l'administrateur, c'est-à-dire l'architecte.
  { cle: 'sante', route: '/sante', groupe: 'administration', roles: ['architecte'] },
  // Lots d'écriture du MCP (UX-E14) : chacun valide les lots préparés pour lui ; le contrôle reste dans les use cases.
  { cle: 'lots_ecriture', route: '/lots-ecriture', groupe: 'administration', roles: ['architecte', 'porteur'] },
]

/** Rubrique d'un type d'objet (pour le fil d'Ariane d'une fiche). */
const RUBRIQUE_PAR_TYPE: Readonly<Record<string, string>> = {
  initiative: 'initiatives', decision: 'decisions', regle: 'regles', enjeu: 'enjeux', capacite: 'capacites', gap: 'matrice_gaps', application: 'applications', technologie: 'technologies', nc: 'nc', instance: 'instances',
}
export const rubriqueDeType = (type: string): Rubrique | undefined => RUBRIQUES.find((r) => r.cle === RUBRIQUE_PAR_TYPE[type])

/** Rubriques visibles avec ces extensions : celles d'une extension inactive disparaissent. */
export const rubriquesVisibles = (extensions: readonly string[], roles: readonly string[] = [], sansRole = false): readonly Rubrique[] =>
  RUBRIQUES.filter((r) => r.horsMenu !== true && (!sansRole || r.ouverteATous === true) && (r.extension === undefined || extensions.includes(r.extension)) && (r.roles === undefined || r.roles.some((x) => roles.includes(x))))

export const rubriqueDeRoute = (chemin: string): Rubrique | undefined =>
  RUBRIQUES.find((r) => chemin === r.route || chemin.startsWith(`${r.route}/`))

export type Badge = { readonly valeur: number; readonly alerte: boolean }
export type Badges = Partial<Record<SourceBadge, Badge>>

/** Élément du fil d'Ariane : sans `to`, c'est la page courante. */
export type ElementFil = { libelle: string; to?: string }
