import type { CouleurStatut } from '~/utils/statuts'

/** Carte des capacités (`GET /carte-capacites`) : forme de la réponse, identique à `CarteCapacites` de l'application. */
export type ModeCouleur = 'couverture' | 'time' | 'gaps'
export type Couverture = 'couverte' | 'partielle' | 'sans_application' | 'redondante'
export type CodeTime = 'tolerate' | 'invest' | 'migrate' | 'eliminate'

export type CelluleCarte = {
  id: string
  titre: string
  criticite: string | null
  nbApplications: number
  nbSousCapacites: number
  couverture: Couverture
  time: CodeTime | null
  gapsOuverts: number
}
export type CarteApi = {
  total: number
  domaines: { id: string; titre: string; capacites: CelluleCarte[] }[]
  alertes: {
    sansApplication: { id: string; titre: string; gapsSansInitiative: string[] }[]
    redondances: { id: string; titre: string; nbApplications: number }[]
    criticiteARisque: { id: string; titre: string; applications: { id: string; titre: string; time: CodeTime | null }[] }[]
  }
}

export const MODES: readonly ModeCouleur[] = ['couverture', 'time', 'gaps']

const COULEUR_COUVERTURE: Readonly<Record<Couverture, CouleurStatut>> = {
  couverte: 'conforme', partielle: 'attente', sans_application: 'ecart', redondante: 'derogation',
}
const COULEUR_TIME: Readonly<Record<CodeTime, CouleurStatut>> = { invest: 'conforme', tolerate: 'derogation', migrate: 'attente', eliminate: 'ecart' }

/** Gaps ouverts : aucun, un, deux ou plus. */
export const niveauGaps = (n: number): 'aucun' | 'un' | 'plusieurs' => (n <= 0 ? 'aucun' : n === 1 ? 'un' : 'plusieurs')
const COULEUR_GAPS = { aucun: 'conforme', un: 'attente', plusieurs: 'ecart' } as const satisfies Record<string, CouleurStatut>

/** Couleur (parmi les cinq couleurs de statut, identiques dans tous les thèmes) d'une cellule selon le mode choisi. */
export const couleurCellule = (mode: ModeCouleur, c: Pick<CelluleCarte, 'couverture' | 'time' | 'gapsOuverts'>): CouleurStatut => {
  if (mode === 'couverture') return COULEUR_COUVERTURE[c.couverture]
  if (mode === 'time') return c.time === null ? 'brouillon' : COULEUR_TIME[c.time]
  return COULEUR_GAPS[niveauGaps(c.gapsOuverts)]
}

/** Entrées de légende de chaque mode : clé de libellé (`capacites.legende.<mode>.<cle>`) et couleur. */
export const LEGENDES: Readonly<Record<ModeCouleur, readonly { cle: string; couleur: CouleurStatut }[]>> = {
  couverture: [
    { cle: 'couverte', couleur: 'conforme' }, { cle: 'partielle', couleur: 'attente' },
    { cle: 'sans_application', couleur: 'ecart' }, { cle: 'redondante', couleur: 'derogation' },
  ],
  time: [
    { cle: 'invest', couleur: 'conforme' }, { cle: 'tolerate', couleur: 'derogation' }, { cle: 'migrate', couleur: 'attente' },
    { cle: 'eliminate', couleur: 'ecart' }, { cle: 'aucun', couleur: 'brouillon' },
  ],
  gaps: [{ cle: 'aucun', couleur: 'conforme' }, { cle: 'un', couleur: 'attente' }, { cle: 'plusieurs', couleur: 'ecart' }],
}
