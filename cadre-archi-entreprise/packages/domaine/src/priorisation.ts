import { z } from 'zod'
import { comparerIds } from './ordre-ids.ts'
import { indexDe, type Periode } from './consolidation.ts'

/**
 * Priorisation des P1 (spec-roadmap › Priorisation des P1 ; RG-PRI-01 à RG-PRI-03 ; ADR projet « priorisation ») : fonctions **pures et
 * déterministes**, sans lecture ni écriture. Le rang n'existe que pour une P1 et ne change que par une décision de priorisation acceptée ;
 * le plafond de P1 lève une alerte, il n'interdit rien ; un brouillon n'a aucun effet sur les rangs en vigueur.
 */

export const PRIORITES = ['p1', 'p2', 'p3'] as const
export const Priorite = z.enum(PRIORITES)
export type Priorite = z.infer<typeof Priorite>

/** Rang parmi les P1 d'un portefeuille (1 = la plus prioritaire). */
export const Rang = z.number().int().min(1).max(9999)
export type Rang = z.infer<typeof Rang>

/** Plafond de P1 quand ni le portefeuille ni le paramétrage global n'en fixent (spec : 10). */
export const PLAFOND_P1_PAR_DEFAUT = 10

const FINAUX: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

export type InitiativeClassable = {
  readonly id: string
  readonly portefeuille: string | null
  readonly statut: string
  readonly priorite: Priorite
  readonly rang: number | null
}

/** Clé de tri : P1 classées par rang, puis P1 non classées, puis P2, puis P3. */
export const cleClassement = (priorite: Priorite, rang: number | null): number => {
  if (priorite === 'p1') return rang ?? 1_000_000
  if (priorite === 'p2') return 2_000_000
  return 3_000_000
}

export const comparerPriorite = (x: Pick<InitiativeClassable, 'id' | 'priorite' | 'rang'>, y: Pick<InitiativeClassable, 'id' | 'priorite' | 'rang'>): number =>
  cleClassement(x.priorite, x.rang) - cleClassement(y.priorite, y.rang) || comparerIds(x.id, y.id)

/** P1 encore en vie : une initiative close ou abandonnée ne compte ni au plafond ni dans le classement. */
export const estP1Actif = (i: Pick<InitiativeClassable, 'priorite' | 'statut'>): boolean => i.priorite === 'p1' && !FINAUX.has(i.statut)

// --- Plafond (RG-PRI-02) ---

export type ParametragePlafond = {
  readonly plafondP1: number
  readonly portefeuilles: readonly { readonly code: string; readonly plafondP1: number | null }[]
}

/** Plafond d'un portefeuille : le sien, sinon le plafond global du paramétrage (10 par défaut). */
export const plafondP1De = (portefeuille: string, p: ParametragePlafond): number => p.portefeuilles.find((x) => x.code === portefeuille)?.plafondP1 ?? p.plafondP1

export type EtatPlafond = {
  readonly portefeuille: string
  readonly plafond: number
  readonly nombre: number
  /** Alerte permanente (Flash, écran d'arbitrage) : jamais un refus. */
  readonly depasse: boolean
  readonly excedent: number
}

export const etatPlafond = (initiatives: readonly InitiativeClassable[], portefeuille: string, p: ParametragePlafond): EtatPlafond => {
  const plafond = plafondP1De(portefeuille, p)
  const nombre = initiatives.filter((i) => i.portefeuille === portefeuille && estP1Actif(i)).length
  return { portefeuille, plafond, nombre, depasse: nombre > plafond, excedent: Math.max(0, nombre - plafond) }
}

/** Un état par portefeuille connu (paramétrage) ou porteur d'une P1, par code. */
export const etatsPlafond = (initiatives: readonly InitiativeClassable[], p: ParametragePlafond): readonly EtatPlafond[] => {
  const codes = new Set<string>(p.portefeuilles.map((x) => x.code))
  for (const i of initiatives) if (i.portefeuille !== null && estP1Actif(i)) codes.add(i.portefeuille)
  return [...codes].sort((x, y) => Number(x > y) - Number(x < y)).map((c) => etatPlafond(initiatives, c, p))
}

// --- Classement en vigueur (RG-PRI-01) ---

export const ALERTES_PRIORISATION = ['rang_hors_p1', 'rang_en_double'] as const
export type AlertePriorisation = (typeof ALERTES_PRIORISATION)[number]

/** Alertes de rang par initiative (jamais un refus) : un rang sur une non-P1, un rang partagé entre deux P1 du même portefeuille. */
export const alertesRang = (initiatives: readonly InitiativeClassable[]): ReadonlyMap<string, readonly AlertePriorisation[]> => {
  const m = new Map<string, AlertePriorisation[]>()
  const poser = (id: string, a: AlertePriorisation): void => {
    m.set(id, [...(m.get(id) ?? []), a])
  }
  const vus = new Map<string, string[]>()
  for (const i of initiatives) {
    if (i.rang !== null && i.priorite !== 'p1') poser(i.id, 'rang_hors_p1')
    if (i.rang !== null && estP1Actif(i)) {
      const cle = `${i.portefeuille ?? ''}#${String(i.rang)}`
      vus.set(cle, [...(vus.get(cle) ?? []), i.id])
    }
  }
  for (const ids of vus.values()) if (ids.length > 1) for (const id of ids) poser(id, 'rang_en_double')
  return m
}

export type ClassementEnVigueur<T> = { readonly classees: readonly T[]; readonly nonClassees: readonly T[] }

/** Les P1 d'un portefeuille : classées par rang en vigueur, puis non classées (par ID). */
export const classementEnVigueur = <T extends InitiativeClassable>(initiatives: readonly T[], portefeuille: string): ClassementEnVigueur<T> => {
  const p1 = initiatives.filter((i) => i.portefeuille === portefeuille && estP1Actif(i))
  return {
    classees: p1.filter((i) => i.rang !== null).toSorted(comparerPriorite),
    nonClassees: p1.filter((i) => i.rang === null).toSorted(comparerPriorite),
  }
}

// --- WSJF (score proposé, jamais décisif) ---

/**
 * Échelles des notes (UX-E08-F01, RG-VAL-01, 02) : les quatre axes de valeur (dont les trois notes du coût du retard) sont notés de 1 à 5 ;
 * la taille du WSJF garde l'échelle courte 1, 2, 3, 5, 8.
 */
export const ECHELLE_VALEUR = [1, 2, 3, 4, 5] as const
export const ECHELLE_TAILLE = [1, 2, 3, 5, 8] as const
export const NoteValeur = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
export type NoteValeur = z.infer<typeof NoteValeur>
export const NoteTaille = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(5), z.literal(8)])
export type NoteTaille = z.infer<typeof NoteTaille>

/** Les quatre axes de valeur (RG-VAL-01) : les trois notes du coût du retard, plus l'effet de levier (hors du calcul du WSJF). */
export const AXES_VALEUR = ['valeurMetier', 'urgence', 'reductionRisque', 'effetLevier'] as const
export type AxeValeur = (typeof AXES_VALEUR)[number]

/**
 * Notes saisies, chacune facultative : le coût du retard (valeur métier, urgence, réduction de risque), la taille, et l'effet de levier
 * (UX-E08-F01, défaut retenu : rangé ici, après la taille). La clé `effet_levier`, toujours écrite, marque un fichier déjà sur 5.
 */
export const Wsjf = z.strictObject({
  valeurMetier: NoteValeur.nullable().default(null),
  urgence: NoteValeur.nullable().default(null),
  reductionRisque: NoteValeur.nullable().default(null),
  taille: NoteTaille.nullable().default(null),
  effetLevier: NoteValeur.nullable().default(null),
})
export type Wsjf = z.infer<typeof Wsjf>

/** Saisie partielle des notes (`noterWsjf`) : une clé absente garde la note en place, `null` l'efface. */
export const SaisieWsjf = z.strictObject({
  valeurMetier: NoteValeur.nullable().optional(),
  urgence: NoteValeur.nullable().optional(),
  reductionRisque: NoteValeur.nullable().optional(),
  taille: NoteTaille.nullable().optional(),
  effetLevier: NoteValeur.nullable().optional(),
})
export type SaisieWsjf = z.infer<typeof SaisieWsjf>

const WSJF_VIDE: Wsjf = { valeurMetier: null, urgence: null, reductionRisque: null, taille: null, effetLevier: null }

/** Notes appliquées sur celles en place (clé absente : inchangée). */
export const fusionnerWsjf = (enPlace: Wsjf | null, saisie: SaisieWsjf): Wsjf => {
  const base = enPlace ?? WSJF_VIDE
  return {
    valeurMetier: saisie.valeurMetier === undefined ? base.valeurMetier : saisie.valeurMetier,
    urgence: saisie.urgence === undefined ? base.urgence : saisie.urgence,
    reductionRisque: saisie.reductionRisque === undefined ? base.reductionRisque : saisie.reductionRisque,
    taille: saisie.taille === undefined ? base.taille : saisie.taille,
    effetLevier: saisie.effetLevier === undefined ? base.effetLevier : saisie.effetLevier,
  }
}

/** Aucune note : `null` (le fichier garde `wsjf: null`, comme avant l'effet de levier). */
export const compacterWsjf = (w: Wsjf | null): Wsjf | null => (w === null || Object.values(w).every((v) => v === null) ? null : w)

/** Valeur d'une initiative (RG-VAL-04) : moyenne des notes saisies parmi les quatre axes, arrondie au dixième ; `null` sans note. */
export const NiveauValeur = z.strictObject({
  valeur: z.number().nullable(),
  notes: z.strictObject({ valeurMetier: NoteValeur.nullable(), urgence: NoteValeur.nullable(), reductionRisque: NoteValeur.nullable(), effetLevier: NoteValeur.nullable() }),
  comptees: z.number().int().min(0).max(4),
  total: z.literal(4),
})
export type NiveauValeur = z.infer<typeof NiveauValeur>

/** Arrondi au dixième (défaut retenu, F01 Q4) : c'est cette valeur qui sert au quadrant de la vue Coût × valeur. */
export const arrondiDixieme = (x: number): number => Math.round(x * 10) / 10

export const niveauValeur = (w: Wsjf | null): NiveauValeur => {
  const notes = {
    valeurMetier: w?.valeurMetier ?? null,
    urgence: w?.urgence ?? null,
    reductionRisque: w?.reductionRisque ?? null,
    effetLevier: w?.effetLevier ?? null,
  }
  const saisies = AXES_VALEUR.map((a) => notes[a]).filter((n): n is NoteValeur => n !== null)
  const valeur = saisies.length === 0 ? null : arrondiDixieme(saisies.reduce((s, n) => s + n, 0) / saisies.length)
  return { valeur, notes, comptees: saisies.length, total: 4 }
}

export type ScoreWsjf = { readonly coutDuRetard: number | null; readonly score: number | null }

/** Coût du retard = somme des trois notes ; score = coût du retard / taille, arrondi à deux décimales. `null` tant qu'une note manque. L'effet de levier n'y entre pas. */
export const scoreWsjf = (w: Wsjf | null): ScoreWsjf => {
  if (w === null || w.valeurMetier === null || w.urgence === null || w.reductionRisque === null) return { coutDuRetard: null, score: null }
  const cout = w.valeurMetier + w.urgence + w.reductionRisque
  return { coutDuRetard: cout, score: w.taille === null ? null : Math.round((cout / w.taille) * 100) / 100 }
}

// --- Passage de l'échelle 1, 2, 3, 5, 8 à 1..5 (RG-VAL-08 ; étape de migration `valeur_sur_5`) ---

/** Correspondance de l'ancienne échelle des trois notes du coût du retard (maquette validée : 5 → 4, 8 → 5). La taille n'est pas concernée. */
export const CORRESPONDANCE_ECHELLE_WSJF: Readonly<Record<number, NoteValeur>> = { 1: 1, 2: 2, 3: 3, 5: 4, 8: 5 }
const AXES_ANCIENNE_ECHELLE = ['valeurMetier', 'urgence', 'reductionRisque'] as const

/** Note de l'ancienne échelle → note sur 5 ; `null` reste `null` ; `undefined` : valeur hors de l'ancienne échelle. */
export const noteSurCinq = (ancienne: unknown): NoteValeur | null | undefined => {
  if (ancienne === null || ancienne === undefined) return null
  return typeof ancienne === 'number' ? CORRESPONDANCE_ECHELLE_WSJF[ancienne] : undefined
}

/**
 * En-tête `wsjf` d'avant l'échelle sur 5 (clés camelCase, sans `effetLevier`) → notes sur 5 et `effetLevier: null`. `null` quand une note
 * du coût du retard est hors de l'ancienne échelle (un 4, par exemple) : le fichier est refusé, comme par la migration (`note_hors_echelle`).
 * Sert la lecture tolérante et la migration.
 */
export const wsjfDepuisAncienneEchelle = (brut: Readonly<Record<string, unknown>>): Record<string, unknown> | null => {
  const migre: Record<string, unknown> = { ...brut }
  for (const axe of AXES_ANCIENNE_ECHELLE) {
    const n = noteSurCinq(brut[axe])
    if (n === undefined) return null
    migre[axe] = n
  }
  return { ...migre, effetLevier: null }
}

/** Ordre suggéré par le WSJF : score décroissant ; les non notées en dernier ; égalité par ID. Un point de départ, jamais une décision. */
export const ordreWsjf = <T extends { readonly id: string; readonly score: number | null }>(lignes: readonly T[]): readonly T[] =>
  lignes.toSorted((x, y) => (y.score ?? -1) - (x.score ?? -1) || comparerIds(x.id, y.id))

// --- Brouillon de priorisation (RG-PRI-03) ---

export type PositionClassement = { readonly id: string; readonly priorite: Priorite; readonly rang: number | null }

/** Classement proposé : les P1 dans l'ordre reçu (rang 1, 2…), plus les déclassements éventuels (P2 ou P3, sans rang). */
export const construireClassement = (ordre: readonly string[], declasses: readonly { readonly id: string; readonly priorite: 'p2' | 'p3' }[] = []): readonly PositionClassement[] => [
  ...ordre.map((id, i): PositionClassement => ({ id, priorite: 'p1', rang: i + 1 })),
  ...declasses.map((d): PositionClassement => ({ id: d.id, priorite: d.priorite, rang: null })),
]

export type ErreurClassement = 'initiative_en_double' | 'initiative_inconnue' | 'portefeuille_different' | 'rang_manquant' | 'rang_hors_p1' | 'rang_en_double' | 'classement_vide'

/** Contrôle d'un classement proposé : initiatives connues du portefeuille, sans doublon, rangs uniques et seulement sur les P1. */
export const verifierClassement = (propose: readonly PositionClassement[], initiatives: readonly InitiativeClassable[], portefeuille: string): ErreurClassement | null => {
  if (propose.length === 0) return 'classement_vide'
  const ids = new Set<string>()
  const rangs = new Set<number>()
  for (const p of propose) {
    if (ids.has(p.id)) return 'initiative_en_double'
    ids.add(p.id)
    const ini = initiatives.find((i) => i.id === p.id)
    if (ini === undefined) return 'initiative_inconnue'
    if (ini.portefeuille !== portefeuille) return 'portefeuille_different'
    if (p.priorite === 'p1' && p.rang === null) return 'rang_manquant'
    if (p.priorite !== 'p1' && p.rang !== null) return 'rang_hors_p1'
    if (p.rang !== null) {
      if (rangs.has(p.rang)) return 'rang_en_double'
      rangs.add(p.rang)
    }
  }
  return null
}

export const NATURES_CHANGEMENT = ['classee', 'monte', 'descend', 'declassee', 'promue'] as const
export type NatureChangement = (typeof NATURES_CHANGEMENT)[number]

export type ChangementClassement = {
  readonly id: string
  readonly nature: NatureChangement
  readonly avant: { readonly priorite: Priorite; readonly rang: number | null }
  readonly apres: { readonly priorite: Priorite; readonly rang: number | null }
}

/** Ce que le classement proposé change par rapport à l'état en vigueur : seules les initiatives qui bougent y figurent. */
export const changementsClassement = (propose: readonly PositionClassement[], initiatives: readonly InitiativeClassable[]): readonly ChangementClassement[] => {
  const changements: ChangementClassement[] = []
  for (const p of propose) {
    const ini = initiatives.find((i) => i.id === p.id)
    if (ini === undefined) continue
    const avant = { priorite: ini.priorite, rang: ini.rang }
    const apres = { priorite: p.priorite, rang: p.rang }
    let nature: NatureChangement | null = null
    if (ini.priorite === 'p1' && p.priorite !== 'p1') nature = 'declassee'
    else if (ini.priorite !== 'p1' && p.priorite === 'p1') nature = 'promue'
    else if (p.priorite === 'p1') {
      if (ini.rang === null) nature = 'classee'
      else if (p.rang !== null && p.rang < ini.rang) nature = 'monte'
      else if (p.rang !== null && p.rang > ini.rang) nature = 'descend'
    } else if (ini.priorite !== p.priorite) nature = 'declassee'
    if (nature !== null) changements.push({ id: p.id, nature, avant, apres })
  }
  return changements
}

/** Alertes pendant le classement : une initiative classée avant l'un de ses prérequis ; deux P1 en conflit côte à côte sur la même période. */
export const ALERTES_CLASSEMENT = ['classee_avant_prerequis', 'conflit_cote_a_cote'] as const
export type AlerteClassementCode = (typeof ALERTES_CLASSEMENT)[number]
export type AlerteClassement = { readonly code: AlerteClassementCode; readonly id: string; readonly avec: string }

export type ContexteClassement = {
  /** Prérequis (initiatives dont dépend l'initiative) : cible des dépendances déclarées, résolue en initiative. */
  readonly prerequis: ReadonlyMap<string, readonly string[]>
  /** Paires d'initiatives dont la qualification d'adhérence est « conflit » (clé `clePaire`). */
  readonly conflits: ReadonlySet<string>
  /** Période de chaque initiative dans la composition affichée ; absente : non placée (jamais en conflit de période). */
  readonly periodes: ReadonlyMap<string, Periode>
}

const seChevauchent = (a: Periode, b: Periode): boolean => indexDe(a.debut) <= indexDe(b.fin) && indexDe(b.debut) <= indexDe(a.fin)

const clePaireInitiatives = (x: string, y: string): string => (comparerIds(x, y) <= 0 ? `${x}|${y}` : `${y}|${x}`)

export const alertesClassement = (ordre: readonly string[], contexte: ContexteClassement): readonly AlerteClassement[] => {
  const alertes: AlerteClassement[] = []
  ordre.forEach((id, i) => {
    for (const pre of contexte.prerequis.get(id) ?? []) {
      const j = ordre.indexOf(pre)
      if (j > i) alertes.push({ code: 'classee_avant_prerequis', id, avec: pre })
    }
    const suivant = ordre[i + 1]
    if (suivant === undefined) return
    const a = contexte.periodes.get(id)
    const b = contexte.periodes.get(suivant)
    if (contexte.conflits.has(clePaireInitiatives(id, suivant)) && a !== undefined && b !== undefined && seChevauchent(a, b)) alertes.push({ code: 'conflit_cote_a_cote', id, avec: suivant })
  })
  return alertes
}

export { clePaireInitiatives }

/** Effet d'un lien `priorise` accepté sur l'initiative visée : sa priorité, et son rang (seulement pour une P1). */
export const effetPriorise = (lien: { readonly priorite: Priorite; readonly rang: number | null }): { readonly priorite: Priorite; readonly rang: number | null } => ({
  priorite: lien.priorite,
  rang: lien.priorite === 'p1' ? lien.rang : null,
})
