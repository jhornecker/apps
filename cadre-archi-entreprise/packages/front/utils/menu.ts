/** Rubriques du menu latéral (spec : Navigation générale). Les libellés sont `navigation.<cle>`. */
export type SourceBadge = 'initiativesEnInstruction' | 'gapsSansInitiative' | 'decisionsEnAttente' | 'ncOuvertes' | 'reglesActives'

export type Rubrique = {
  readonly cle: string
  readonly route: string
  readonly groupe: 'principal' | 'configuration'
  readonly badge?: SourceBadge
}

export const RUBRIQUES: readonly Rubrique[] = [
  { cle: 'flash', route: '/flash', groupe: 'principal' },
  { cle: 'revues', route: '/revues', groupe: 'principal' },
  { cle: 'initiatives', route: '/initiatives', groupe: 'principal', badge: 'initiativesEnInstruction' },
  { cle: 'matrice_gaps', route: '/matrice-gaps', groupe: 'principal', badge: 'gapsSansInitiative' },
  { cle: 'adr', route: '/adr', groupe: 'principal', badge: 'decisionsEnAttente' },
  { cle: 'nc', route: '/nc', groupe: 'principal', badge: 'ncOuvertes' },
  { cle: 'regles', route: '/regles', groupe: 'principal', badge: 'reglesActives' },
  { cle: 'enjeux', route: '/enjeux', groupe: 'principal' },
  { cle: 'capacites', route: '/capacites', groupe: 'principal' },
  { cle: 'applications', route: '/applications', groupe: 'principal' },
  { cle: 'import', route: '/import', groupe: 'configuration' },
  { cle: 'parametrage', route: '/parametrage', groupe: 'configuration' },
]

/** Rubrique d'un type d'objet (pour le fil d'Ariane d'une fiche). */
const RUBRIQUE_PAR_TYPE: Readonly<Record<string, string>> = {
  initiative: 'initiatives', adr: 'adr', regle: 'regles', enjeu: 'enjeux', capacite: 'capacites', gap: 'matrice_gaps', application: 'applications', nc: 'nc', revue: 'revues',
}
export const rubriqueDeType = (type: string): Rubrique | undefined => RUBRIQUES.find((r) => r.cle === RUBRIQUE_PAR_TYPE[type])

export const rubriqueDeRoute = (chemin: string): Rubrique | undefined =>
  RUBRIQUES.find((r) => chemin === r.route || chemin.startsWith(`${r.route}/`))

export type Badge = { readonly valeur: number; readonly alerte: boolean }
export type Badges = Partial<Record<SourceBadge, Badge>>

/** Élément du fil d'Ariane : sans `to`, c'est la page courante. */
export type ElementFil = { libelle: string; to?: string }
