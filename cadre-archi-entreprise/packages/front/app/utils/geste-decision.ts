import type { BarreCalendrierApi, CelluleEffetApi, OptionGesteApi, ValeursCelluleApi } from '~/api/instances.types'

/**
 * Le geste de décision (UX-E29) : MISE EN FORME seulement. Le serveur calcule les options, leurs effets, le calendrier, le dossier et les droits
 * (`GET decisions/:id/geste`) ; ici on met en mots (i18n) et en géométrie ce qu'il a servi. Aucune règle de gestion.
 */
/** Clé de la colonne « Aujourd'hui » dans les valeurs d'un critère (même clé que le serveur) et longueur maximale d'une valeur. */
export const CLE_AUJOURDHUI = 'AUJ'
export const VALEUR_CRITERE_MAX = 600
export const LIGNES_EFFET = ['calendrier_a', 'calendrier_b', 'budget', 'portefeuille', 'equipe', 'dependance', 'accepte'] as const
export type LigneEffet = (typeof LIGNES_EFFET)[number]
export type TonEffet = 'neutre' | 'bien' | 'mal'
export type TraducteurCellule = (cle: string, valeurs: Record<string, string | number>) => string

/** « 2027-T2 » est dit « T2 2027 » partout où un trimestre s'affiche. */
export const trimestresLisibles = (texte: string): string => texte.replace(/(\d{4})-T([1-4])/g, 'T$2 $1')

/** Cellule servie, en texte : `geste_decision.cellule.<code>` et sa précision `geste_decision.precision.<code>` ; les montants en euros sont dits en k€. */
export const texteCellule = (c: CelluleEffetApi, t: TraducteurCellule): { texte: string; precision: string | null; ton: TonEffet } => {
  const mise = (v: ValeursCelluleApi): Record<string, string | number> => Object.fromEntries(
    Object.entries(v).filter((e): e is [string, string | number] => e[1] !== null).map(([k, x]) => [k, k === 'montant' && typeof x === 'number' ? Math.round(x / 1000) : typeof x === 'string' ? trimestresLisibles(x) : x]),
  )
  return { texte: t(`geste_decision.cellule.${c.code}`, mise(c.valeurs)), precision: c.precision === undefined ? null : t(`geste_decision.precision.${c.precision.code}`, mise(c.precision.valeurs)), ton: c.ton }
}

/** Index d'un trimestre `AAAA-Tn` (4 par an). */
const indexTrimestre = (q: string): number => { const m = /^(\d{4})-T([1-4])$/.exec(q); return m === null ? 0 : Number(m[1]) * 4 + Number(m[2]) - 1 }
const libelleTrimestre = (i: number): string => `T${String((i % 4) + 1)} ${String(Math.floor(i / 4))}`

export type BarreFrise = { cle: 'a' | 'b'; debut: number; fin: number; abandonnee: boolean }
export type Frise = { colonnes: readonly string[]; aujourdhui: readonly BarreFrise[]; avec: readonly BarreFrise[] }

/** Huit trimestres à partir du premier début servi ; la barre « a » est celle de l'initiative de l'option, « b » la première autre (prérequis). */
export const friseDe = (aujourdhui: readonly BarreCalendrierApi[], option: OptionGesteApi | null, initiativeA: string | undefined): Frise => {
  const toutes = [...aujourdhui, ...(option?.calendrier ?? [])].flatMap((b) => (b.debut === null ? [] : [indexTrimestre(b.debut)]))
  const origine = toutes.length === 0 ? 0 : Math.min(...toutes)
  const colonnes = Array.from({ length: 8 }, (_, i) => libelleTrimestre(origine + i))
  const vers = (liste: readonly BarreCalendrierApi[]): BarreFrise[] => liste.flatMap((b) => {
    if (b.debut === null || b.fin === null) return []
    const debut = Math.max(0, Math.min(7, indexTrimestre(b.debut) - origine))
    const fin = Math.max(debut, Math.min(7, indexTrimestre(b.fin) - origine))
    return [{ cle: b.initiative === initiativeA ? 'a' as const : 'b' as const, debut, fin, abandonnee: b.abandonnee }]
  })
  return { colonnes, aujourdhui: vers(aujourdhui), avec: vers(option?.calendrier ?? []) }
}

const iso = (d: Date): string => d.toISOString().slice(0, 10)
/** Ajoute des jours à une date ISO (affichage d'un délai proposé). */
export const ajouterJours = (de: Date, jours: number): string => iso(new Date(de.getTime() + jours * 86_400_000))

/** Identifiant d'annuaire rendu lisible quand le nom n'est pas servi (`k.leroy` → « K. Leroy »). */
export const nomLisible = (id: string): string => id.split('.').map((m, i, a) => (i < a.length - 1 ? `${m.charAt(0).toUpperCase()}.` : m.charAt(0).toUpperCase() + m.slice(1))).join(' ')

/** Le décideur d'une décision, par son nom : celui de l'annuaire quand il est servi, sinon l'identifiant lisible (`c.bernard` → « C. Bernard »). */
export const nomDecideur = (p: unknown, noms: Readonly<Record<string, { readonly nom: string }>> | undefined): string => {
  const id = typeof p === 'string' ? p : typeof p === 'object' && p !== null && typeof (p as { annuaire?: unknown }).annuaire === 'string' ? (p as { annuaire: string }).annuaire : ''
  if (id === '') return ''
  const nom = noms?.[id]?.nom
  return nom ?? (/^[a-z]+(\.[a-z]+)+$/.test(id) ? nomLisible(id) : id)
}

/**
 * Options écrites à la main dans la description (« Options : A, B, C », « Option 1 : … » ou une liste à puces sous « Options »).
 * Lecture seulement : rien n'est écrit tant que la personne ne clique pas sur « Reprendre ». 2 à 8 options, 120 caractères au plus chacune.
 */
export const optionsDeLaDescription = (corps: string): string[] => {
  const nettoyer = (s: string): string => s.replace(/^\s*(?:[-*•]|\d+[.)]|[A-Za-z][.)])\s+/, '').replace(/[*_`]/g, '').replace(/[.;\s]+$/, '').trim()
  const lignes = corps.split(/\r?\n/)
  const i = lignes.findIndex((l) => /^\s*(?:[-*•]\s*)?(?:#{1,6}\s*)?\**options?\**\s*(?:\d+\s*)?:?\**\s*(.*)$/i.test(l) && /^\s*(?:[-*•]\s*)?(?:#{1,6}\s*)?\**options\**\s*:?\**/i.test(l))
  let brut: string[] = []
  if (i >= 0) {
    const reste = (lignes[i] ?? '').replace(/^\s*(?:[-*•]\s*)?(?:#{1,6}\s*)?\**options\**\s*:?\**\s*/i, '')
    if (reste.trim() !== '') brut = reste.split(/\s*(?:;|,|\s+ou\s+|\s+\/\s+)\s*/i)
    else {
      for (const l of lignes.slice(i + 1)) {
        if (/^\s*(?:[-*•]|\d+[.)]|[A-Za-z][.)])\s+\S/.test(l)) brut.push(l)
        else if (l.trim() === '' && brut.length === 0) continue
        else break
      }
    }
  } else {
    brut = lignes.filter((l) => /^\s*options?\s+(?:\d+|[A-Za-z])\s*[:.)-]\s*\S/i.test(l)).map((l) => l.replace(/^\s*options?\s+(?:\d+|[A-Za-z])\s*[:.)-]\s*/i, ''))
  }
  const liste = brut.map(nettoyer).filter((x) => x !== '' && x.length <= 120)
  return liste.length >= 2 && liste.length <= 8 ? [...new Set(liste)] : []
}
