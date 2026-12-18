import type { IniId, LotIniId } from './id.ts'
import type { Placement } from './consolidation.ts'
import { indexDe, trimestreDe, DateSouhaitee, type DateIso, type Trimestre } from './temps.ts'
import { trimestreDeDate, type Periode } from './consolidation.ts'

// Dates de l'initiative et de ses lots (UX-E12-F01, F02) : fonctions pures, rien n'est stocké au-delà de `demarrage` (initiative et lot).

/** Initiative vue par les règles de dates : seuls ces champs comptent (type structurel). */
export type LotDate = { readonly id: LotIniId; readonly statut: string; readonly parDefaut?: boolean | undefined; readonly dureeTrimestres?: number | null | undefined; readonly demarrage?: Trimestre | null | undefined }
export type InitiativeDatee = {
  readonly id: IniId
  readonly statut: string
  readonly demarrage?: Trimestre | null | undefined
  readonly dureeTrimestres?: number | null | undefined
  readonly lots: readonly LotDate[]
}

/** Durée d'un lot sans taille propre : un trimestre. Sans lot, l'initiative (lot implicite) garde sa propre taille ; avec des lots, sa taille est leur somme. */
export const DUREE_PAR_DEFAUT = 1

const duree = (lot: Pick<LotDate, 'dureeTrimestres'>): number => lot.dureeTrimestres ?? DUREE_PAR_DEFAUT

/** Durée d'un lot dans son initiative : le lot par défaut, seul lot actif et sans durée propre, prend celle de l'initiative (RG-LOT-01). */
const dureeDuLot = (i: InitiativeDatee, lot: LotDate): number => {
  if (lot.dureeTrimestres !== undefined && lot.dureeTrimestres !== null) return lot.dureeTrimestres
  const seul = lot.parDefaut === true && i.lots.filter((l) => l.statut !== 'abandonne').length === 1
  return seul ? (i.dureeTrimestres ?? DUREE_PAR_DEFAUT) : DUREE_PAR_DEFAUT
}

/**
 * RG-LOT-02 : trimestre effectif et durée de chaque lot (clé de lot ; clé d'initiative pour le lot implicite). Jamais stocké.
 * Les lots se parcourent dans l'ordre de la liste, un curseur partant du démarrage de l'initiative : un lot abandonné est ignoré, un lot
 * daté est placé à son trimestre (et ancre ceux qui le suivent, même si l'initiative n'est pas datée), un lot non daté suit le curseur,
 * ou n'a aucun placement (« à dater ») tant que le curseur est nul.
 */
export const placementsDeInitiative = (i: InitiativeDatee): Readonly<Record<string, Placement>> => {
  const depart = i.demarrage ?? null
  if (i.lots.length === 0) return depart === null ? {} : { [i.id]: { debut: depart, duree: i.dureeTrimestres ?? DUREE_PAR_DEFAUT } }
  const placements: Record<string, Placement> = {}
  let suivant: number | null = depart === null ? null : indexDe(depart)
  for (const lot of i.lots) {
    if (lot.statut === 'abandonne') continue
    const debut = lot.demarrage === undefined || lot.demarrage === null ? suivant : indexDe(lot.demarrage)
    if (debut === null) continue
    placements[lot.id] = { debut: trimestreDe(debut), duree: dureeDuLot(i, lot) }
    suivant = debut + dureeDuLot(i, lot)
  }
  return placements
}

/**
 * RG-OLO-03 : pour chaque lot non abandonné **non daté** et placé, le lot qui le précède dans la liste (non abandonné) ; `null` s'il est
 * le premier (il suit le démarrage de l'initiative). Les lots datés, abandonnés ou « à dater » n'ont pas d'entrée. Même parcours que
 * `placementsDeInitiative` (une seule définition de « à la suite »).
 */
export const precedentsDesLots = (i: InitiativeDatee): Readonly<Partial<Record<LotIniId, LotIniId | null>>> => {
  const precedents: Partial<Record<LotIniId, LotIniId | null>> = {}
  let suivant: number | null = i.demarrage === undefined || i.demarrage === null ? null : indexDe(i.demarrage)
  let precedent: LotIniId | null = null
  for (const lot of i.lots) {
    if (lot.statut === 'abandonne') continue
    const date = lot.demarrage ?? null
    const debut = date === null ? suivant : indexDe(date)
    if (date === null && debut !== null) precedents[lot.id] = precedent
    precedent = lot.id
    if (debut !== null) suivant = debut + dureeDuLot(i, lot)
  }
  return precedents
}

/**
 * Calendrier de l'initiative quand un lot démarre AVANT elle (décision du porteur du 18 décembre) : le démarrage est avancé au début du premier lot, la durée suit
 * l'étendue des lots (du premier début à la fin du dernier). `null` : rien à avancer (initiative non datée, aucun lot placé, aucun lot antérieur).
 */
export const calendrierApresChangementDeLots = (i: InitiativeDatee): { readonly demarrage: Trimestre; readonly dureeTrimestres: number } | null => {
  if (i.demarrage === undefined || i.demarrage === null) return null
  const debuts = Object.values(placementsDeInitiative(i)).map((p) => indexDe(p.debut))
  if (debuts.length === 0 || Math.min(...debuts) >= indexDe(i.demarrage)) return null
  const avance = trimestreDe(Math.min(...debuts))
  // Les lots à la suite se replacent depuis le nouveau démarrage : l'étendue se mesure sur ce nouveau calendrier.
  const placements = Object.values(placementsDeInitiative({ ...i, demarrage: avance }))
  const debut = Math.min(...placements.map((p) => indexDe(p.debut)))
  const fin = Math.max(...placements.map((p) => indexDe(p.debut) + p.duree))
  return { demarrage: trimestreDe(debut), dureeTrimestres: fin - debut }
}

/**
 * RG-LOT-02 : la période de l'initiative est l'étendue de ses lots actifs (du premier début à la fin du dernier), jamais saisie directement.
 * Le démarrage n'est jamais retardé implicitement : il avance seulement si un lot démarre avant (RG-LOT-03). Sans démarrage, la durée est la somme
 * des durées des lots (rien n'est placé). `null` : aucun lot actif, l'initiative garde sa période.
 */
export const calendrierDepuisLots = (i: InitiativeDatee): { readonly demarrage: Trimestre | null; readonly dureeTrimestres: number } | null => {
  const actifs = i.lots.filter((l) => l.statut !== 'abandonne')
  if (actifs.length === 0) return null
  if (i.demarrage === undefined || i.demarrage === null) return { demarrage: null, dureeTrimestres: actifs.reduce((somme, l) => somme + dureeDuLot(i, l), 0) }
  const avance = calendrierApresChangementDeLots(i)
  const depart = avance === null ? i.demarrage : avance.demarrage
  const placements = Object.values(placementsDeInitiative({ ...i, demarrage: depart }))
  if (placements.length === 0) return null
  const debut = Math.min(indexDe(depart), ...placements.map((p) => indexDe(p.debut)))
  const fin = Math.max(...placements.map((p) => indexDe(p.debut) + p.duree))
  return { demarrage: trimestreDe(debut), dureeTrimestres: fin - debut }
}

/** RG-LOT-03 : lots dont le trimestre effectif précède le démarrage de l'initiative. Vide si l'initiative n'est pas datée. */
export const lotsAvantDemarrage = (i: InitiativeDatee): ReadonlySet<LotIniId> => {
  const avant = new Set<LotIniId>()
  if (i.demarrage === undefined || i.demarrage === null) return avant
  const limite = indexDe(i.demarrage)
  const placements = placementsDeInitiative(i)
  for (const lot of i.lots) {
    const placement = placements[lot.id]
    if (placement !== undefined && indexDe(placement.debut) < limite) avant.add(lot.id)
  }
  return avant
}

/**
 * RG-DEM-04, RG-LOT-04 : nouveau démarrage, lots datés (non livrés) décalés du même nombre de trimestres. Une première date ou un retour
 * « à dater » ne bouge aucun lot ; les lots « à la suite » suivent d'eux-mêmes. Rend `i` lui-même si rien ne change.
 */
export const decalerDemarrage = <T extends InitiativeDatee>(i: T, nouveau: Trimestre | null): T => {
  const actuel = i.demarrage ?? null
  if (nouveau === actuel) return i
  const n = nouveau !== null && actuel !== null ? indexDe(nouveau) - indexDe(actuel) : 0
  if (n === 0) return { ...i, demarrage: nouveau }
  const lots = i.lots.map((l) => (l.demarrage === undefined || l.demarrage === null || l.statut === 'livre' ? l : { ...l, demarrage: trimestreDe(indexDe(l.demarrage) + n) }))
  return { ...i, demarrage: nouveau, lots }
}

/** Graphie comparable d'une équipe : casse et accents ignorés (RG-LOT-05, RG-RMP-06). */
export const normaliserEquipe = (e: string): string => e.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr')

/**
 * Placements datés de toutes les initiatives, par ID de lot (ID d'initiative pour le lot implicite) : réunion des `placementsDeInitiative`.
 * Les dépendances lisent toutes les initiatives, avec ou sans portefeuille (UX-E12-L3). Les clés ne se chevauchent pas : un lot appartient
 * à une seule initiative.
 */
export const placementsDeToutes = (initiatives: readonly InitiativeDatee[]): Readonly<Record<string, Placement>> =>
  Object.assign({}, ...initiatives.map(placementsDeInitiative)) as Record<string, Placement>

/**
 * Pour l'écriture des fichiers : retire d'une initiative `demarrage` s'il est nul, et de chaque lot `demarrage` et `equipe` nuls
 * (aucune migration : un fichier d'avant est relu sans changement, les clés nulles ne sont jamais écrites).
 */
export const sansDatesVides = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] !== 'initiative') return entete
  const garde = Object.fromEntries(Object.entries(entete).filter(([k, v]) => !((k === 'demarrage' || k === 'equipe') && v === null)))
  if (Array.isArray(garde['lots'])) {
    garde['lots'] = garde['lots'].map((l: unknown) =>
      l !== null && typeof l === 'object' ? Object.fromEntries(Object.entries(l).filter(([k, v]) => !((k === 'demarrage' || k === 'equipe') && v === null))) : l,
    )
  }
  return garde
}

/**
 * Période estimée d'un projet non daté : ses lots se suivent à partir de sa date souhaitée (à défaut le trimestre du jour), chacun pour sa
 * durée (un trimestre sans taille). Pour un lot, la sienne ; pour l'initiative entière, son enveloppe ; sans lot, un seul bloc de la
 * taille de l'initiative. Indicative, jamais un engagement.
 */
export const periodeEstimee = (ini: Pick<InitiativeDatee, 'dureeTrimestres' | 'lots'> & { readonly dateSouhaitee: string | null }, cle: string, aujourdhui: DateIso): Periode | null => {
  const depart = ini.dateSouhaitee !== null && DateSouhaitee.safeParse(ini.dateSouhaitee).success ? indexDe(ini.dateSouhaitee as Trimestre) : indexDe(trimestreDeDate(aujourdhui))
  if (ini.lots.length === 0) return { debut: trimestreDe(depart), fin: trimestreDe(depart + (ini.dureeTrimestres ?? DUREE_PAR_DEFAUT) - 1) }
  let courant = depart
  const sequence = ini.lots.map((l) => {
    const d = l.dureeTrimestres ?? DUREE_PAR_DEFAUT
    const p = { id: l.id as string, debut: courant, fin: courant + d - 1 }
    courant += d
    return p
  })
  const lot = sequence.find((l) => l.id === cle)
  if (lot !== undefined) return { debut: trimestreDe(lot.debut), fin: trimestreDe(lot.fin) }
  const premier = sequence[0]
  const dernier = sequence.at(-1)
  return premier === undefined || dernier === undefined ? null : { debut: trimestreDe(premier.debut), fin: trimestreDe(dernier.fin) }
}
