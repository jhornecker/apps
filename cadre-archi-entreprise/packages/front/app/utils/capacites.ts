import type { CouleurStatut } from '~/utils/statuts'

/** Carte des capacités (`GET /carte-capacites`) : forme de la réponse, identique à `CarteCapacites` de l'application. */
export type ModeCouleur = 'couverture' | 'time' | 'gaps'
export type Couverture = 'couverte' | 'partielle' | 'sans_application' | 'redondante'
export type CodeTime = 'tolerate' | 'invest' | 'migrate' | 'eliminate'

export type NiveauCapacite = 'zone' | 'quartier' | 'ilot' | 'capacite_metier'
/** Les niveaux de la carte POS, du plus haut au plus bas. */
export const NIVEAUX: readonly NiveauCapacite[] = ['zone', 'quartier', 'ilot', 'capacite_metier']
/** Niveau attendu du parent de chaque niveau (`null` : pas de parent) ; le serveur applique la règle, le front la sert au formulaire. */
export const NIVEAU_PARENT: Readonly<Record<NiveauCapacite, NiveauCapacite | null>> = { zone: null, quartier: 'zone', ilot: 'quartier', capacite_metier: 'ilot' }

/** Ce que la carte dit d'une capacité à tout niveau : couverture, classement TIME et gaps, agrégés sur ce qu'elle contient. */
export type CelluleCarte = {
  id: string
  titre: string
  criticite: string | null
  nbApplications: number
  couverture: Couverture
  time: CodeTime | null
  gapsOuverts: number
}
export type IlotCarte = CelluleCarte & { capacitesMetier: CelluleCarte[] }
export type QuartierCarte = CelluleCarte & { ilots: IlotCarte[] }
export type ZoneCarte = CelluleCarte & { quartiers: QuartierCarte[] }
export type NiveauAlerte = 'ilot' | 'capacite_metier'
/** Orpheline (capacité hors zone sans parent) et son sous-arbre actif ; couverture agrégée comme ailleurs. */
export type NoeudOrphelinApi = CelluleCarte & { niveau: NiveauCapacite; statut: string; enfants: NoeudOrphelinApi[] }
export type CarteApi = {
  totaux: { zones: number; quartiers: number; ilots: number; capacitesMetier: number }
  zones: ZoneCarte[]
  /** Triées par niveau puis titre. */
  orphelines: NoeudOrphelinApi[]
  alertes: {
    orphelines: { id: string; titre: string; niveau: NiveauCapacite }[]
    sansApplication: { id: string; titre: string; niveau: NiveauAlerte; gapsSansInitiative: string[] }[]
    redondances: { id: string; titre: string; niveau: NiveauAlerte; nbApplications: number }[]
    criticiteARisque: { id: string; titre: string; niveau: NiveauAlerte; applications: { id: string; titre: string; time: CodeTime | null }[] }[]
  }
}

/** Au-delà de ce nombre, les capacités métier d'un îlot sont repliées sous un bouton. */
export const SEUIL_REPLI = 3

/** Place d'une capacité dans l'arborescence (`hierarchie` de la fiche) : ancêtres de la zone au parent, enfants directs. */
export type ResumeCapacite = { id: string; titre: string; niveau: NiveauCapacite; statut: string }
export type HierarchieApi = { ancetres: ResumeCapacite[]; enfants: ResumeCapacite[]; /** Capacité hors zone sans parent, fournie par le serveur. */ orpheline: boolean }

export const MODES: readonly ModeCouleur[] = ['couverture', 'time', 'gaps']

const COULEUR_COUVERTURE: Readonly<Record<Couverture, CouleurStatut>> = {
  couverte: 'brouillon', partielle: 'attente', sans_application: 'ecart', redondante: 'nuance',
}
const COULEUR_TIME: Readonly<Record<CodeTime, CouleurStatut>> = { invest: 'conforme', tolerate: 'nuance', migrate: 'attente', eliminate: 'ecart' }

/** Gaps ouverts : aucun, un, deux ou plus. */
export const niveauGaps = (n: number): 'aucun' | 'un' | 'plusieurs' => {
  if (n <= 0) return 'aucun'
  if (n === 1) return 'un'
  return 'plusieurs'
}
const COULEUR_GAPS = { aucun: 'conforme', un: 'attente', plusieurs: 'ecart' } as const satisfies Record<string, CouleurStatut>

/** Couleur (parmi les cinq couleurs de statut, identiques dans tous les thèmes) d'une cellule selon le mode choisi. */
export const couleurCellule = (mode: ModeCouleur, c: Pick<CelluleCarte, 'couverture' | 'time' | 'gapsOuverts'>): CouleurStatut => {
  if (mode === 'couverture') return COULEUR_COUVERTURE[c.couverture]
  if (mode === 'time') return c.time === null ? 'brouillon' : COULEUR_TIME[c.time]
  return COULEUR_GAPS[niveauGaps(c.gapsOuverts)]
}

/**
 * Une cellule à traiter ressort plus que les autres (scan du 17 déc.) : en couverture, une capacité sans application ou redondante ;
 * en gaps, plusieurs gaps ouverts ; en TIME, « éliminer ». Ce qui ne demande rien (« couverte ») reste gris.
 */
export const celluleATraiter = (mode: ModeCouleur, c: Pick<CelluleCarte, 'couverture' | 'time' | 'gapsOuverts'>): boolean => {
  if (mode === 'couverture') return c.couverture === 'sans_application' || c.couverture === 'redondante'
  if (mode === 'time') return c.time === 'eliminate'
  return niveauGaps(c.gapsOuverts) === 'plusieurs'
}

/** Entrées de légende de chaque mode : clé de libellé (`capacites.legende.<mode>.<cle>`) et couleur. */
export const LEGENDES: Readonly<Record<ModeCouleur, readonly { cle: string; couleur: CouleurStatut }[]>> = {
  couverture: [
    { cle: 'couverte', couleur: 'brouillon' }, { cle: 'partielle', couleur: 'attente' },
    { cle: 'sans_application', couleur: 'ecart' }, { cle: 'redondante', couleur: 'nuance' },
  ],
  time: [
    { cle: 'invest', couleur: 'conforme' }, { cle: 'tolerate', couleur: 'nuance' }, { cle: 'migrate', couleur: 'attente' },
    { cle: 'eliminate', couleur: 'ecart' }, { cle: 'aucun', couleur: 'brouillon' },
  ],
  gaps: [{ cle: 'aucun', couleur: 'conforme' }, { cle: 'un', couleur: 'attente' }, { cle: 'plusieurs', couleur: 'ecart' }],
}

/** Seul l'architecte supprime ou rattache une capacité (le serveur contrôle le rôle : le front ne fait que masquer). */
export const peutGererCapacites = (roles: readonly string[]): boolean => roles.includes('architecte')

/** Niveau du parent attendu pour rattacher une orpheline de ce niveau ; `null` pour une zone (jamais orpheline). */
export const niveauParentAttendu = (niveau: NiveauCapacite): NiveauCapacite | null => NIVEAU_PARENT[niveau]

/** Ce qu'une suppression fait de ses enfants directs, pour le dialogue de confirmation. */
export type CibleSuppression = { id: string; titre: string; niveau: NiveauCapacite; /** Enfants directs ; absent : le dialogue le lit sur la fiche. */ nbEnfants?: number | undefined }
