
/** Rubriques du menu latéral (spec : Navigation générale). Les libellés sont `navigation.<cle>`. */
export type SourceBadge = 'initiativesEnInstruction' | 'gapsSansInitiative' | 'decisionsEnAttente' | 'ncOuvertes' | 'reglesActives' | 'technologiesActives'

export type Rubrique = {
  readonly cle: string
  readonly route: string
  /** Regroupements du menu : Gouvernance (dont le sous-bloc Arbitrages), Architecture, Administratif. */
  readonly groupe: 'gouvernance' | 'arbitrages' | 'architecture' | 'administratif'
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
  // Gouvernance : ce qui se pilote au quotidien.
  { cle: 'flash', route: '/flash', groupe: 'gouvernance' },
  { cle: 'initiatives', route: '/initiatives', groupe: 'gouvernance', badge: 'initiativesEnInstruction' },
  { cle: 'roadmap', route: '/roadmap', groupe: 'gouvernance' },
  { cle: 'decisions', route: '/decisions', groupe: 'gouvernance', badge: 'decisionsEnAttente' },
  { cle: 'enjeux', route: '/enjeux', groupe: 'gouvernance', extension: 'architecture' },
  // Arbitrages, sous-bloc de la Gouvernance. D'autres arbitrages se rangent ici.
  // Extension Budget : rien n'apparaît tant qu'elle est inactive.
  { cle: 'budget', route: '/budget', groupe: 'arbitrages', extension: 'budget' },
  // Campagne budgétaire (UX-E04-F08) : cadre commun des vues ; étape de l'exercice, jamais une entrée du menu.
  { cle: 'arbitrage', route: '/arbitrage', groupe: 'arbitrages', extension: 'budget', horsMenu: true },
  // Architecture : le patrimoine et ses règles.
  { cle: 'applications', route: '/applications', groupe: 'architecture' },
  { cle: 'technologies', route: '/technologies', groupe: 'architecture', badge: 'technologiesActives' },
  { cle: 'instances', route: '/instances', groupe: 'architecture' },
  { cle: 'adherences', route: '/adherences', groupe: 'architecture' },
  { cle: 'capacites', route: '/capacites', groupe: 'architecture', extension: 'architecture' },
  // Données maîtres (UX-E23) : 8 à 10 agrégats, leurs systèmes maîtres et leur circulation ; simulées dans la maquette.
  { cle: 'donnees_maitres', route: '/donnees-maitres', groupe: 'architecture', extension: 'architecture' },
  { cle: 'matrice_gaps', route: '/matrice-gaps', groupe: 'architecture', extension: 'architecture', badge: 'gapsSansInitiative' },
  { cle: 'regles', route: '/regles', groupe: 'architecture', extension: 'architecture', badge: 'reglesActives' },
  { cle: 'nc', route: '/nc', groupe: 'architecture', extension: 'architecture', badge: 'ncOuvertes' },
  // Administratif. Les entrées « Lots d'écriture » (branche MCP, rôles architecte et porteur) se rangent ici, après Paramétrage.
  { cle: 'portefeuilles', route: '/portefeuilles', groupe: 'administratif' },
  { cle: 'import', route: '/import', groupe: 'administratif' },
  // Idées (UX-E17) : déposer, soutenir, commenter ; ouverte à toute personne connectée, juste avant le Paramétrage.
  { cle: 'idees', route: '/idees', groupe: 'administratif', ouverteATous: true },
  { cle: 'parametrage', route: '/parametrage', groupe: 'administratif' },
  // Santé de l'outil (L5-E02) : réservée à l'administrateur, c'est-à-dire l'architecte.
  { cle: 'sante', route: '/sante', groupe: 'administratif', roles: ['architecte'] },
  // Lots d'écriture du MCP (UX-E14) : chacun valide les lots préparés pour lui ; le contrôle reste dans les use cases.
  { cle: 'lots_ecriture', route: '/lots-ecriture', groupe: 'administratif', roles: ['architecte', 'porteur'] },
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
