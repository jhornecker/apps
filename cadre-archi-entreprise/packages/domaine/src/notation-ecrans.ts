import { z } from 'zod'
import { ModeNote, NoteSurCinq, type NoteRetenue, type PrioriteRefonte } from './notation-champs.ts'

// Petites règles des écrans de la notation (UX-E10-L4, LLD docs/lld/UX-E10-F09.md) : fonctions pures, pour que le front n'en calcule aucune.

/** Option d'un sélecteur de note retenue (N9-6) : « = proposée (n) », « forcée à n » ou « n » saisie à la main. */
export const OptionRetenue = z.strictObject({ valeur: z.enum(['proposee', '1', '2', '3', '4', '5']), note: NoteSurCinq, mode: ModeNote })
export type OptionRetenue = z.infer<typeof OptionRetenue>
export const ChoixRetenue = z.strictObject({ mode: ModeNote, note: NoteSurCinq })
export type ChoixRetenue = z.infer<typeof ChoixRetenue>

const NOTES = [1, 2, 3, 4, 5] as const
const valeurNote = (n: number): OptionRetenue['valeur'] => String(n) as OptionRetenue['valeur']

/** Options de retenue d'un axe (N9-6) : avec une proposée, elle d'abord puis les autres notes forcées ; sans proposée, cinq notes manuelles. */
export const optionsRetenue = (proposee: number | null): OptionRetenue[] =>
  proposee === null
    ? NOTES.map((note) => ({ valeur: valeurNote(note), note, mode: 'manuelle' as const }))
    : [{ valeur: 'proposee', note: proposee, mode: 'proposee' }, ...NOTES.filter((n) => n !== proposee).map((note) => ({ valeur: valeurNote(note), note, mode: 'forcee' as const }))]

/** Option choisie → note et mode à retenir ; une note égale à la proposée vaut « = proposée ». `null` : rien à retenir (vide ou inconnue). */
export const resoudreChoix = (valeur: string | null | undefined, proposee: number | null): ChoixRetenue | null => {
  if (valeur === null || valeur === undefined || valeur === '') return null
  const options = optionsRetenue(proposee)
  const trouvee = valeur === 'proposee' ? options.find((o) => o.valeur === 'proposee') : options.find((o) => o.note === Number(valeur))
  return trouvee === undefined ? null : { mode: trouvee.mode, note: trouvee.note }
}

/** Valeur initiale du sélecteur depuis l'état lu : `proposee` en mode proposé, la note sinon, rien si l'axe n'est pas noté. */
export const choixCourant = (retenue: number | null, mode: NoteRetenue['mode'] | null): string | null => {
  if (retenue === null) return null
  return mode === 'proposee' ? 'proposee' : String(retenue)
}

// --- Carte TIME (maquette 02) ---

/** Rayon d'une bulle (N9-8), en unités du SVG de la carte (viewBox 780 × 560) ; `null` : utilisateurs inconnus. */
export const rayonBulle = (utilisateurs: number | null): number | null =>
  utilisateurs === null ? null : Math.round(Math.max(8, Math.sqrt(utilisateurs) * 0.55) * 10) / 10
export const LEGENDE_TAILLES = [100, 1000, 3000] as const

export const TrancheFin = z.enum(['proche', 'moyenne', 'lointaine', 'sans_objet'])
export type TrancheFin = z.infer<typeof TrancheFin>

/** Bornes d'année des tranches (N9-9) : proche jusqu'à l'année suivante, moyenne jusqu'à trois ans, lointaine au-delà. */
export const bornesTranches = (aujourdhui: string): { code: TrancheFin; de: number | null; a: number | null }[] => {
  const annee = Number(aujourdhui.slice(0, 4))
  return [
    { code: 'proche', de: null, a: annee + 1 },
    { code: 'moyenne', de: annee + 2, a: annee + 3 },
    { code: 'lointaine', de: annee + 4, a: null },
    { code: 'sans_objet', de: null, a: null },
  ]
}

/** Tranche de fin de support d'une application : par l'année de la fin retenue ; fin atteinte sans date : proche ; aucune fin : sans objet. */
export const trancheFin = (fin: { readonly le: string | null; readonly atteinte: boolean } | null, aujourdhui: string): TrancheFin => {
  if (fin === null) return 'sans_objet'
  if (fin.atteinte) return 'proche'
  if (fin.le === null) return 'sans_objet'
  const ecart = Number(fin.le.slice(0, 4)) - Number(aujourdhui.slice(0, 4))
  if (ecart <= 1) return 'proche'
  return ecart <= 3 ? 'moyenne' : 'lointaine'
}

// --- Tri du parc (N9-5) ---

export const CleTriParc = z.enum(['application', 'criticite', 'utilisateurs', 'sante', 'adequation', 'time', 'priorite', 'etat'])
export type CleTriParc = z.infer<typeof CleTriParc>
export const SensTri = z.enum(['asc', 'desc'])
export type SensTri = z.infer<typeof SensTri>

export type LigneTriable = {
  readonly application: string
  readonly criticite: 'basse' | 'moyenne' | 'haute'
  readonly utilisateurs: number | null
  readonly sante: number | null
  readonly adequation: number | null
  readonly time: string | null
  readonly priorite: PrioriteRefonte | null
  readonly aRevoir: boolean
}

const RANGS: Record<string, number> = { basse: 1, moyenne: 2, haute: 3 }
const valeurTri = (l: LigneTriable, cle: CleTriParc): number | string | null => {
  switch (cle) {
    case 'application': return l.application
    case 'criticite': return RANGS[l.criticite] ?? null
    case 'utilisateurs': return l.utilisateurs
    case 'sante': return l.sante
    case 'adequation': return l.adequation
    case 'time': return l.time
    case 'priorite': return l.priorite === null ? null : (RANGS[l.priorite] ?? null)
    case 'etat': return l.aRevoir ? 1 : 0
  }
}

/** Comparateur d'une colonne : valeur vide toujours en bas, puis l'ID pour départager. */
export const comparerLignesParc = (cle: CleTriParc, sens: SensTri) => (a: LigneTriable, b: LigneTriable): number => {
  const x = valeurTri(a, cle)
  const y = valeurTri(b, cle)
  if (x !== y) {
    if (x === null) return 1
    if (y === null) return -1
    const c = x < y ? -1 : 1
    return sens === 'asc' ? c : -c
  }
  return a.application.localeCompare(b.application)
}

// --- Signal de fin de support à l'écran (audit L4, M3) ---

/** Mois entiers d'une date à une autre (`de` ≤ `a`) : « dans 4 mois » ; 0 sous un mois. */
export const moisJusqua = (de: string, a: string): number => {
  const [ad, md, jd] = de.split('-').map(Number)
  const [aa, ma, ja] = a.split('-').map(Number)
  const mois = ((aa ?? 0) - (ad ?? 0)) * 12 + ((ma ?? 0) - (md ?? 0)) - ((ja ?? 0) < (jd ?? 0) ? 1 : 0)
  return Math.max(0, mois)
}
