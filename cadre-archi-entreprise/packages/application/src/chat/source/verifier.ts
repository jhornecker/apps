import { extraitPresent, normaliserExtrait, type ChampSaisie, type ExtraitAppui, type LectureSource, type RaisonEcartSource, type RepereSource, type ValeurSaisie } from '@cadre/domaine'
import { LIMITES_CHAT } from '../limites.ts'
import { valeurActuelle, type CibleChargee } from '../modification/planifier.ts'
import type { SourceLue } from './lire-source.ts'
import type { SortieLectureSource } from './schemas.ts'

/** Ce que la vérification rend : les valeurs retenues, ce qui est écarté, les contradictions vérifiées et les champs cherchés sans résultat. */
export type LectureVerifiee = Pick<LectureSource, 'retenues' | 'ecartees' | 'contradictions'> & { readonly nonTrouves: string[] }

type Citation = SortieLectureSource['propositions'][number]['citations'][number]
type Ecartee = LectureVerifiee['ecartees'][number]

/** Un extrait court (« 3 », « oui ») se retrouve par hasard : il n'appuie rien (R2). */
const EXTRAIT_MIN = 4
const MAX_EXTRAITS = 3
const MAX_RETENUES = 24
const MAX_ECARTEES = 24
const MAX_CONTRADICTIONS = 6
const MAX_NON_TROUVES = 12

/** Nom sous lequel le modèle voit un passage : le repère entre crochets du bloc `source`. */
export const nomRepere = (r: RepereSource): string => (r.genre === 'passage' ? r.repere : r.genre === 'question' ? r.question : 'message')

const sansCrochets = (repere: string | null): string | null => (repere === null ? null : repere.trim().replace(/(?:^\[)|(?:\]$)/g, '').trim().toLowerCase())

type Trouve = { readonly extrait: ExtraitAppui } | { readonly insuffisant: true } | null

/**
 * Cherche un extrait dans la source : d'abord le passage nommé par `repere`, puis un passage quelconque ; le repère gardé est **celui du passage
 * où l'extrait est retrouvé**, jamais celui du modèle. F07 : seule une réponse d'au moins `reponseAppuiMin` caractères appuie une note.
 */
const retrouver = (c: Citation, source: SourceLue): Trouve => {
  const extrait = c.extrait.trim()
  const assezLong = normaliserExtrait(extrait).length >= EXTRAIT_MIN
  const nomme = sansCrochets(c.repere)
  const ordre = [...source.passages.filter((p) => nomRepere(p.repere).toLowerCase() === nomme), ...source.passages.filter((p) => nomRepere(p.repere).toLowerCase() !== nomme)]
  let court = false
  for (const p of ordre) {
    if (!extraitPresent(extrait, p.texte)) continue
    if (source.genre === 'qualification' && p.texte.trim().length < LIMITES_CHAT.reponseAppuiMin) {
      court = true
      continue
    }
    if (assezLong) return { extrait: { extrait, repere: p.repere } }
  }
  return court ? { insuffisant: true } : null
}

const cle = (e: ExtraitAppui): string => `${normaliserExtrait(e.extrait)}|${nomRepere(e.repere)}`
const unique = (extraits: readonly ExtraitAppui[]): ExtraitAppui[] => {
  const vus = new Set<string>()
  return extraits.filter((e) => (vus.has(cle(e)) ? false : (vus.add(cle(e)), true)))
}

/** Valeur comparable : deux lectures d'un même champ sont « la même valeur » si elles sont égales, texte sans casse ni espaces superflus. */
const empreinteValeur = (v: ValeurSaisie): string => JSON.stringify(v, (_k, x: unknown) => (typeof x === 'string' ? normaliserExtrait(x) : x))

const estVide = (v: ValeurSaisie): boolean => v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)

/** A3 : un champ texte n'est rempli que par un passage de la source, recopié tel quel (chaque élément pour une liste). */
const textePresent = (valeur: ValeurSaisie, source: SourceLue): boolean => {
  const present = (t: string): boolean => source.passages.some((p) => extraitPresent(t, p.texte))
  if (typeof valeur === 'string') return present(valeur)
  return Array.isArray(valeur) && valeur.length > 0 && valeur.every((e) => typeof e === 'string' && present(e))
}

const GENRES_TEXTE: readonly ChampSaisie['genre'][] = ['texte', 'texte_long', 'liste_textes']

type Verifiee = { readonly valeur: ValeurSaisie; readonly motif: string | null; readonly extraits: ExtraitAppui[] }

/** Une proposition du modèle : vérifiée (valeur et extraits), ou la raison de son écart. */
const verifierProposition = (p: SortieLectureSource['propositions'][number], champ: ChampSaisie, source: SourceLue): Verifiee | RaisonEcartSource => {
  const trouves = p.citations.map((c) => retrouver(c, source))
  const extraits = unique(trouves.flatMap((t) => (t !== null && 'extrait' in t ? [t.extrait] : []))).slice(0, MAX_EXTRAITS)
  if (extraits.length === 0) return trouves.some((t) => t !== null && 'insuffisant' in t) ? 'appui_insuffisant' : 'extrait_introuvable'
  if (estVide(p.valeur)) return 'valeur_illisible'
  if (GENRES_TEXTE.includes(champ.genre) && !textePresent(p.valeur, source)) return 'valeur_illisible'
  return { valeur: p.valeur, motif: p.motif, extraits }
}

const ecarter = (liste: Ecartee[], champ: string, raison: RaisonEcartSource): void => {
  if (!liste.some((e) => e.champ === champ)) liste.push({ champ, raison })
}

/** Le champ de la fiche n'a pas de valeur (aucune, chaîne vide, liste vide). */
const videSurFiche = (cible: CibleChargee, champ: string): boolean => {
  const v = valeurActuelle(cible, champ)
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)
}

/**
 * RG-SRC-05 : les champs **cherchés** et sans résultat : les champs demandés ; sans demande, les champs cibles vides sur la fiche ; moins ceux
 * que la lecture a dits (retenus ou écartés, `dits`), dans l'ordre du catalogue, 12 au plus.
 */
export const champsNonTrouves = (champs: readonly string[], demandes: readonly string[], cible: CibleChargee, dits: ReadonlySet<string>): string[] => {
  const cherches = demandes.length > 0 ? champs.filter((n) => demandes.includes(n)) : champs.filter((n) => videSurFiche(cible, n))
  return cherches.filter((n) => !dits.has(n)).slice(0, MAX_NON_TROUVES)
}

type LecturesDuChamp = { verifiees: Verifiee[]; raisons: RaisonEcartSource[] }
type EtatLecture = { readonly ecartees: Ecartee[]; readonly retenues: LectureVerifiee['retenues']; readonly contradictions: LectureVerifiee['contradictions'] }

const contredit = (etat: EtatLecture, champ: string, extraits: readonly ExtraitAppui[]): void => {
  if (etat.contradictions.some((c) => c.champ === champ)) return
  const distincts = unique(extraits).slice(0, MAX_EXTRAITS)
  if (distincts.length >= 2) etat.contradictions.push({ champ, extraits: distincts })
}

/** Propositions du modèle vérifiées, regroupées par champ ; un champ hors cible est écarté. */
const grouperPropositions = (sortie: SortieLectureSource, source: SourceLue, champs: readonly ChampSaisie[], ecartees: Ecartee[]): Map<string, LecturesDuChamp> => {
  const parChamp = new Map<string, LecturesDuChamp>()
  for (const p of sortie.propositions) {
    const champ = champs.find((c) => c.champ === p.champ)
    if (champ === undefined) {
      ecarter(ecartees, p.champ, 'champ_hors_cible')
      continue
    }
    const v = verifierProposition(p, champ, source)
    const entree = parChamp.get(p.champ) ?? { verifiees: [], raisons: [] }
    if (typeof v === 'string') entree.raisons.push(v)
    else entree.verifiees.push(v)
    parChamp.set(p.champ, entree)
  }
  return parChamp
}

/** Un champ lu : retenu (une seule valeur), écarté (rien de vérifié) ou contradictoire (plusieurs valeurs : jamais un choix du code). */
const trancherChamp = (c: string, entree: LecturesDuChamp, etat: EtatLecture): void => {
  if (entree.verifiees.length === 0) {
    ecarter(etat.ecartees, c, entree.raisons[0] ?? 'extrait_introuvable')
    return
  }
  // Plusieurs lectures du même champ : la même valeur réunit ses extraits ; des valeurs différentes sont une contradiction.
  const valeurs = new Set(entree.verifiees.map((v) => empreinteValeur(v.valeur)))
  const premiere = entree.verifiees[0]
  if (premiere === undefined) return
  if (valeurs.size === 1) {
    etat.retenues.push({ champ: c, valeur: premiere.valeur, motif: premiere.motif, extraits: unique(entree.verifiees.flatMap((v) => v.extraits)).slice(0, MAX_EXTRAITS) })
    return
  }
  contredit(etat, c, entree.verifiees.map((v) => v.extraits[0]).filter((e): e is ExtraitAppui => e !== undefined))
  ecarter(etat.ecartees, c, 'contradiction')
}

/** Contradictions déclarées par le modèle : au moins deux citations retrouvées, sinon ignorée. Le champ sort alors de la proposition. */
const appliquerContradictions = (sortie: SortieLectureSource, source: SourceLue, noms: readonly string[], etat: EtatLecture): void => {
  for (const d of sortie.contradictions) {
    if (!noms.includes(d.champ)) {
      ecarter(etat.ecartees, d.champ, 'champ_hors_cible')
      continue
    }
    const retrouves = unique(d.citations.flatMap((c) => { const t = retrouver(c, source); return t !== null && 'extrait' in t ? [t.extrait] : [] }))
    if (retrouves.length < 2) continue
    contredit(etat, d.champ, retrouves)
    const i = etat.retenues.findIndex((r) => r.champ === d.champ)
    if (i >= 0) etat.retenues.splice(i, 1)
    const e = etat.ecartees.find((x) => x.champ === d.champ)
    if (e === undefined) etat.ecartees.push({ champ: d.champ, raison: 'contradiction' })
    else if (e.raison !== 'contradiction') etat.ecartees.splice(etat.ecartees.indexOf(e), 1, { champ: d.champ, raison: 'contradiction' })
  }
}

/**
 * RG-SRC-04, RG-SRC-05, RG-Q2V-01 (UX-E13-L3) : **rien n'est deviné**. Une proposition est retenue si son champ est cible, une fois (sinon contradiction),
 * et si au moins un extrait cité se retrouve (`extraitPresent`) dans le passage nommé par `repere`, à défaut dans un passage quelconque ; le repère
 * gardé est **celui du passage où l'extrait est retrouvé**. Un champ texte n'est rempli que par un passage recopié (A3) ; F07 : un extrait n'appuie que
 * s'il vient d'une réponse d'au moins `LIMITES_CHAT.reponseAppuiMin` caractères. Une contradiction déclarée par le modèle compte si au moins deux de ses
 * citations se retrouvent, sinon elle est ignorée. Fonction pure.
 */
export const verifierLecture = (
  sortie: SortieLectureSource, source: SourceLue, champs: readonly ChampSaisie[], demandes: readonly string[], cible: CibleChargee,
): LectureVerifiee => {
  const noms = champs.map((c) => c.champ)
  const etat: EtatLecture = { ecartees: [], retenues: [], contradictions: [] }
  // Un champ demandé qui n'est pas cible (priorité, statut, inconnu) est dit écarté : l'utilisateur le voit sur la carte.
  for (const d of demandes) if (!noms.includes(d)) ecarter(etat.ecartees, d, 'champ_hors_cible')
  const parChamp = grouperPropositions(sortie, source, champs, etat.ecartees)
  for (const c of noms) {
    const entree = parChamp.get(c)
    if (entree !== undefined) trancherChamp(c, entree, etat)
  }
  appliquerContradictions(sortie, source, noms, etat)
  const dits = new Set([...etat.retenues.map((r) => r.champ), ...etat.ecartees.map((e) => e.champ)])
  return {
    retenues: etat.retenues.slice(0, MAX_RETENUES),
    ecartees: etat.ecartees.slice(0, MAX_ECARTEES),
    contradictions: etat.contradictions.slice(0, MAX_CONTRADICTIONS),
    nonTrouves: champsNonTrouves(noms, demandes, cible, dits),
  }
}
