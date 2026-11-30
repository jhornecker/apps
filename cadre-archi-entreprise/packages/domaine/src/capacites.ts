import type { ErreurMetier } from './erreur.ts'
import type { ClassementTime, StatutApplication } from './objets/application.ts'
import type { Capacite } from './objets/capacite.ts'

type NiveauCap = Capacite['niveau']

/** Niveau attendu du parent de chaque niveau (`null` : pas de parent). */
const NIVEAU_PARENT: Readonly<Record<NiveauCap, NiveauCap | null>> = { zone: null, quartier: 'zone', ilot: 'quartier', capacite_metier: 'ilot' }

const validation = (detail: string): ErreurMetier => ({ code: 'validation', chemin: 'parent', detail })

/**
 * Arborescence POS des capacités : une zone n'a pas de parent, un quartier a une zone pour parent, un îlot un quartier,
 * une capacité métier un îlot ; le parent est actif. `null` si la combinaison est valide.
 */
export const erreurParent = (niveau: NiveauCap, parent: Pick<Capacite, 'id' | 'niveau' | 'statut'> | null): ErreurMetier | null => {
  const attendu = NIVEAU_PARENT[niveau]
  if (attendu === null) return parent === null ? null : validation('parent_interdit')
  if (parent === null) return validation('parent_requis')
  if (parent.niveau !== attendu) return validation('parent_niveau')
  if (parent.statut !== 'active') return { code: 'etat_incompatible', id: parent.id, statut: parent.statut }
  return null
}

/** Niveau attendu du parent d'un niveau (`null` pour une zone). Source unique de l'arborescence POS. */
export const niveauParentAttendu = (niveau: NiveauCap): NiveauCap | null => NIVEAU_PARENT[niveau]

/**
 * Une orpheline est une capacité qui n'est pas une zone et n'a pas (ou plus) de parent : état dérivé, jamais stocké.
 * Une zone n'est jamais orpheline. Voir `docs/adr/ADR-PROJET-capacites-orphelines.md`.
 */
export const estOrpheline = (c: Pick<Capacite, 'niveau' | 'parent'>): boolean => c.niveau !== 'zone' && c.parent === null

/**
 * Rattachement d'une orpheline à un parent : la capacité doit être orpheline, le parent actif et du niveau immédiatement
 * supérieur, et ne pas descendre de la capacité (cycle). `descendants` : les ID de tous les descendants de la capacité.
 * Codes : `deja_rattachee`, `parent_niveau`, `parent_cycle` (chemin `parent`) ; `etat_incompatible` pour un parent inactif.
 */
export const erreurRattachement = (
  capacite: Pick<Capacite, 'id' | 'niveau' | 'parent'>,
  parent: Pick<Capacite, 'id' | 'niveau' | 'statut'>,
  descendants: ReadonlySet<string>,
): ErreurMetier | null => {
  if (!estOrpheline(capacite)) return validation('deja_rattachee')
  if (parent.id === capacite.id || descendants.has(parent.id)) return validation('parent_cycle')
  return erreurParent(capacite.niveau, parent)
}

/** Couverture applicative d'une capacité (vue carte, spec Écrans › 9). */
export const COUVERTURES_CAPACITE = ['couverte', 'partielle', 'sans_application', 'redondante'] as const
export type CouvertureCapacite = (typeof COUVERTURES_CAPACITE)[number]

/** Une application qui sert une capacité : de quoi calculer couverture, classement et risque. */
export type ApplicationServante = {
  readonly statut: StatutApplication
  readonly time: ClassementTime | null
  /** `null` : couverture non renseignée (fichier antérieur), comptée comme partielle. */
  readonly couverture: 'totale' | 'partielle' | null
}

/** Une application décommissionnée ne sert plus rien. */
export const servantes = <T extends Pick<ApplicationServante, 'statut'>>(applications: readonly T[]): readonly T[] =>
  applications.filter((a) => a.statut !== 'decommissionnee')

/**
 * Aucune servante : `sans_application` ; aucune couverture totale : `partielle` ; deux servantes ou plus : `redondante` ;
 * sinon `couverte`. La couverture partielle l'emporte sur la redondance : on n'affirme pas ce qu'on ne sait pas.
 */
export const couvertureCapacite = (actives: readonly ApplicationServante[]): CouvertureCapacite => {
  if (actives.length === 0) return 'sans_application'
  if (!actives.some((a) => a.couverture === 'totale')) return 'partielle'
  return actives.length >= 2 ? 'redondante' : 'couverte'
}

/** Du plus sévère au moins sévère. */
const SEVERITE_TIME: readonly ClassementTime[] = ['eliminate', 'migrate', 'tolerate', 'invest']

/** Classement TIME le plus sévère des servantes ; `null` si aucune n'est classée. */
export const classementLePlusSevere = (actives: readonly Pick<ApplicationServante, 'time'>[]): ClassementTime | null =>
  SEVERITE_TIME.find((c) => actives.some((a) => a.time === c)) ?? null

/** Criticité haute, au moins une servante, et toutes classées `eliminate`. */
export const critiqueARisque = (criticite: Capacite['criticite'], actives: readonly Pick<ApplicationServante, 'time'>[]): boolean =>
  criticite === 'haute' && actives.length > 0 && actives.every((a) => a.time === 'eliminate')
