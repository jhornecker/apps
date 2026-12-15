import { z } from 'zod'

/**
 * Priorité P1 à P3, plafond de P1 et WSJF : fonctions **pures et déterministes**, sans lecture ni écriture. Le rang, le classement des P1 et la
 * décision de priorisation sont retirés par UX-E12-L4 ; le plafond de P1 lève une alerte, il n'interdit rien.
 */

export const PRIORITES = ['p1', 'p2', 'p3'] as const
export const Priorite = z.enum(PRIORITES)
export type Priorite = z.infer<typeof Priorite>

/** Plafond de P1 quand ni le portefeuille ni le paramétrage global n'en fixent (spec : 10). */
export const PLAFOND_P1_PAR_DEFAUT = 10

const FINAUX: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

export type InitiativeClassable = {
  readonly id: string
  readonly portefeuille: string | null
  readonly statut: string
  readonly priorite: Priorite
}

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

/** Axes de valeur sans note (les quatre sont exigés pour franchir la porte B) : le message de blocage les nomme. */
export const axesValeurManquants = (w: Wsjf | null): (typeof AXES_VALEUR)[number][] => AXES_VALEUR.filter((a) => (w?.[a] ?? null) === null)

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
