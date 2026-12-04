import { couleurStatut, type CouleurStatut } from '~/utils/statuts'

/** Formes de `GET /scenarios` et `GET /scenarios/:id` telles que le front les lit (le contrat complet est côté API). */
export type LigneScenarioApi = { id: string; titre: string; statut: string; portefeuille: string; placements: number; eluPar: string | null; alertes: number }
export type PeriodeScenarioApi = { debut: string; fin: string }
export type PlacementApi = { lot: string; initiative: string | null; titreInitiative: string | null; titreLot: string | null; debut: string; duree: number; periode: PeriodeScenarioApi }
export type LotABacApi = { cle: string; initiative: string; titre: string | null; statut: string; implicite: boolean; titreInitiative: string }
export type AlerteScenarioApi = { code: string; lot: string }
export type VueScenarioApi = {
  scenario: { id: string; titre: string; statut: string; portefeuille: string; eluPar: string | null }
  lignes: readonly PlacementApi[]
  bac: readonly LotABacApi[]
  alertes: readonly AlerteScenarioApi[]
  plusieursElus: boolean
  modifiable: boolean
  election: { decision: string; statut: string } | null
}

export const MODES_CREATION = ['vide', 'souhaitees', 'copie'] as const
export type ModeCreation = (typeof MODES_CREATION)[number]

export const couleurStatutScenario = (statut: string): CouleurStatut => couleurStatut('scenario', statut)

/** Statuts qu'un clic peut poser sur un scénario : jamais `elu` (il vient de l'acceptation d'une décision de planification). */
export const statutsScenarioAtteignables = (statut: string): readonly ('brouillon' | 'soumis' | 'archive')[] => {
  if (statut === 'brouillon') return ['soumis', 'archive']
  if (statut === 'soumis') return ['brouillon', 'archive']
  return []
}

/**
 * Trimestres proposés à la saisie : `n` trimestres consécutifs à partir de celui de `depart` (année et trimestre courants), plus
 * `inclure` (valeur déjà saisie, qui reste sélectionnable même hors horizon). Aucune règle métier : c'est une aide de saisie,
 * le serveur valide le format et signale tout dépassement d'horizon.
 */
export const trimestresProposes = (depart: { annee: number; trimestre: number }, n = 12, inclure: readonly string[] = []): readonly string[] => {
  const base = depart.annee * 4 + depart.trimestre - 1
  const liste = Array.from({ length: n }, (_, i) => `${String(Math.floor((base + i) / 4))}-T${String(((base + i) % 4) + 1)}`)
  return [...new Set([...inclure, ...liste])].toSorted((x, y) => Number(x > y) - Number(x < y))
}

export const trimestreCourant = (maintenant: Date = new Date()): { annee: number; trimestre: number } => ({ annee: maintenant.getFullYear(), trimestre: Math.floor(maintenant.getMonth() / 3) + 1 })

// --- Composition de la roadmap (F02) ---------------------------------------------------------------------------------------
export type EtatRoadmapApi = 'officielle' | 'simulee' | 'non_arbitree'
export type VuePortefeuilleApi = {
  portefeuille: string
  source: { type: 'scenario'; id: string; statut: string; titre: string } | { type: 'souhaite' }
  elu: string | null
  alerte: 'choix_invalide' | null
  placements: readonly { lot: string; debut: string; duree: number }[]
}
export type RoadmapApi = {
  portefeuilles: readonly VuePortefeuilleApi[]
  etat: EtatRoadmapApi
  raisons: { simules: readonly string[]; nonArbitres: readonly string[] }
  composition: { id: string; titre: string } | null
  choix: readonly { portefeuille: string; scenarios: readonly { id: string; titre: string; statut: string }[] }[]
}
export type CompositionResumeApi = { id: string; titre: string; auteur: string; date: string }

const COULEURS_ETAT_ROADMAP: Readonly<Record<EtatRoadmapApi, CouleurStatut>> = { officielle: 'conforme', simulee: 'derogation', non_arbitree: 'attente' }
export const couleurEtatRoadmap = (etat: EtatRoadmapApi): CouleurStatut => COULEURS_ETAT_ROADMAP[etat]

/** Paramètre `selection` de `GET /roadmap` : `portefeuille:choix` séparés par des virgules ; un portefeuille au choix par défaut est omis. */
export const selectionEnRequete = (choix: Readonly<Record<string, string>>): string =>
  Object.entries(choix).filter(([, v]) => v !== '').map(([p, v]) => `${p}:${v}`).join(',')

export const selectionEnCorps = (choix: Readonly<Record<string, string>>): readonly { portefeuille: string; choix: string }[] =>
  Object.entries(choix).filter(([, v]) => v !== '').map(([portefeuille, c]) => ({ portefeuille, choix: c }))

// --- Clichés et comparaison (F03) ------------------------------------------------------------------------------------------
/** `nature`, `officiel` et `acte` ne sont renseignés que par l'extension Budget (snapshots de campagne, UX-E04-F04) : sans elle, un cliché de roadmap seul. */
export type ResumeClicheApi = {
  id: string
  date: string
  auteur: string
  motif: string
  etat: EtatRoadmapApi
  horodatage?: string | null
  nature?: 'manuel' | 'ouverture_exercice' | 'avant_restauration'
  officiel?: boolean
  exercice?: string | null
  acte?: { decision: string; titre: string } | null
}
type PlacementComparaisonApi = { portefeuille: string; debut: string; duree: number; fin: string }
export type ComparaisonApi = {
  cliche: ResumeClicheApi
  comparaison: {
    apparus: readonly (PlacementComparaisonApi & { lot: string })[]
    disparus: readonly (PlacementComparaisonApi & { lot: string })[]
    glisses: readonly { lot: string; avant: PlacementComparaisonApi; apres: PlacementComparaisonApi; ecartDebut: number; ecartFin: number }[]
    inchanges: number
    etat: { avant: EtatRoadmapApi; apres: EtatRoadmapApi }
  }
}

/** Écart signé en trimestres, pour l'affichage (« +2 », « −1 ») : le calcul est celui du serveur. */
export const ecartSigne = (n: number): string => {
  if (n > 0) return `+${String(n)}`
  if (n < 0) return `−${String(Math.abs(n))}`
  return '0'
}
