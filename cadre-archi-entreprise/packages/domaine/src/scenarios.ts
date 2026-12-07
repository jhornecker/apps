import type { IniId, ScnId, DecisionId } from './id.ts'
import { indexDe, periodeDe, trimestreDe, type Periode, type Placement, type Trimestre } from './consolidation.ts'
import { statutLotImplicite, type LotInitiative } from './lots.ts'
import type { CleLot, PlacementScenario, Scenario, StatutScenario } from './objets/scenario.ts'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import type { DateIso } from './temps.ts'
import { DateSouhaitee } from './temps.ts'

/** Initiative vue par les scénarios : seuls ces champs comptent. */
export type InitiativeScenario = {
  readonly id: IniId
  readonly statut: string
  readonly portefeuille: string | null
  readonly dateSouhaitee: string | null
  readonly dureeTrimestres?: number | null | undefined
  /** Trimestre de démarrage (UX-E12-F01) ; nul ou absent : « à dater ». */
  readonly demarrage?: Trimestre | null | undefined
  readonly lots: readonly (Pick<LotInitiative, 'id' | 'statut' | 'titre'> & { readonly dureeTrimestres?: number | null | undefined; readonly demarrage?: Trimestre | null | undefined })[]
}

/** Durée d'un lot sans taille propre : un trimestre. Sans lot, l'initiative (lot implicite) garde sa propre taille ; avec des lots, sa taille est leur somme. */
export const DUREE_PAR_DEFAUT = 1

// --- Lots placables (le « bac » est ce qui n'est pas encore placé) ---

export type LotPlacable = { readonly cle: CleLot; readonly initiative: IniId; readonly titre: string | null; readonly statut: LotInitiative['statut']; readonly implicite: boolean; /** Taille en trimestres : celle du lot, sinon de l'initiative, sinon un trimestre. */ readonly duree: number }

/** Lots (et lots implicites) d'une initiative, avec leur statut d'exécution (celui de l'étape pour le lot implicite). */
export const lotsDeInitiative = (ini: InitiativeScenario): readonly LotPlacable[] =>
  ini.lots.length === 0
    ? [{ cle: ini.id, initiative: ini.id, titre: null, statut: statutLotImplicite(ini.statut), implicite: true, duree: ini.dureeTrimestres ?? DUREE_PAR_DEFAUT }]
    : ini.lots.map((l) => ({ cle: l.id, initiative: ini.id, titre: l.titre, statut: l.statut, implicite: false, duree: l.dureeTrimestres ?? DUREE_PAR_DEFAUT }))

/** Un lot clos (livré ou abandonné) n'est plus à placer. */
const clos = (statut: LotInitiative['statut']): boolean => statut === 'livre' || statut === 'abandonne'

/** Lots à placer d'un portefeuille : non clos, d'initiatives du portefeuille. Ordre stable (ID). */
export const lotsDuPortefeuille = (initiatives: readonly InitiativeScenario[], portefeuille: string): readonly LotPlacable[] =>
  initiatives
    .filter((i) => i.portefeuille === portefeuille)
    .toSorted((a, b) => {
      if (a.id < b.id) return -1
      if (a.id > b.id) return 1
      return 0
    })
    .flatMap(lotsDeInitiative)
    .filter((l) => !clos(l.statut))

/** Le bac : lots du portefeuille que le scénario n'a pas placés. */
export const lotsAPlacer = (scenario: Pick<Scenario, 'portefeuille' | 'placements'>, initiatives: readonly InitiativeScenario[]): readonly LotPlacable[] => {
  const places = new Set(scenario.placements.map((p) => p.lot as string))
  return lotsDuPortefeuille(initiatives, scenario.portefeuille).filter((l) => !places.has(l.cle))
}

/** Placements d'un scénario par clé de lot : l'entrée de la consolidation (L4-E01-F03). */
export const placementsParLot = (scenario: Pick<Scenario, 'placements'>): Readonly<Record<string, Placement>> =>
  Object.fromEntries(scenario.placements.map((p) => [p.lot, { debut: p.debut, duree: p.duree }]))

/**
 * Création « depuis les dates souhaitées » : chaque lot à placer du portefeuille est posé au trimestre souhaité de son initiative,
 * pour sa taille en trimestres (à défaut un). Une initiative sans date souhaitée (ou d'un format inconnu) reste au bac.
 */
export const placementsSouhaites = (initiatives: readonly InitiativeScenario[], portefeuille: string): readonly PlacementScenario[] => {
  const dates = new Map(initiatives.map((i) => [i.id as string, i.dateSouhaitee]))
  const placements: PlacementScenario[] = []
  // Les lots d'une initiative se suivent à partir de sa date souhaitée, chacun pour sa durée : l'initiative garde ainsi sa durée totale.
  const courant = new Map<string, number>()
  for (const lot of lotsDuPortefeuille(initiatives, portefeuille)) {
    const date = dates.get(lot.initiative)
    if (date === null || date === undefined || !DateSouhaitee.safeParse(date).success) continue
    const debut = courant.get(lot.initiative) ?? indexDe(date)
    placements.push({ lot: lot.cle, debut: trimestreDe(debut), duree: lot.duree })
    courant.set(lot.initiative, debut + lot.duree)
  }
  return placements
}

// --- Cohérence et alertes ---

/** Seul refus structurel : un lot ne se place qu'une fois par scénario. */
export const erreursScenario = (scenario: Pick<Scenario, 'id' | 'placements'>): readonly ErreurMetier[] => {
  const vus = new Set<string>()
  const erreurs: ErreurMetier[] = []
  for (const p of scenario.placements) {
    if (vus.has(p.lot)) erreurs.push({ code: 'validation', chemin: 'placements', detail: 'placement_en_double' })
    vus.add(p.lot)
  }
  return erreurs.slice(0, 1)
}

export const ALERTES_SCENARIO = ['lot_inconnu', 'lot_hors_portefeuille', 'lot_abandonne', 'hors_horizon'] as const
export type CodeAlerteScenario = (typeof ALERTES_SCENARIO)[number]
export type AlerteScenario = { readonly code: CodeAlerteScenario; readonly lot: string }

/** Trimestre d'une date ISO (`2026-11-30` → `2026-T4`). */
export const trimestreDeDate = (date: DateIso): Trimestre => `${date.slice(0, 4)}-T${String(Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1)}`

/**
 * Alertes d'un scénario, calculées à la lecture, jamais stockées ni bloquantes (« rien ne bloque une saisie ») :
 * lot inconnu, lot d'une initiative d'un autre portefeuille, lot abandonné (ou initiative close), placement qui dépasse l'horizon
 * (mois du paramétrage à partir du trimestre courant).
 */
export const alertesScenario = (
  scenario: Pick<Scenario, 'portefeuille' | 'placements'>,
  initiatives: readonly InitiativeScenario[],
  contexte: { readonly aujourdhui: DateIso; readonly horizonMois: number },
): readonly AlerteScenario[] => {
  const lots = new Map<string, { lot: LotPlacable; portefeuille: string | null }>()
  for (const i of initiatives) for (const l of lotsDeInitiative(i)) lots.set(l.cle, { lot: l, portefeuille: i.portefeuille })
  const limite = indexDe(trimestreDeDate(contexte.aujourdhui)) + Math.ceil(contexte.horizonMois / 3) - 1
  const alertes: AlerteScenario[] = []
  for (const p of scenario.placements) {
    const connu = lots.get(p.lot)
    if (connu === undefined) {
      alertes.push({ code: 'lot_inconnu', lot: p.lot })
      continue
    }
    if (connu.portefeuille !== scenario.portefeuille) alertes.push({ code: 'lot_hors_portefeuille', lot: p.lot })
    if (connu.lot.statut === 'abandonne') alertes.push({ code: 'lot_abandonne', lot: p.lot })
    if (indexDe(periodeDe(p).fin) > limite) alertes.push({ code: 'hors_horizon', lot: p.lot })
  }
  return alertes
}

// --- Élection (RG-SCN-01) ---

/** Scénarios élus d'un portefeuille (il n'y en a qu'un tant que le référentiel n'a pas été modifié hors de l'outil). */
export const scenariosElus = (scenarios: readonly Pick<Scenario, 'id' | 'statut' | 'portefeuille'>[], portefeuille: string): readonly ScnId[] =>
  scenarios.filter((s) => s.portefeuille === portefeuille && s.statut === 'elu').map((s) => s.id)

export type EffetElection = { readonly elu: Scenario; readonly archives: readonly Scenario[] }

/**
 * RG-SCN-01 : élire un scénario par une décision de planification acceptée. Le scénario passe `elu` (avec `eluPar`), tout autre élu
 * du même portefeuille passe `archive` ; rien n'est écrit ici. Refus : scénario archivé (on le duplique) ou déjà élu.
 */
export const elireScenario = (cible: Scenario, scenarios: readonly Scenario[], decision: DecisionId): Result<EffetElection, ErreurMetier> => {
  if (cible.statut === 'archive' || cible.statut === 'elu') return err({ code: 'etat_incompatible', id: cible.id, statut: cible.statut })
  const archives = scenarios
    .filter((s) => s.id !== cible.id && s.portefeuille === cible.portefeuille && s.statut === 'elu')
    .map((s) => ({ ...s, statut: 'archive' as const }))
  return ok({ elu: { ...cible, statut: 'elu', eluPar: decision }, archives })
}

/** Statuts d'un scénario qu'on peut encore placer : ni élu ni archivé (RG-SCN-02 : on duplique, on modifie la copie). */
export const placementsModifiables = (statut: StatutScenario): boolean => statut === 'brouillon' || statut === 'soumis'

// --- Cohérence avec les lots et les initiatives ---

/** Retire des placements les lots qui satisfont `retire` (pur : renvoie le même objet s'il n'y a rien à retirer). */
export const sansPlacements = <T extends Pick<Scenario, 'placements'>>(scenario: T, retire: (lot: string) => boolean): T =>
  scenario.placements.some((p) => retire(p.lot)) ? { ...scenario, placements: scenario.placements.filter((p) => !retire(p.lot)) } : scenario

/**
 * Les lots d'une initiative viennent de changer (durée, ajout) : dans un scénario où l'initiative est placée, ses lots à placer se suivent
 * à partir de son plus ancien placement, chacun pour sa durée ; un lot ajouté s'y place à la suite. Un scénario qui ne place aucun de ses lots
 * est laissé tel quel (ils restent au bac), ainsi que les lots clos. Pur : renvoie le même objet quand rien ne change.
 */
export const recaleInitiative = <T extends Pick<Scenario, 'placements'>>(scenario: T, ini: InitiativeScenario): T => {
  const lots = lotsDeInitiative(ini).filter((l) => !clos(l.statut))
  const cles = new Set(lots.map((l) => l.cle as string))
  const siens = scenario.placements.filter((p) => cles.has(p.lot))
  if (siens.length === 0) return scenario
  let courant = Math.min(...siens.map((p) => indexDe(p.debut)))
  const nouveaux = lots.map((l): PlacementScenario => {
    const p = { lot: l.cle, debut: trimestreDe(courant), duree: l.duree }
    courant += l.duree
    return p
  })
  const identique = nouveaux.length === siens.length && nouveaux.every((n) => siens.some((p) => p.lot === n.lot && p.debut === n.debut && p.duree === n.duree))
  if (identique) return scenario
  return { ...scenario, placements: [...scenario.placements.filter((p) => !cles.has(p.lot)), ...nouveaux] }
}

/** Décale de `delta` trimestres tous les placements de l'initiative (ses lots et son lot implicite). Pur : même objet quand rien ne bouge. */
export const decalerInitiative = <T extends Pick<Scenario, 'placements'>>(scenario: T, initiative: IniId, delta: number): T =>
  delta === 0 || !scenario.placements.some((p) => lotDeInitiative(p.lot, initiative))
    ? scenario
    : { ...scenario, placements: scenario.placements.map((p) => (lotDeInitiative(p.lot, initiative) ? { ...p, debut: trimestreDe(indexDe(p.debut) + delta) } : p)) }

/** Le premier lot d'une initiative transforme son lot implicite en L1 : le placement suit (RG-LOT-02). */
export const placementVersPremierLot = <T extends Pick<Scenario, 'placements'>>(scenario: T, initiative: IniId, premierLot: CleLot): T =>
  scenario.placements.some((p) => p.lot === initiative)
    ? { ...scenario, placements: scenario.placements.map((p) => (p.lot === initiative ? { ...p, lot: premierLot } : p)) }
    : scenario

/** Un lot (ou le lot implicite) appartient-il à l'initiative ? */
export const lotDeInitiative = (lot: string, initiative: IniId): boolean => lot === initiative || lot.startsWith(`${initiative}-L`)

// --- ID ---

/** ID de la référence migrée d'un portefeuille : `ma_dsi` → `SCN-MA-DSI-REF`. */
export const idScenarioReference = (portefeuille: string): string => `SCN-${portefeuille.toUpperCase().replaceAll('_', '-')}-REF`

/**
 * Période estimée d'un projet qu'aucun scénario ne place : ses lots se suivent à partir de sa date souhaitée (à défaut le trimestre du
 * jour), chacun pour sa durée (un trimestre sans taille). Pour un lot, la sienne ; pour l'initiative entière, son enveloppe ; sans lot,
 * un seul bloc de la taille de l'initiative. Même règle que `placementsSouhaites`, appliquée sans scénario : indicative, jamais un engagement.
 */
export const periodeEstimee = (ini: Pick<InitiativeScenario, 'dateSouhaitee' | 'dureeTrimestres' | 'lots'>, cle: string, aujourdhui: DateIso): Periode | null => {
  const depart = ini.dateSouhaitee !== null && DateSouhaitee.safeParse(ini.dateSouhaitee).success ? indexDe(ini.dateSouhaitee as Trimestre) : indexDe(trimestreDeDate(aujourdhui))
  if (ini.lots.length === 0) return { debut: trimestreDe(depart), fin: trimestreDe(depart + (ini.dureeTrimestres ?? DUREE_PAR_DEFAUT) - 1) }
  let courant = depart
  const sequence = ini.lots.map((l) => {
    const duree = l.dureeTrimestres ?? DUREE_PAR_DEFAUT
    const p = { id: l.id as string, debut: courant, fin: courant + duree - 1 }
    courant += duree
    return p
  })
  const lot = sequence.find((l) => l.id === cle)
  if (lot !== undefined) return { debut: trimestreDe(lot.debut), fin: trimestreDe(lot.fin) }
  const premier = sequence[0]
  const dernier = sequence.at(-1)
  return premier === undefined || dernier === undefined ? null : { debut: trimestreDe(premier.debut), fin: trimestreDe(dernier.fin) }
}
