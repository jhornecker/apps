import { distanceEdition, err, familleListe, FONCTIONS_TRANSVERSES_PAR_DEFAUT, NatureRun, DebutRun, ok, type AmbiguiteSaisie, type ChampSaisie, type FamilleListe, type Result, type SignalSaisie, type ValeurNormalisee } from '@cadre/domaine'
import { rapprocher, type CandidatValeur } from '../correspondance.ts'
import { AMBIGUITES, libelleValeur, synonymesDe } from '../modele/libelles-modele.ts'
import { comparable } from './comparable.ts'
import type { ValeurSaisie } from './valeur-saisie.ts'

export { comparable }

/**
 * Traduction **pure** du langage courant vers les valeurs de Cadre (UX-E13-L1, RG-MOD-04) : « 1 », « P1 », « haute » → `p1` ; « 500 k »,
 * « 1,2 M€ », « 50 000 € » → euros entiers ; « T3 27 », « 3e trimestre 2027 », « 2027-T3 » → `2027-T3`. Le code ne devine jamais : une valeur
 * qui n'est ni un code, ni un libellé, ni un synonyme admis est refusée avec les codes proches.
 */

export type RefusValeur =
  /** `famille` : la liste dont la valeur est inconnue (UX-E13-L2, RG-COR-01) ; `null` : pas une liste de premier niveau (un élément de sous-enveloppe, de run). */
  | { readonly code: 'valeur_inconnue'; readonly proches: readonly string[]; readonly famille: FamilleListe | null }
  | { readonly code: 'montant_illisible' }
  | { readonly code: 'trimestre_illisible' }
  | { readonly code: 'valeur_invalide' }
  | { readonly code: 'hors_echelle' }
  | { readonly code: 'precision_requise'; readonly ambiguite: AmbiguiteSaisie; readonly choix: readonly { readonly code: string; readonly libelle: string }[] }

export type OptionsNormalisation = {
  /** Valeurs d'une liste paramétrable (portefeuilles, origines), lues au paramétrage. */
  readonly valeursParametre: readonly { readonly code: string; readonly libelle: string }[]
  /** Statuts atteignables par l'utilisateur sur l'objet (genre `statut`). */
  readonly valeursStatut?: readonly string[] | undefined
  /** Mode demandé pour des sous-enveloppes ; absent : le code demande si l'initiative a déjà un chiffrage. */
  readonly mode?: 'ajouter' | 'remplacer' | undefined
  /** L'initiative a déjà des sous-enveloppes. */
  readonly sousEnveloppesExistantes?: boolean | undefined
  /** Codes des fonctions transverses connues (exercice ouvert) ; absent : celles d'un nouvel exercice. */
  readonly fonctionsTransverses?: readonly string[] | undefined
}

export type Normalisee = { readonly valeur: ValeurNormalisee; readonly infos: readonly SignalSaisie[] }

type Candidat = CandidatValeur

/** Un code retenu ; `rapprochee` : l'écriture n'était pas celle d'un nom connu mais sa voisine (pluriel), ce que la carte dit (RG-COR-07). */
type Choisie = { readonly code: string; readonly rapprochee: boolean }

const choisirDetail = (brut: string, candidats: readonly Candidat[]): Result<Choisie, RefusValeur> => {
  const voulu = comparable(brut)
  if (voulu === '') return err({ code: 'valeur_inconnue', proches: candidats.slice(0, 3).map((c) => c.code), famille: null })
  const trouve = candidats.find((c) => c.noms.some((n) => comparable(n) === voulu))
  if (trouve !== undefined) return ok({ code: trouve.code, rapprochee: false })
  // Écriture voisine (RG-COR-07) : un seul candidat possible, sinon la valeur reste inconnue et le code pose la question.
  const voisin = rapprocher(brut, candidats)
  if (voisin !== undefined) return ok({ code: voisin, rapprochee: true })
  const proches = candidats
    .map((c) => ({ code: c.code, d: Math.min(...c.noms.map((n) => distanceEdition(voulu, comparable(n)))) }))
    .sort((a, b) => a.d - b.d || a.code.localeCompare(b.code))
    .slice(0, 3)
    .map((x) => x.code)
  return err({ code: 'valeur_inconnue', proches, famille: null })
}

const choisir = (brut: string, candidats: readonly Candidat[]): Result<string, RefusValeur> => {
  const r = choisirDetail(brut, candidats)
  return r.ok ? ok(r.valeur.code) : r
}

/** Choix d'une valeur de liste (premier niveau) : la famille de la liste est dite au refus, l'écriture voisine rapprochée est signalée. */
const choisirListe = (champ: ChampSaisie, brut: string, candidats: readonly Candidat[]): Result<Normalisee, RefusValeur> => {
  const r = choisirDetail(brut, candidats)
  if (!r.ok) return r.erreur.code === 'valeur_inconnue' ? err({ ...r.erreur, famille: familleListe(champ) }) : r
  const infos: SignalSaisie[] = r.valeur.rapprochee ? [{ code: 'valeur_rapprochee', parametres: { champ: champ.champ, brut: brut.trim().slice(0, 200), code: r.valeur.code } }] : []
  return ok({ valeur: r.valeur.code, infos })
}

export const candidatsCodes = (cle: string, codes: readonly string[]): readonly Candidat[] => codes.map((code) => ({ code, noms: [code, libelleValeur(code), ...synonymesDe(cle, code)] }))

/** Candidats d'une liste paramétrable (portefeuilles, origines) : le code et le libellé. */
export const candidatsParametre = (valeurs: readonly { readonly code: string; readonly libelle: string }[]): readonly Candidat[] => valeurs.map((v) => ({ code: v.code, noms: [v.code, v.libelle] }))

// --- Montants ---------------------------------------------------------------------------------------------------

/** « 500 k », « 500k€ », « 1,2 M€ », « 50 000 € », 50000 → euros entiers ; jamais une décimale d'euro devinée. */
export const lireMontant = (brut: string | number, signe: boolean): Result<number, RefusValeur> => {
  const illisible = err<RefusValeur>({ code: 'montant_illisible' })
  if (typeof brut === 'number') return Number.isInteger(brut) && (signe || brut >= 0) ? ok(brut) : illisible
  const texte = brut.toLowerCase().replaceAll(/[\s\u00a0\u202f]/g, '').replaceAll('€', '').replace(/(euros?|eur)$/, '')
  const m = /^(-?\d+(?:[.,]\d+)?)(k|m|md)?$/.exec(texte)
  if (m === null) return illisible
  const nombre = Number((m[1] ?? '').replace(',', '.'))
  const facteur = m[2] === 'k' ? 1000 : m[2] === 'm' ? 1_000_000 : m[2] === 'md' ? 1_000_000_000 : 1
  const euros = Math.round(nombre * facteur)
  if (Math.abs(nombre * facteur - euros) > 1e-6 || !Number.isFinite(euros)) return illisible
  return signe || euros >= 0 ? ok(euros) : illisible
}

// --- Trimestres et dates ---------------------------------------------------------------------------------------

const annee = (a: string): string => (a.length === 2 ? `20${a}` : a)

/** « T3 27 », « 3e trimestre 2027 », « 2027-T3 », « Q3 2027 » → `2027-T3`. */
export const lireTrimestre = (brut: string): Result<string, RefusValeur> => {
  const t = brut.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(/[-–/_.]+/g, ' ').replaceAll(/\s+/g, ' ').trim()
  const modeles: readonly [RegExp, (m: RegExpExecArray) => string | undefined][] = [
    [/^(\d{4}) [tq]([1-4])$/, (m) => `${m[1] ?? ''}-T${m[2] ?? ''}`],
    [/^[tq]([1-4]) (\d{4}|\d{2})$/, (m) => `${annee(m[2] ?? '')}-T${m[1] ?? ''}`],
    [/^([1-4]) ?(?:er|e|eme|ieme)? ?(?:trimestre|trim) (\d{4}|\d{2})$/, (m) => `${annee(m[2] ?? '')}-T${m[1] ?? ''}`],
    [/^trimestre ([1-4]) (\d{4}|\d{2})$/, (m) => `${annee(m[2] ?? '')}-T${m[1] ?? ''}`],
  ]
  for (const [motif, fabrique] of modeles) {
    const m = motif.exec(t)
    const lu = m === null ? undefined : fabrique(m)
    if (lu !== undefined) return ok(lu)
  }
  return err({ code: 'trimestre_illisible' })
}

const lireDate = (brut: string): Result<string, RefusValeur> => {
  const t = brut.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
  const fr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t)
  const [a, m, j] = iso !== null ? [iso[1], iso[2], iso[3]] : fr !== null ? [fr[3], (fr[2] ?? '').padStart(2, '0'), (fr[1] ?? '').padStart(2, '0')] : [undefined, undefined, undefined]
  if (a === undefined || m === undefined || j === undefined) return err({ code: 'valeur_invalide' })
  const d = new Date(`${a}-${m}-${j}T00:00:00.000Z`)
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== `${a}-${m}-${j}` ? err({ code: 'valeur_invalide' }) : ok(`${a}-${m}-${j}`)
}

// --- Notes ------------------------------------------------------------------------------------------------------

const entier = (brut: ValeurSaisie): number | undefined => {
  if (typeof brut === 'number') return brut
  if (typeof brut === 'string' && /^\s*-?\d+(?:[.,]\d+)?\s*$/.test(brut)) return Number(brut.replace(',', '.'))
  return undefined
}

const ECHELLE_VALEUR_NOTES: readonly number[] = [1, 2, 3, 4, 5]
const ECHELLE_TAILLE_NOTES: readonly number[] = [1, 2, 3, 5, 8]

// --- Structures --------------------------------------------------------------------------------------------------

type Objet = Readonly<Record<string, unknown>>
const estObjet = (v: unknown): v is Objet => typeof v === 'object' && v !== null && !Array.isArray(v)

const precision = (ambiguite: AmbiguiteSaisie): RefusValeur => ({ code: 'precision_requise', ambiguite, choix: AMBIGUITES[ambiguite].choix })

type LigneSousEnveloppe = { montant: number; nature: 'capex' | 'opex'; source: 'interne' | 'externe'; libelle: string | null }

const normaliserLigneSousEnveloppe = (l: unknown): Result<LigneSousEnveloppe, RefusValeur> => {
  if (!estObjet(l)) return err({ code: 'valeur_invalide' })
  const montant = l['montant']
  if (typeof montant !== 'string' && typeof montant !== 'number') return err({ code: 'montant_illisible' })
  const m = lireMontant(montant, false)
  if (!m.ok) return m
  // Ni la nature ni la source ne se devinent : capex ou opex, interne (régie) ou externe (forfait) — RG-MOD-05.
  const nature = l['nature']
  if (typeof nature !== 'string') return err(precision('nature_sous_enveloppe'))
  const n = choisir(nature, candidatsCodes('natureSousEnveloppe', ['capex', 'opex']))
  if (!n.ok) return n
  const source = l['source']
  if (typeof source !== 'string') return err(precision('source_sous_enveloppe'))
  const s = choisir(source, candidatsCodes('sourceSousEnveloppe', ['interne', 'externe']))
  if (!s.ok) return s
  const libelle = l['libelle']
  return ok({
    montant: m.valeur, nature: n.valeur === 'opex' ? 'opex' : 'capex', source: s.valeur === 'externe' ? 'externe' : 'interne',
    libelle: typeof libelle === 'string' && libelle.trim() !== '' ? libelle.trim().slice(0, 120) : null,
  })
}

const normaliserSousEnveloppes = (brut: ValeurSaisie, opt: OptionsNormalisation): Result<Normalisee, RefusValeur> => {
  if (!Array.isArray(brut)) return err({ code: 'valeur_invalide' })
  const lignes: LigneSousEnveloppe[] = []
  for (const l of brut) {
    const ligne = normaliserLigneSousEnveloppe(l)
    if (!ligne.ok) return ligne
    lignes.push(ligne.valeur)
  }
  // Vider le chiffrage (`[]`) est sans ambiguïté ; ajouter ou remplacer se demande seulement si une ligne arrive sur un chiffrage existant.
  if (lignes.length > 0 && opt.sousEnveloppesExistantes === true && opt.mode === undefined) return err(precision('ajout_ou_remplacement'))
  return ok({ valeur: { mode: lignes.length === 0 || opt.sousEnveloppesExistantes !== true ? 'remplacer' : (opt.mode ?? 'remplacer'), lignes }, infos: [] })
}

const normaliserRun = (champ: ChampSaisie, brut: ValeurSaisie): Result<Normalisee, RefusValeur> => {
  if (brut === null) return ok({ valeur: null, infos: [] })
  if (!estObjet(brut)) return err({ code: 'valeur_invalide' })
  const annuel = brut['annuel']
  if (typeof annuel !== 'string' && typeof annuel !== 'number') return err({ code: 'montant_illisible' })
  const m = lireMontant(annuel, true)
  if (!m.ok) return m
  const defauts: string[] = []
  let nature: string = 'autre'
  if (typeof brut['nature'] === 'string') {
    const n = choisir(brut['nature'], candidatsCodes('natureRun', [...NatureRun.options]))
    if (!n.ok) return n
    nature = n.valeur
  } else defauts.push('nature')
  let debut: string = 'livraison'
  if (typeof brut['debut'] === 'string') {
    const d = choisir(brut['debut'], candidatsCodes('debutRun', [...DebutRun.options]))
    if (!d.ok) return d
    debut = d.valeur
  } else defauts.push('debut')
  // A3 (rejeu 19/12) : le signal dit quelles valeurs ont été posées (nature « autre » = sans nature précise) et comment les changer.
  const infos: SignalSaisie[] = defauts.length === 0 ? [] : [{ code: 'run_valeurs_par_defaut', parametres: { champ: champ.champ, nature: nature, debut: debut } }]
  const valeur = { annuel: m.valeur, nature: NatureRun.parse(nature), debut: DebutRun.parse(debut) }
  return ok({ valeur, infos })
}

/** « 5 % », « 5,5 », 5 → 5 ; entre 0 et 100, deux décimales au plus. */
const lirePourcentage = (brut: string | number): Result<number, RefusValeur> => {
  const n = typeof brut === 'number' ? brut : Number(brut.replaceAll(/[\s\u00a0\u202f%]/g, '').replace(',', '.'))
  if (!Number.isFinite(n) || (typeof brut === 'string' && brut.trim() === '')) return err({ code: 'valeur_invalide' })
  return n < 0 || n > 100 ? err({ code: 'hors_echelle' }) : ok(Math.round(n * 100) / 100)
}

/** Pourcentages transverses : une ligne par fonction (code ou libellé, jamais devinée) ; nul revient au taux de l'exercice. */
const normaliserPourcentages = (brut: ValeurSaisie, opt: OptionsNormalisation): Result<Normalisee, RefusValeur> => {
  if (!Array.isArray(brut)) return err({ code: 'valeur_invalide' })
  const codes = opt.fonctionsTransverses ?? FONCTIONS_TRANSVERSES_PAR_DEFAUT.map((f) => f.code)
  const lignes = new Map<string, number | null>()
  for (const l of brut as readonly unknown[]) {
    if (!estObjet(l) || typeof l['fonction'] !== 'string') return err({ code: 'valeur_invalide' })
    const f = choisir(l['fonction'], candidatsCodes('fonctionTransverse', codes))
    if (!f.ok) return f
    const pct = l['pourcentage']
    if (pct === null || pct === undefined) { lignes.set(f.valeur, null); continue }
    if (typeof pct !== 'string' && typeof pct !== 'number') return err({ code: 'valeur_invalide' })
    const p = lirePourcentage(pct)
    if (!p.ok) return p
    lignes.set(f.valeur, p.valeur)
  }
  return lignes.size === 0 ? err({ code: 'valeur_invalide' }) : ok({ valeur: [...lignes].map(([code, pourcentage]) => ({ code, pourcentage })), infos: [] })
}

/** Répartition du prévu par trimestre (modulation) : « T2 2027 » → `2027-T2`, « 1 365 k€ » → euros entiers ; nul revient au prévu d'origine. */
const normaliserRepartition = (brut: ValeurSaisie): Result<Normalisee, RefusValeur> => {
  if (!Array.isArray(brut)) return err({ code: 'valeur_invalide' })
  const lignes = new Map<string, number | null>()
  for (const l of brut as readonly unknown[]) {
    if (!estObjet(l) || typeof l['trimestre'] !== 'string') return err({ code: 'trimestre_illisible' })
    const t = lireTrimestre(l['trimestre'])
    if (!t.ok) return t
    const m = l['montant']
    if (m === null || m === undefined) { lignes.set(t.valeur, null); continue }
    if (typeof m !== 'string' && typeof m !== 'number') return err({ code: 'montant_illisible' })
    const e = lireMontant(m, false)
    if (!e.ok) return e
    lignes.set(t.valeur, e.valeur)
  }
  if (lignes.size === 0) return err({ code: 'valeur_invalide' })
  const valeur = [...lignes].sort((a, b) => a[0].localeCompare(b[0])).map(([trimestre, montant]) => ({ trimestre: trimestre as `${number}-T${1 | 2 | 3 | 4}`, montant }))
  return ok({ valeur, infos: [] })
}

/** Découpe « a, b ; c » en liste (une liste de textes dite en une phrase) ; 30 éléments et 2000 caractères au plus. */
const liste = (brut: ValeurSaisie): Result<string[], RefusValeur> => {
  const elements = Array.isArray(brut) ? brut : typeof brut === 'string' ? brut.split(/[,;\n]/) : undefined
  if (elements === undefined) return err({ code: 'valeur_invalide' })
  const textes: string[] = []
  for (const e of elements) {
    if (typeof e !== 'string') return err({ code: 'valeur_invalide' })
    const t = e.trim()
    if (t !== '') textes.push(t)
  }
  return textes.length > 30 || textes.some((t) => t.length > 2000) ? err({ code: 'valeur_invalide' }) : ok(textes)
}

/** Champs dont la valeur ne s'efface pas (elle est obligatoire dans le schéma de l'objet). */
const REQUIS: ReadonlySet<string> = new Set(['titre', 'priorite'])

type Gestionnaire = (champ: ChampSaisie, brut: Exclude<ValeurSaisie, null>, opt: OptionsNormalisation) => Result<Normalisee, RefusValeur>

const simple = (valeur: ValeurNormalisee): Result<Normalisee, RefusValeur> => ok({ valeur, infos: [] })
const invalide = (): Result<Normalisee, RefusValeur> => err({ code: 'valeur_invalide' })

const normaliserTexte: Gestionnaire = (champ, brut) => {
  if (typeof brut !== 'string') return invalide()
  const t = brut.trim()
  return (t === '' && REQUIS.has(champ.champ)) || t.length > 20_000 ? invalide() : simple(t)
}

const normaliserNaturesValeur = (champ: ChampSaisie, brut: readonly unknown[]): Result<Normalisee, RefusValeur> => {
  const codes: string[] = []
  for (const e of brut) {
    if (typeof e !== 'string') return invalide()
    const c = choisir(e, candidatsCodes(champ.champ, champ.valeurs ?? []))
    if (!c.ok) return c
    codes.push(c.valeur)
  }
  return simple([...new Set(codes)])
}

const normaliserCode: Gestionnaire = (champ, brut) => {
  if (champ.champ === 'natureValeur' && Array.isArray(brut)) return normaliserNaturesValeur(champ, brut)
  if (typeof brut !== 'string' && typeof brut !== 'number') return invalide()
  return choisirListe(champ, String(brut), candidatsCodes(champ.champ, champ.valeurs ?? []))
}

const normaliserCodeParametre: Gestionnaire = (champ, brut, opt) => (typeof brut === 'string' ? choisirListe(champ, brut, candidatsParametre(opt.valeursParametre)) : invalide())

const normaliserStatut: Gestionnaire = (champ, brut, opt) => (typeof brut === 'string' ? choisirListe(champ, brut, candidatsCodes('statut', opt.valeursStatut ?? [])) : invalide())

const normaliserNombre: Gestionnaire = (_champ, brut) => {
  const n = entier(brut)
  return n === undefined || !Number.isFinite(n) ? invalide() : simple(n)
}

/** Lots du planning : titre non vide et durée en trimestres (entier) ; une durée illisible est refusée, jamais devinée. */
const normaliserLots: Gestionnaire = (_champ, brut) => {
  if (!Array.isArray(brut) || brut.length === 0) return invalide()
  const lots: { titre: string; dureeTrimestres: number | null }[] = []
  for (const l of brut as unknown[]) {
    if (!estObjet(l) || typeof l['titre'] !== 'string' || l['titre'].trim() === '') return invalide()
    const d = l['dureeTrimestres']
    const duree = d === undefined || d === null ? null : entier(d as string | number)
    if (duree === undefined || (duree !== null && (!Number.isInteger(duree) || duree < 1 || duree > 40))) return invalide()
    lots.push({ titre: l['titre'].trim(), dureeTrimestres: duree })
  }
  return simple(lots)
}

const normaliserMontant: Gestionnaire = (_champ, brut) => {
  if (typeof brut !== 'string' && typeof brut !== 'number') return err({ code: 'montant_illisible' })
  const m = lireMontant(brut, false)
  return m.ok ? simple(m.valeur) : m
}

/** H2 (rejeu 19/12) : un libellé qualitatif sur 1-5 se traduit — moyenne = 3 ; faible (1-2) et forte (4-5) posent la question, jamais « illisible ». */
const noteQualitative = (champ: ChampSaisie, brut: ValeurSaisie): Result<Normalisee, RefusValeur> | undefined => {
  if (champ.genre !== 'note_valeur' || typeof brut !== 'string') return undefined
  const mot = brut.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(/[^a-z]+/g, ' ').trim()
  if (['moyenne', 'moyen', 'modere', 'moderee', 'normale', 'normal'].includes(mot)) return simple(3)
  if (['faible', 'basse', 'bas', 'peu', 'limitee'].includes(mot)) return err(precision('note_faible'))
  if (['forte', 'fort', 'haute', 'haut', 'elevee', 'eleve', 'importante'].includes(mot)) return err(precision('note_forte'))
  return undefined
}

const normaliserNote: Gestionnaire = (champ, brut) => {
  const q = noteQualitative(champ, brut)
  if (q !== undefined) return q
  const n = entier(brut)
  if (n === undefined) return invalide()
  return (champ.genre === 'note_valeur' ? ECHELLE_VALEUR_NOTES : ECHELLE_TAILLE_NOTES).includes(n) ? simple(n) : err({ code: 'hors_echelle' })
}

const normaliserTrimestre: Gestionnaire = (_champ, brut) => {
  if (typeof brut !== 'string') return err({ code: 'trimestre_illisible' })
  const t = lireTrimestre(brut)
  return t.ok ? simple(t.valeur) : t
}

const normaliserDate: Gestionnaire = (_champ, brut) => {
  if (typeof brut !== 'string') return invalide()
  const d = lireDate(brut)
  return d.ok ? simple(d.valeur) : d
}

const normaliserListeTextes: Gestionnaire = (_champ, brut) => {
  const l = liste(brut)
  return l.ok ? simple(l.valeur) : l
}

const PAR_GENRE: Readonly<Record<ChampSaisie['genre'], Gestionnaire>> = {
  texte: normaliserTexte,
  texte_long: normaliserTexte,
  code: normaliserCode,
  code_parametre: normaliserCodeParametre,
  statut: normaliserStatut,
  nombre: normaliserNombre,
  montant: normaliserMontant,
  note_valeur: normaliserNote,
  note_taille: normaliserNote,
  trimestre: normaliserTrimestre,
  date: normaliserDate,
  liste_textes: normaliserListeTextes,
  sous_enveloppes: (_champ, brut, opt) => normaliserSousEnveloppes(brut, opt),
  run: (champ, brut) => normaliserRun(champ, brut),
  lots: normaliserLots,
  reference: invalide,
  pourcentages: (_champ, brut, opt) => normaliserPourcentages(brut, opt),
  repartition: (_champ, brut) => normaliserRepartition(brut),
}

/** Effacer une valeur (`null`) : refusé pour un champ requis ou un statut ; `[]` pour les sous-enveloppes. */
const effacer = (champ: ChampSaisie): Result<Normalisee, RefusValeur> => {
  if (champ.genre === 'sous_enveloppes') return simple({ mode: 'remplacer', lignes: [] })
  return REQUIS.has(champ.champ) || champ.genre === 'statut' ? invalide() : simple(null)
}

/**
 * Normalise la valeur dite par l'utilisateur pour un champ du catalogue. `null` efface (sauf champ requis). Le résultat est ce que la
 * confirmation rejoue : codes, euros entiers, trimestres, jamais le texte brut de la demande.
 */
export const normaliserValeur = (champ: ChampSaisie, brut: ValeurSaisie, opt: OptionsNormalisation): Result<Normalisee, RefusValeur> =>
  brut === null ? effacer(champ) : PAR_GENRE[champ.genre](champ, brut, opt)
