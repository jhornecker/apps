import { z } from 'zod'
import { indexDe, trimestreDe, Trimestre } from './consolidation.ts'
import type { ModulationTrimestre, ReleveConsomme } from './budget.ts'

// Atterrissage d'une initiative sur ses trimestres (UX-E36, LLD `docs/lld/consomme-decisions-serveur.md` § 2.1 et 2.2). Fonctions pures, en euros entiers.
// Règle du porteur : un dépassement sur un trimestre s'ajoute à l'atterrissage, il n'est jamais absorbé tout seul par les trimestres restants.
// Atterrissage = consommé des trimestres relevés + prévu effectif (modulé sinon d'origine) des trimestres sans relevé.

/** Durée au-delà de la fin prévue que « Étaler » et la modulation permettent (LLD § 2.2). */
export const TRIMESTRES_APRES_FIN_MAX = 8

export const EtatTrimestre = z.enum(['clos', 'en_cours', 'a_venir'])
export type EtatTrimestre = z.infer<typeof EtatTrimestre>

export const LigneAtterrissage = z.strictObject({
  trimestre: Trimestre,
  prevu: z.number(),
  module: z.number().nullable(),
  consomme: z.number().nullable(),
  /** Consommé − prévu effectif ; nul sans relevé. */
  ecart: z.number().nullable(),
  etat: EtatTrimestre,
})
export type LigneAtterrissage = z.infer<typeof LigneAtterrissage>

export const SituationAtterrissage = z.strictObject({
  budget: z.number(),
  consomme: z.number(),
  atterrissage: z.number(),
  /** Positif : dépassement projeté ; négatif : marge. */
  ecart: z.number(),
  releves: z.number().int(),
  restants: z.number().int(),
  trimestres: z.array(LigneAtterrissage),
  /** Dernier trimestre servi dont le montant effectif est non nul ; nul sans trimestre. */
  finProjetee: Trimestre.nullable(),
})
export type SituationAtterrissage = z.infer<typeof SituationAtterrissage>

export type PrevuTrimestre = { readonly trimestre: Trimestre; readonly build: number }

const euros = (n: number): number => Math.round(n)

/**
 * Trimestres servis : ceux du phasage dont le prévu est non nul, plus tout trimestre portant un relevé ou une modulation (un trimestre consommé
 * ou modulé après la fin prévue apparaît et s'ajoute). Triés. Le prévu d'un trimestre hors phasage est nul.
 */
export const trimestresServis = (
  phasage: readonly PrevuTrimestre[],
  releves: readonly Pick<ReleveConsomme, 'trimestre' | 'euros'>[],
  modulation: readonly ModulationTrimestre[],
): { trimestre: Trimestre; prevu: number }[] => {
  const prevu = new Map<number, number>()
  for (const l of phasage) if (euros(l.build) !== 0) prevu.set(indexDe(l.trimestre), euros(l.build))
  for (const r of releves) if (!prevu.has(indexDe(r.trimestre))) prevu.set(indexDe(r.trimestre), 0)
  for (const m of modulation) if (!prevu.has(indexDe(m.trimestre))) prevu.set(indexDe(m.trimestre), 0)
  return [...prevu.entries()].sort((a, b) => a[0] - b[0]).map(([q, p]) => ({ trimestre: trimestreDe(q), prevu: p }))
}

/**
 * Situation d'une initiative : `budget` = coût total alloué du build (rallonges comprises). Un relevé remplace la modulation de son trimestre.
 * Avec `courant` (le vrai trimestre du jour) : « en cours » est ce trimestre, « clos » ceux d'avant ou ceux qui ont un relevé, « à venir » les suivants.
 * Sans lui (repli) : le premier trimestre sans relevé est « en cours », ceux d'avant lui avec relevé sont « clos », les suivants « à venir ».
 */
export const situationAtterrissage = (
  budget: number,
  phasage: readonly PrevuTrimestre[],
  releves: readonly Pick<ReleveConsomme, 'trimestre' | 'euros'>[],
  modulation: readonly ModulationTrimestre[],
  courantReel?: Trimestre,
): SituationAtterrissage => {
  const relevePar = new Map(releves.map((r) => [indexDe(r.trimestre), r.euros]))
  const modulePar = new Map(modulation.map((m) => [indexDe(m.trimestre), m.montant]))
  let courant = false
  let consomme = 0
  let atterrissage = 0
  let nbReleves = 0
  let finProjetee: Trimestre | null = null
  const trimestres = trimestresServis(phasage, releves, modulation).map((t): LigneAtterrissage => {
    const q = indexDe(t.trimestre)
    const rel = relevePar.get(q) ?? null
    const mod = rel === null ? (modulePar.get(q) ?? null) : null
    const effectif = mod ?? t.prevu
    let etat: EtatTrimestre = 'clos'
    if (courantReel !== undefined) {
      if (rel === null && q >= indexDe(courantReel)) etat = q === indexDe(courantReel) ? 'en_cours' : 'a_venir'
    } else if (rel === null) {
      etat = courant ? 'a_venir' : 'en_cours'
      courant = true
    }
    if (rel !== null) { consomme += rel; atterrissage += rel; nbReleves++ } else atterrissage += effectif
    if ((rel ?? effectif) > 0) finProjetee = t.trimestre
    return { trimestre: t.trimestre, prevu: t.prevu, module: mod, consomme: rel, ecart: rel === null ? null : rel - effectif, etat }
  })
  return { budget, consomme, atterrissage, ecart: atterrissage - budget, releves: nbReleves, restants: trimestres.length - nbReleves, trimestres, finProjetee }
}

export const PropositionEtaler = z.strictObject({
  proposition: z.record(Trimestre, z.number()),
  /** Ce qui ne peut pas être retiré sans passer un trimestre sous zéro (euros). */
  nonAbsorbe: z.number(),
})
export type PropositionEtaler = z.infer<typeof PropositionEtaler>

/** Répartition d'un montant entier à parts égales sur `n` trimestres : l'arrondi à l'euro va sur le dernier. */
const partsEgales = (total: number, n: number): number[] => {
  const part = Math.trunc(total / n)
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? total - part * (n - 1) : part))
}

/**
 * « Étaler sur les trimestres restants » : une **proposition**, jamais écrite par le code. Sans `jusqua`, l'écart courant est réparti à parts
 * égales sur les trimestres sans relevé, à partir de leur prévu effectif (+15 sur 3 trimestres : 25 → 20 chacun). Un trimestre ne descend pas sous 0 :
 * le reste est rendu en `nonAbsorbe`. Marge (écart négatif) : les trimestres restants montent. Avec `jusqua` (dernier trimestre voulu, plus tôt ou
 * plus tard que la fin prévue, au plus `TRIMESTRES_APRES_FIN_MAX` après elle), ce qui reste à engager (budget − consommé) est réparti à parts égales
 * du premier trimestre sans relevé jusqu'à `jusqua`, les trimestres restants au-delà passent à 0. Aucun écart : `null`.
 */
/** Trimestres où « Étaler » peut s'arrêter : du premier sans relevé à la fin prévue, plus `TRIMESTRES_APRES_FIN_MAX` après elle (même borne que `etaler`). */
export const trimestresEtalables = (situation: SituationAtterrissage): Trimestre[] => {
  const premierRestant = situation.trimestres.find((t) => t.consomme === null)
  const dernierServi = situation.trimestres.at(-1)
  if (premierRestant === undefined || dernierServi === undefined) return []
  const finPrevue = Math.max(indexDe(dernierServi.trimestre), ...situation.trimestres.filter((t) => t.prevu > 0).map((t) => indexDe(t.trimestre)))
  const premier = indexDe(premierRestant.trimestre)
  return Array.from({ length: finPrevue + TRIMESTRES_APRES_FIN_MAX - premier + 1 }, (_, k) => trimestreDe(premier + k))
}

export const etaler = (situation: SituationAtterrissage, options: { readonly jusqua?: Trimestre } = {}): PropositionEtaler | null => {
  const restants = situation.trimestres.filter((t) => t.consomme === null)
  if (restants.length === 0) return null
  const effectif = (t: LigneAtterrissage): number => t.module ?? t.prevu
  if (options.jusqua === undefined) {
    if (situation.ecart === 0) return null
    const n = restants.length
    const retrait = partsEgales(situation.ecart, n)
    let nonAbsorbe = 0
    const proposition: Record<string, number> = {}
    restants.forEach((t, i) => {
      const cible = effectif(t) - (retrait[i] ?? 0)
      if (cible < 0) { nonAbsorbe += -cible; proposition[t.trimestre] = 0 } else proposition[t.trimestre] = cible
    })
    return { proposition, nonAbsorbe }
  }
  const [premierRestant] = restants
  const dernierServi = situation.trimestres.at(-1)
  if (premierRestant === undefined || dernierServi === undefined) return null
  const premier = indexDe(premierRestant.trimestre)
  const dernier = indexDe(options.jusqua)
  const finPrevue = Math.max(indexDe(dernierServi.trimestre), ...situation.trimestres.filter((t) => t.prevu > 0).map((t) => indexDe(t.trimestre)))
  if (dernier < premier || dernier > finPrevue + TRIMESTRES_APRES_FIN_MAX) return null
  const aEngager = situation.budget - situation.consomme
  const n = dernier - premier + 1
  const parts = partsEgales(Math.max(0, aEngager), n)
  const proposition: Record<string, number> = {}
  for (let k = 0; k < n; k++) proposition[trimestreDe(premier + k)] = parts[k] ?? 0
  for (const t of restants) if (!(t.trimestre in proposition)) proposition[t.trimestre] = 0
  return { proposition, nonAbsorbe: Math.max(0, -aEngager) }
}

// --- Écritures : relevé du consommé et modulation (UX-E36, LLD § 4.1 et 4.2) ---

export const RefusConsomme = z.enum(['sans_trimestre', 'trimestre_futur', 'trimestre_avant_debut', 'trimestre_releve', 'trimestre_passe', 'hors_duree', 'montant_invalide', 'trop_de_trimestres'])
export type RefusConsomme = z.infer<typeof RefusConsomme>

type CalendrierConsomme = { readonly debut: Trimestre | null; readonly duree: number }
export type InitiativeConsomme = {
  readonly demarrage: Trimestre | null
  readonly dateSouhaitee: Trimestre | null
  readonly dureeTrimestres: number | null
  readonly consomme: readonly ReleveConsomme[]
  readonly modulation: readonly ModulationTrimestre[]
}

const calendrier = (i: InitiativeConsomme): CalendrierConsomme => ({ debut: i.demarrage ?? i.dateSouhaitee ?? null, duree: i.dureeTrimestres ?? 1 })
const parTrimestre = <T extends { readonly trimestre: Trimestre }>(l: readonly T[]): T[] => [...l].sort((a, b) => indexDe(a.trimestre) - indexDe(b.trimestre))
const entierPositif = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= 1_000_000_000_000

export type SaisieReleve = { readonly trimestre: Trimestre; readonly euros: number | null; readonly jours?: number | null; readonly source?: 'saisie' | 'import' }
export type TraceReleve = { readonly le: string; readonly par: string }

/**
 * Relève le consommé d'un trimestre. Un relevé remplace celui du même trimestre ; `euros` nul le retire (correction). Le trimestre relevé n'est plus
 * modulable : sa modulation tombe. Refus : `sans_trimestre` (initiative sans début), `trimestre_avant_debut`, `trimestre_futur` (après `courant`),
 * `montant_invalide`, `trop_de_trimestres` (80 relevés au plus).
 */
export const releverLeConsomme = <I extends InitiativeConsomme>(i: I, s: SaisieReleve, courant: Trimestre, trace: TraceReleve): { ok: true; valeur: I } | { ok: false; erreur: RefusConsomme } => {
  const { debut } = calendrier(i)
  if (debut === null) return { ok: false, erreur: 'sans_trimestre' }
  if (indexDe(s.trimestre) < indexDe(debut)) return { ok: false, erreur: 'trimestre_avant_debut' }
  if (indexDe(s.trimestre) > indexDe(courant)) return { ok: false, erreur: 'trimestre_futur' }
  const autres = i.consomme.filter((r) => r.trimestre !== s.trimestre)
  if (s.euros === null) return { ok: true, valeur: { ...i, consomme: autres } }
  if (!entierPositif(s.euros) || (s.jours !== undefined && s.jours !== null && !(s.jours >= 0 && s.jours <= 100_000))) return { ok: false, erreur: 'montant_invalide' }
  if (autres.length >= 80) return { ok: false, erreur: 'trop_de_trimestres' }
  const releve: ReleveConsomme = { trimestre: s.trimestre, euros: s.euros, jours: s.jours ?? null, source: s.source ?? 'saisie', le: trace.le, par: trace.par }
  return { ok: true, valeur: { ...i, consomme: parTrimestre([...autres, releve]), modulation: i.modulation.filter((m) => m.trimestre !== s.trimestre) } }
}

export type ChangementModulation = { readonly trimestre: Trimestre; readonly montant: number | null }

/**
 * Module le prévu de trimestres sans relevé (`null` remet le prévu d'origine). Refus : `trimestre_releve`, `trimestre_passe` (avant `courant`),
 * `hors_duree` (avant le début, ou plus de 8 trimestres après la fin prévue), `montant_invalide`, `trop_de_trimestres` (40 au plus). N'écrit que l'initiative.
 */
export const modulerLesTrimestres = <I extends InitiativeConsomme>(i: I, changements: readonly ChangementModulation[], courant: Trimestre): { ok: true; valeur: I } | { ok: false; erreur: RefusConsomme } => {
  const { debut, duree } = calendrier(i)
  if (debut === null) return { ok: false, erreur: 'sans_trimestre' }
  const fin = indexDe(debut) + duree - 1
  let modulation = [...i.modulation]
  for (const c of changements) {
    const q = indexDe(c.trimestre)
    if (i.consomme.some((r) => r.trimestre === c.trimestre)) return { ok: false, erreur: 'trimestre_releve' }
    if (q < indexDe(debut) || q > fin + TRIMESTRES_APRES_FIN_MAX) return { ok: false, erreur: 'hors_duree' }
    if (q < indexDe(courant)) return { ok: false, erreur: 'trimestre_passe' }
    modulation = modulation.filter((m) => m.trimestre !== c.trimestre)
    if (c.montant === null) continue
    if (!entierPositif(c.montant)) return { ok: false, erreur: 'montant_invalide' }
    modulation.push({ trimestre: c.trimestre, montant: c.montant })
  }
  if (modulation.length > 40) return { ok: false, erreur: 'trop_de_trimestres' }
  return { ok: true, valeur: { ...i, modulation: parTrimestre(modulation) } }
}
