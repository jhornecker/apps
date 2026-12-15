import { z } from 'zod'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { comparerCodes, comparerIds } from './ordre-ids.ts'
import { ajouterJours, compareDatesIso, DateIso } from './temps.ts'
import { Personne } from './objets/commun.ts'
import type { Initiative } from './objets/initiative.ts'
import type { StatutIdee } from './objets/idee.ts'

// Rapprochement des idées et des initiatives en double (UX-E24, LLD docs/lld/rapprochement-doublons.md). Tout est pur : le code propose, l'humain décide.

// --- Paires décidées : `rapprochement/paires.json` (§ 2.1) ---

export const DecisionPaire = z.enum(['distinctes', 'liees', 'fusionnees'])
export type DecisionPaire = z.infer<typeof DecisionPaire>
export const PaireDecidee = z.strictObject({ decision: DecisionPaire, par: Personne, le: DateIso })
export type PaireDecidee = z.infer<typeof PaireDecidee>
/** Clé `A|B`, les deux ID de même type (idée ou initiative), le plus petit d'abord (`comparerIds`). */
export const ClePaire = z.string().regex(/^(IDE-\d{3,}\|IDE-\d{3,}|INI-\d{3,}\|INI-\d{3,})$/)
export type ClePaire = z.infer<typeof ClePaire>
export const PAIRES_MAX = 20000
export const PairesRapprochement = z.record(ClePaire, PaireDecidee).refine((r) => Object.keys(r).length <= PAIRES_MAX, { message: 'trop_de_paires' })
export type PairesRapprochement = z.infer<typeof PairesRapprochement>

const MOTIF_ID = /^(IDE|INI)-\d{3,}$/

/** Clé de la paire `(x, y)` : deux ID valides, distincts, de même type (`IDE-` ou `INI-`), le plus petit d'abord. */
export const clePaireRapprochement = (x: string, y: string): Result<ClePaire, ErreurMetier> => {
  const mx = MOTIF_ID.exec(x)
  const my = MOTIF_ID.exec(y)
  if (mx === null || my === null || mx[1] !== my[1]) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
  if (x === y) return err({ code: 'validation', chemin: 'id', detail: 'identiques' })
  const cle = comparerIds(x, y) <= 0 ? `${x}|${y}` : `${y}|${x}`
  const lue = ClePaire.safeParse(cle)
  return lue.success ? ok(lue.data) : err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
}

/** Les paires décidées, en ensemble de clés : ce que les calculs écartent. */
export const clesDecidees = (paires: PairesRapprochement): ReadonlySet<string> => new Set(Object.keys(paires))

// --- Mots (§ 3.1) ---

const MOTS_VIDES: ReadonlySet<string> = new Set(['dans', 'pour', 'avec', 'sans', 'cette', 'plus', 'tous', 'tout', 'aux', 'des', 'les', 'une', 'par', 'sur', 'entre', 'leurs', 'leur', 'chaque', 'unique', 'doublon'])
const sansAccent = (s: string): string => s.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase()
/** Racine d'un mot : pluriel `s` retiré, puis 6 premières lettres (« ruptures » et « rupture » se retrouvent). */
const racine = (mot: string): string => mot.replace(/s$/, '').slice(0, 6)

/** Racines des mots d'un texte : minuscules, sans accent, mots de plus de 3 lettres hors mots vides, sans doublon. */
export const motsDe = (texte: string): readonly string[] => {
  const mots = sansAccent(texte).split(/[^a-z0-9]+/).filter((m) => m.length > 3 && !MOTS_VIDES.has(m))
  return [...new Set(mots.map(racine))]
}

/** Mots du texte tels qu'écrits, par racine (pour l'affichage et le surlignage). */
export const motsLisibles = (texte: string): ReadonlyMap<string, string> => {
  const m = new Map<string, string>()
  for (const mot of texte.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    const sa = sansAccent(mot)
    if (sa.length > 3 && !MOTS_VIDES.has(sa) && !m.has(racine(sa))) m.set(racine(sa), mot)
  }
  return m
}

// --- Idées proches (§ 3.2) ---

export type IdeeSource = { readonly id?: string | undefined; readonly titre: string; readonly enjeux: readonly string[] }
export type IdeeCandidate = { readonly id: string; readonly titre: string; readonly statut: StatutIdee; readonly enjeux: readonly string[]; readonly votes: number }
export type Proximite = 'tres' | 'peu'
export type IdeeProche = { readonly id: string; readonly proximite: Proximite; readonly motsCommuns: readonly string[]; readonly enjeuxCommuns: readonly string[]; readonly votes: number }

/** Limites d'affichage : 3 au dépôt, 4 sur la fiche. */
export const LIMITE_PROCHES_DEPOT = 3
export const LIMITE_PROCHES_FICHE = 4

/**
 * Idées les plus proches d'une source : candidates **à l'étude** seulement (hors la source), paires déjà décidées retirées. Retenue si au moins deux mots communs,
 * ou un mot et un enjeu communs. Ordre : mots communs décroissants, soutiens décroissants, ID.
 */
export const ideesProches = (source: IdeeSource, candidates: readonly IdeeCandidate[], exclues: ReadonlySet<string>, limite: number): readonly IdeeProche[] => {
  const miens = motsDe(source.titre)
  const lisibles = motsLisibles(source.titre)
  const resultat: IdeeProche[] = []
  for (const c of candidates) {
    if (c.statut !== 'a_l_etude' || c.id === source.id) continue
    if (source.id !== undefined) {
      const cle = clePaireRapprochement(source.id, c.id)
      if (cle.ok && exclues.has(cle.valeur)) continue
    }
    const siens = new Set(motsDe(c.titre))
    const communs = miens.filter((m) => siens.has(m))
    const enjeuxCommuns = [...new Set(source.enjeux.filter((e) => c.enjeux.includes(e)))]
    if (!(communs.length >= 2 || (communs.length === 1 && enjeuxCommuns.length > 0))) continue
    resultat.push({ id: c.id, proximite: communs.length >= 2 ? 'tres' : 'peu', motsCommuns: communs.map((m) => lisibles.get(m) ?? m), enjeuxCommuns, votes: c.votes })
  }
  return resultat.toSorted((a, b) => b.motsCommuns.length - a.motsCommuns.length || b.votes - a.votes || comparerIds(a.id, b.id)).slice(0, limite)
}

// --- Couples d'initiatives (§ 3.3) ---

export const POIDS_DOUBLONS = { applications: 3, applicationEnPlus: 1, enjeu: 3, gap: 1, portefeuille: 1, sponsor: 1, mot: 1, motsMax: 1 } as const
/** Un couple est proposé à partir de ce score, et « très proche » à partir du second. Calés sur le jeu de la maquette (INI-020/021 `tres`, INI-022/023 `peu`). */
export const SEUIL_DOUBLON = 6
export const SEUIL_TRES_PROCHE = 8
export const COUPLES_MAX = 20

export const CODES_RAISON_DOUBLON = ['memes_applications', 'meme_enjeu', 'meme_gap', 'meme_portefeuille', 'meme_sponsor', 'mots_proches'] as const
export type CodeRaisonDoublon = (typeof CODES_RAISON_DOUBLON)[number]
export type RaisonDoublon = { readonly code: CodeRaisonDoublon; readonly elements: readonly string[] }
export type CoupleDoublon = { readonly cle: ClePaire; readonly a: string; readonly b: string; readonly proximite: Proximite; readonly score: number; readonly raisons: readonly RaisonDoublon[] }
export type ParametresDoublons = { readonly poids: typeof POIDS_DOUBLONS; readonly seuil: number; readonly seuilTresProche: number; readonly limite: number }
export const PARAMETRES_DOUBLONS: ParametresDoublons = { poids: POIDS_DOUBLONS, seuil: SEUIL_DOUBLON, seuilTresProche: SEUIL_TRES_PROCHE, limite: COUPLES_MAX }

export type InitiativeDoublon = Pick<Initiative, 'id' | 'titre' | 'statut' | 'portefeuille' | 'sponsor' | 'liens'> & { readonly lots: readonly { readonly statut: string; readonly liens: readonly { readonly type: string; readonly cible: string }[] }[] }

const cibles = (liens: readonly { readonly type: string; readonly cible: string }[], type: string): ReadonlySet<string> => new Set(liens.filter((l) => l.type === type).map((l) => l.cible))
const applicationsDe = (i: InitiativeDoublon): ReadonlySet<string> =>
  new Set([...cibles(i.liens, 'touche'), ...i.lots.filter((l) => l.statut !== 'abandonne').flatMap((l) => [...cibles(l.liens, 'touche')])])
const communsA = (x: ReadonlySet<string>, y: ReadonlySet<string>): string[] => [...x].filter((e) => y.has(e)).toSorted(comparerCodes)

/** Paires déjà reliées par une adhérence qualifiée autre que `doublon` (`voisinage`, `dependance`, `conflit`) : plus proposées. */
const pairesQualifiees = (initiatives: readonly InitiativeDoublon[]): ReadonlySet<string> =>
  new Set(initiatives.flatMap((i) => i.liens.flatMap((l) => {
    if (l.type !== 'adherence' || l.qualification === 'doublon') return []
    const cle = clePaireRapprochement(i.id, l.cible)
    return cle.ok ? [cle.valeur] : []
  })))

const raisonsDe = (a: InitiativeDoublon, b: InitiativeDoublon, p: ParametresDoublons): { score: number; raisons: RaisonDoublon[] } => {
  const raisons: RaisonDoublon[] = []
  let score = 0
  const apps = communsA(applicationsDe(a), applicationsDe(b))
  if (apps.length > 0) {
    score += p.poids.applications + (apps.length - 1) * p.poids.applicationEnPlus
    raisons.push({ code: 'memes_applications', elements: apps })
  }
  const enjeux = communsA(cibles(a.liens, 'sert'), cibles(b.liens, 'sert'))
  if (enjeux.length > 0) { score += p.poids.enjeu; raisons.push({ code: 'meme_enjeu', elements: enjeux }) }
  const gaps = communsA(cibles(a.liens, 'vise'), cibles(b.liens, 'vise'))
  if (gaps.length > 0) { score += p.poids.gap; raisons.push({ code: 'meme_gap', elements: gaps }) }
  if (a.portefeuille !== null && a.portefeuille === b.portefeuille) { score += p.poids.portefeuille; raisons.push({ code: 'meme_portefeuille', elements: [a.portefeuille] }) }
  if (a.sponsor !== null && a.sponsor === b.sponsor) { score += p.poids.sponsor; raisons.push({ code: 'meme_sponsor', elements: [a.sponsor] }) }
  const siens = new Set(motsDe(b.titre))
  const lisibles = motsLisibles(a.titre)
  const mots = motsDe(a.titre).filter((m) => siens.has(m))
  if (mots.length > 0) {
    score += Math.min(mots.length, p.poids.motsMax) * p.poids.mot
    raisons.push({ code: 'mots_proches', elements: mots.map((m) => lisibles.get(m) ?? m) })
  }
  return { score, raisons }
}

/**
 * Couples d'initiatives qui semblent être la même : toutes les paires d'initiatives non finales (ni `cloturee` ni `abandonnee`), hors paires exclues (décidées, ou déjà
 * reliées par une adhérence qualifiée autre que `doublon`). Proposé à partir de `seuil`, `tres` à partir de `seuilTresProche`. Ordre : score décroissant, puis clé.
 */
export const doublonsInitiatives = (
  initiatives: readonly InitiativeDoublon[],
  exclues: ReadonlySet<string>,
  parametres: ParametresDoublons = PARAMETRES_DOUBLONS,
): readonly CoupleDoublon[] => {
  const vivantes = initiatives.filter((i) => i.statut !== 'cloturee' && i.statut !== 'abandonnee').toSorted((x, y) => comparerIds(x.id, y.id))
  const qualifiees = pairesQualifiees(initiatives)
  const couples: CoupleDoublon[] = []
  for (const [k, a] of vivantes.entries()) {
    for (const b of vivantes.slice(k + 1)) {
      const cle = clePaireRapprochement(a.id, b.id)
      if (!cle.ok || exclues.has(cle.valeur) || qualifiees.has(cle.valeur)) continue
      const { score, raisons } = raisonsDe(a, b, parametres)
      if (score < parametres.seuil) continue
      couples.push({ cle: cle.valeur, a: a.id, b: b.id, proximite: score >= parametres.seuilTresProche ? 'tres' : 'peu', score, raisons })
    }
  }
  return couples.toSorted((x, y) => y.score - x.score || comparerCodes(x.cle, y.cle)).slice(0, parametres.limite)
}

export type ProcheDuCandidat = { readonly id: string; readonly proximite: Proximite; readonly score: number; readonly raisons: readonly RaisonDoublon[] }
export const PROCHES_CREATION_MAX = 3

/**
 * Initiatives existantes proches d'une initiative qu'on s'apprête à créer (carte de création du chat) : même score et même seuil que les couples de doublons (`doublonsInitiatives`),
 * sans identifiant (la nouvelle n'existe pas encore). Les initiatives finales sont ignorées. Rien n'est écrit.
 */
export const initiativesProchesDuCandidat = (
  candidat: Omit<InitiativeDoublon, 'id' | 'statut'>, initiatives: readonly InitiativeDoublon[], parametres: ParametresDoublons = PARAMETRES_DOUBLONS,
): readonly ProcheDuCandidat[] => {
  const nouveau: InitiativeDoublon = { ...candidat, id: 'INI-000' as InitiativeDoublon['id'], statut: 'brouillon' }
  return initiatives
    .filter((i) => i.statut !== 'cloturee' && i.statut !== 'abandonnee')
    .flatMap((i) => {
      const { score, raisons } = raisonsDe(nouveau, i, parametres)
      return score < parametres.seuil ? [] : [{ id: i.id, proximite: score >= parametres.seuilTresProche ? ('tres' as const) : ('peu' as const), score, raisons }]
    })
    .toSorted((x, y) => y.score - x.score || comparerCodes(x.id, y.id))
    .slice(0, PROCHES_CREATION_MAX)
}

/** Applications dont le titre partage au moins deux mots significatifs avec celui qu'on s'apprête à créer (ou le même titre), pour signaler un doublon possible ; 3 au plus. */
export const titresProchesDuCandidat = (titre: string, existants: readonly { readonly id: string; readonly titre: string }[]): readonly { readonly id: string; readonly motsCommuns: readonly string[] }[] => {
  const miens = motsDe(titre)
  const lisibles = motsLisibles(titre)
  return existants
    .flatMap((e) => {
      const siens = new Set(motsDe(e.titre))
      const communs = miens.filter((m) => siens.has(m))
      const identique = communs.length > 0 && communs.length === miens.length && communs.length === siens.size
      return communs.length >= 2 || identique ? [{ id: e.id, motsCommuns: communs.map((m) => lisibles.get(m) ?? m) }] : []
    })
    .toSorted((x, y) => y.motsCommuns.length - x.motsCommuns.length || comparerCodes(x.id, y.id))
    .slice(0, PROCHES_CREATION_MAX)
}

// --- Fusion d'idées (§ 4.2) ---

/** Délai d'annulation d'une fusion, date de la fusion comprise : `annulableJusquau = le + 30`. */
export const JOURS_ANNULATION_FUSION = 30

/** Dernier jour où une fusion s'annule : le jour de la fusion plus 30 jours. */
export const annulableJusquau = (le: DateIso): DateIso => ajouterJours(le, JOURS_ANNULATION_FUSION)
/** Une fusion s'annule jusqu'à `annulableJusquau` compris. */
export const fusionAnnulable = (le: DateIso, aujourdhui: DateIso): boolean => compareDatesIso(aujourdhui, annulableJusquau(le)) <= 0
