import type { CouleurStatut } from '~/utils/statuts'

/**
 * Capacité (L5-E01) : formes de l'API et aides de présentation. **Aucun calcul** : le serveur rend le besoin, la capacité, le verdict,
 * les propositions, le recrutement, le coût, le lissage et les besoins transverses ; ici, des libellés, des couleurs et de l'ordre.
 */
export const TAILLES = ['XS', 'S', 'M', 'L', 'XL'] as const
export const CONFIANCES = ['faible', 'moyenne', 'haute'] as const
export type EtatVerdictApi = 'nominal' | 'etendu' | 'ne_rentre_pas'

export type ParametresCafApi = {
  devNominal: number; devMax: number; engagementMinMois: number; seuilOccupationNouvelleSquad: number; joursProductifsTrimestre: number
  focalisation: number; toleranceRetardTrimestres: number; taillesJh: Readonly<Record<(typeof TAILLES)[number], number>>
}
export type GabaritApi = {
  code: string; libelle: string | null; nominal: Readonly<Record<string, number>>; coutAnnuel: number; coutExtensionPersonneAn: number
  effectifNominal: number; effectifEtendu: number; cafNominalJh: number; cafEtendueJh: number; parametresEffectifs: ParametresCafApi
}
export type EquipeTransverseApi = {
  code: string; libelle: string | null; capaciteJTrimestre: number; mode: 'pourcentage' | 'forfait'
  valeurs: Readonly<Record<string, number>>; avantProjet: Readonly<Record<string, number>>; construction: Readonly<Record<string, number>>
}
export type ParametresCapaciteApi = {
  parametres: ParametresCafApi
  portefeuilles: readonly { code: string; libelle: string; enveloppeSquads: number | null; accompagnementPct: number | null; gabarits: readonly GabaritApi[] }[]
  equipesTransverses: readonly EquipeTransverseApi[]
  erreur: string | null
}

export type CibleApi = { initiative: string; titre: string; lots: readonly string[] }
export type PropositionApi = { type: 'allonger' | 'ajouter_squad' | 'decaler'; trimestres: readonly string[]; cibles: readonly CibleApi[]; squads?: { nombre: number; debut: string } }
export type TrimestreCapaciteApi = {
  trimestre: string; besoin: number; etat: EtatVerdictApi; renfort: number; excedent: number; inoccupee: number; squads: number
  capaciteNominale: number; capaciteEtendue: number; occupation: number | null; jh: number
}
export type SquadVueApi = { code: string; debut: string; fin: string; finEffective: string; etat: 'engagee' | 'proposee'; empruntee: boolean; pretePar: string | null; decision: string | null; liberable: string | null }
export type VueCapaciteApi = {
  parametres: ParametresCafApi; gabarit: string | null; enveloppe: number | null; scenarioElu: boolean
  trimestres: readonly TrimestreCapaciteApi[]; verdict: EtatVerdictApi
  nouvellesSquads: readonly { debut: string; debutMois: string; finMois: string; nombre: number; occupation: number }[]
  propositions: readonly PropositionApi[]; squads: readonly SquadVueApi[]
  confiance: { moyenne: number | null; niveau: string | null; lotsPris: number; sansConfiance: number }
  nonChiffres: readonly { cle: string; initiative: string }[]; aPlacer: readonly { cle: string; initiative: string }[]
  recrutement: { squads: readonly { annee: number; debut: string; nombre: number }[]; renforts: readonly { trimestre: string; profil: string; personnes: number }[]; totalSquads: number; picRenforts: number }
  cout: { parTrimestre: readonly { trimestre: string; existantes: number; extensions: number; nouvelles: number; total: number }[]; total: { existantes: number; extensions: number; nouvelles: number; total: number }; engagementNouvelles: number }
  alertes: readonly { code: string; objet: string | null; nombre?: number }[]
}
export type SaisieLotApi = { id: string; titre: string; statut: string; taille: string | null; chargeJh: number | null; devParTrimestre?: number | null; confiance: string | null }
export type SaisieInitiativeApi = {
  id: string; titre: string; statut: string; priorite: string; taille: string | null; chargeJh: number | null; devParTrimestre?: number | null; confiance: string | null
  accompagnementPct: number | null; modifiable: boolean; lots: readonly SaisieLotApi[]
}
export type LotCapaciteApi = {
  cle: string; initiative: string; titreInitiative: string; titreLot: string | null; statut: string; priorite: string; chargeJh: number | null; confiance: string | null
  placement: { debut: string; duree: number } | null
}
export type CapaciteScenarioApi = {
  scenario: { id: string; titre: string; statut: string; portefeuille: string }
  portefeuille: { code: string; libelle: string | null }
  annee: number; annees: readonly number[]; vue: VueCapaciteApi; lots: readonly LotCapaciteApi[]; saisies: readonly SaisieInitiativeApi[]; hypothetique: boolean
  /** Coût d'un développeur par trimestre, calculé par le serveur ; absent ou nul quand l'extension Budget est inactive. */
  coutDevTrimestre?: number | null
}

/** Couleur de la pastille de verdict : vert (nominal), orange (étendu), rouge (ne rentre pas). Mêmes couleurs dans tous les thèmes. */
export const couleurVerdict = (etat: EtatVerdictApi): CouleurStatut => {
  if (etat === 'nominal') return 'conforme'
  if (etat === 'etendu') return 'attente'
  return 'ecart'
}

/** Trimestres proposés à la saisie des hypothèses : ceux des années données (aide de saisie, aucune règle métier). */
export const trimestresDesAnnees = (annees: readonly number[]): readonly string[] => annees.flatMap((a) => [1, 2, 3, 4].map((q) => `${String(a)}-T${String(q)}`))

/** Hypothèses du bac à sable envoyées à `lireCapacite` : transitoires, jamais écrites. */
export type HypothesesApi = {
  placements?: readonly { lot: string; debut: string; duree: number }[]
  exclus?: readonly string[]
  squads?: readonly { code: string; debut: string; fin: string; gabarit: null; pretePar: null; decision: null }[]
}
export const hypothesesVides = (h: HypothesesApi): boolean => (h.placements?.length ?? 0) === 0 && (h.exclus?.length ?? 0) === 0 && (h.squads?.length ?? 0) === 0

/** Résumé de l'écran de lissage tel que l'API le rend. */
export type LotLisseApi = {
  cle: string; initiative: string; debut: string; duree: number; debutIdeal: string; retard: number; horsTolerance: boolean; fixe: boolean; nonChiffre: boolean
  extension: boolean; depasseCapacite: boolean; titreInitiative: string; titreLot: string | null; priorite: string; placementSource: { debut: string; duree: number } | null
}
export type VueLissageApi = {
  scenario: { id: string; titre: string; portefeuille: string }
  squads: number; tolerance: number; lots: readonly LotLisseApi[]
  stats: { squads: number; besoinPic: number; besoinPicSimultane: number; squadsAuPic: number; squadsAuPicSimultane: number; retardMax: number; retardMoyen: number; horsTolerance: number; occupationMoyenne: number; occupationMinimale: number; nonChiffres: number }
  stable: { squads: number | null; essais: readonly { squads: number; retardMax: number; horsTolerance: number }[]; squadsAuPicSimultane: number; retardMax: number | null }
}
export type LigneComparaisonApi = {
  scenario: string; titre: string; statut: string; portefeuille: string; verdict: EtatVerdictApi; trimestresNeRentrentPas: number; trimestresEtendus: number; picBesoin: number
  squadsProposees: number; recrutement: VueCapaciteApi['recrutement']; coutTotal: number; confiance: VueCapaciteApi['confiance']; propositions: readonly string[]
}

export type NiveauOccupationApi = 'vert' | 'orange' | 'rouge'
export type VueTransverseApi = {
  scenario: { id: string; titre: string; portefeuille: string }
  annee: number
  trimestres: readonly string[]
  equipes: readonly {
    code: string; libelle: string | null; capaciteJTrimestre: number; mode: 'pourcentage' | 'forfait'
    trimestres: readonly { trimestre: string; besoin: number; capacite: number; occupation: number | null; niveau: NiveauOccupationApi; contributions: readonly { initiative: string; jours: number; demarre: boolean }[] }[]
  }[]
  alertes: readonly { code: string; initiative: string; equipe: string | null }[]
  insights: readonly { equipe: string; trimestre: string; pourcentage: number; niveau: 'orange' | 'rouge'; initiatives: readonly string[]; demarrent: number }[]
  titres: Readonly<Record<string, string>>
  surcharges: readonly { initiative: string; equipe: string; pourcentage: number | null; jours: number | null; justification: string }[]
}
/** Couleur de statut d'un niveau d'occupation : vert, orange, rouge (mêmes couleurs dans tous les thèmes). */
export const couleurOccupation = (n: NiveauOccupationApi): CouleurStatut => {
  if (n === 'vert') return 'conforme'
  if (n === 'orange') return 'attente'
  return 'ecart'
}

export type EcartImportApi = { id: string; feuille: 'tailles' | 'squads' | 'placements'; cle: string; champ: string; avant: string | number | null; apres: string | number | null; ligne: number }
export type AnalyseImportApi = {
  ecarts: readonly EcartImportApi[]
  erreurs: readonly { feuille: string; ligne: number; code: string; champ: string | null }[]
  feuilles: Readonly<Record<string, number>>
  ignorees: readonly string[]
}
export type ExportCapaciteApi = { nom: string; type: string; contenuBase64: string; taille: number; feuilles: Readonly<Record<string, number>> }
export type ApplicationImportApi = { appliques: number; ecartes: number; objets: readonly string[] }
