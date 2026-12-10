import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { IniId } from './id.ts'
import { Etp, NatureRun } from './budget.ts'
import { arrondirAuPas, repartirAuPlusFortReste } from './budget-arrondi.ts'
import { chargeInterne, ratiosComposition, type ContexteMontants, type InitiativeMontants, type TrimestreHorizon } from './budget-montants.ts'
import { Trimestre } from './consolidation.ts'
import { comparerIds } from './ordre-ids.ts'
import { teinteDeRang } from './roadmap.ts'

// Barres et infobulles par portefeuille des vues Budget et Capacitaire (UX-E04-L6, R4) : RG-PAR-01 à 09. Le domaine regroupe, trie, somme et arrondit ; l'API sert
// la structure telle quelle et le front n'additionne, ne trie et ne filtre rien. Fonctions pures et déterministes.

// --- Schémas ---

export const Teinte = z.number().int().min(0).max(6)
/** Segment d'une barre, dans l'ordre d'empilement (stable d'un trimestre à l'autre). */
export const SegmentTrimestre = z.strictObject({
  /** `p-<code>`, `r-<code>` (reliquats), `j-<code>` (projetées de l'annuelle, UX-E04-F18), `p-_`, `r-_` et `j-_` (sans portefeuille), `run`. */
  cle: z.string(),
  genre: z.enum(['portefeuille', 'reliquats', 'projetees', 'run']),
  /** Nul : sans portefeuille ou run. */
  portefeuille: CodeParametre.nullable(),
  /** 0 pour le run et « sans portefeuille ». */
  teinte: Teinte,
  /** Euros (Budget) ou ETP (Capacitaire), arrondi d'affichage (RG-PAR-06). */
  valeur: z.number(),
})
export type SegmentTrimestre = z.infer<typeof SegmentTrimestre>
/** `projetee` (UX-E04-F18) : projetée non retenue (segment clair de l'annuelle, mention « projetée » du panneau). */
export const LigneInfobulle = z.strictObject({ initiative: IniId, titre: z.string(), valeur: z.number(), reliquat: z.boolean(), projetee: z.boolean(), nature: NatureRun.nullable() })
export type LigneInfobulle = z.infer<typeof LigneInfobulle>
export const GroupeInfobulle = z.strictObject({ portefeuille: CodeParametre.nullable(), teinte: Teinte, valeur: z.number(), lignes: z.array(LigneInfobulle) })
export type GroupeInfobulle = z.infer<typeof GroupeInfobulle>
export const LigneGlobale = z.strictObject({
  cle: z.enum(['run_induit', 'accompagnement', 'transverse']),
  /** Fonction transverse, sinon nul. */
  code: CodeParametre.nullable(),
  valeur: z.number(),
  /** Vrai : dans le total du trimestre (run induit) ; faux : information (« dont », pools). */
  compte: z.boolean(),
  /** Capacité du pool transverse (information). */
  capacite: Etp.nullable(),
  lignes: z.array(LigneInfobulle),
})
export type LigneGlobale = z.infer<typeof LigneGlobale>
export const InfobulleTrimestre = z.strictObject({
  total: z.number(),
  /** Budget : repère du trimestre (base + reliquats, UX-E04-F13) ; Capacitaire : capacité. Nuls si non renseignés. */
  reference: z.number().nullable(),
  /** UX-E04-F18 (audit L11, M4) : `total − reference`, le sens de la maquette et du bilan de clôture (positif : dépassement). */
  ecart: z.number().nullable(),
  /** UX-E04-F18 (V18-5) : part des projetées dans `total` (annuelle, vues Budget et Capacitaire) ; nulle sinon. */
  projete: z.number().nullable(),
  groupes: z.array(GroupeInfobulle),
  global: z.array(LigneGlobale),
})
export type InfobulleTrimestre = z.infer<typeof InfobulleTrimestre>
export const BarreTrimestre = z.strictObject({ trimestre: Trimestre, segments: z.array(SegmentTrimestre), infobulle: InfobulleTrimestre })
export type BarreTrimestre = z.infer<typeof BarreTrimestre>
export const EntreeLegende = z.strictObject({ portefeuille: CodeParametre.nullable(), teinte: Teinte })
export type EntreeLegende = z.infer<typeof EntreeLegende>

// --- Entrées ---

/** Ce que l'infobulle lit d'une ligne de campagne (une `LigneHorizon` convient) : structurel, pour ne pas dépendre de `budget-roadmap.ts`. */
export type LigneSource = {
  readonly initiative: IniId
  readonly titre: string
  readonly portefeuille: string | null
  readonly montants: { readonly reliquatEngage: boolean }
  /** UX-E04-F18 (V18-3, V18-5) : projetée non retenue ; absent = faux. */
  readonly projetee?: boolean | undefined
  readonly source: Pick<InitiativeMontants, 'run' | 'sousEnveloppes'>
  readonly ctx: Pick<ContexteMontants, 'accompagnementExternePct' | 'tj' | 'joursProductifsTrimestre'>
  readonly horizon: readonly TrimestreHorizon[]
}
/** Pool transverse tel que la vue Capacitaire le sert : charge en ETP par trimestre de l'horizon. */
export type PoolSource = { readonly code: string; readonly capaciteEtp: number | null; readonly charge: readonly number[] }

/** Budget : euros, au millier (RG-PAR-06) ; Capacitaire : ETP, au centième. */
const PAS_EUROS = 1000
const PAS_ETP = 0.01
/** Une ligne n'est servie que si sa valeur exacte est d'au moins 0,5 € (Budget) ou 0,005 ETP (Capacitaire). */
const SEUIL_EUROS = 0.5
const SEUIL_ETP = 0.005

type Unite = 'budget' | 'etp'
const reglages = (u: Unite): { readonly pas: number; readonly seuil: number } => (u === 'budget' ? { pas: PAS_EUROS, seuil: SEUIL_EUROS } : { pas: PAS_ETP, seuil: SEUIL_ETP })

/** Une ligne de campagne vue d'un trimestre : sa valeur (build ou ETP), son run, la part d'accompagnement de sa valeur. */
type Entree = {
  readonly initiative: IniId
  readonly titre: string
  readonly bande: string | null
  readonly reliquat: boolean
  readonly projetee: boolean
  readonly valeur: number
  readonly run: number
  readonly accompagnement: number
  readonly nature: NatureRun | null
}

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)
/** RG-PAR-01 : la teinte d'un portefeuille est son rang dans la liste de l'exercice ; 0 sans portefeuille. */
const teinteDe = (codes: readonly string[], code: string | null): number => (code === null ? 0 : teinteDeRang(codes, code))
const cleDe = (code: string | null): string => code ?? '_'
/** Une ligne dont le portefeuille n'est pas dans l'exercice compte « sans portefeuille » : les totaux et les groupes restent d'accord. */
const bandeDe = (codes: readonly string[], code: string | null): string | null => (code !== null && codes.includes(code) ? code : null)

const entreeBudget = (l: LigneSource, codes: readonly string[], k: number): Entree => {
  const q = l.horizon[k]
  const build = q?.build ?? 0
  return {
    initiative: l.initiative, titre: l.titre, bande: bandeDe(codes, l.portefeuille), reliquat: l.montants.reliquatEngage, projetee: l.projetee === true, valeur: build, run: q?.run ?? 0,
    accompagnement: build * ratiosComposition(l.source, l.ctx.accompagnementExternePct).accompagnement, nature: l.source.run?.nature ?? null,
  }
}

const entreeCapacite = (l: LigneSource, codes: readonly string[], k: number): Entree => {
  const q = l.horizon[k]
  const ratios = ratiosComposition(l.source, l.ctx.accompagnementExternePct)
  return {
    initiative: l.initiative, titre: l.titre, bande: bandeDe(codes, l.portefeuille), reliquat: l.montants.reliquatEngage, projetee: l.projetee === true, valeur: q?.chargeInterneEtp ?? 0, run: 0,
    accompagnement: chargeInterne(q?.build ?? 0, ratios.accompagnement, l.ctx.tj, l.ctx.joursProductifsTrimestre).etp, nature: null,
  }
}

/** Portefeuilles d'un trimestre dans l'ordre de l'exercice, puis « sans portefeuille » s'il a une ligne. */
const bandesDe = (entrees: readonly Entree[], codes: readonly string[]): (string | null)[] => [...codes, ...(entrees.some((e) => e.bande === null) ? [null] : [])]

// --- Calcul d'un trimestre ---

type Calcul = {
  readonly pas: number
  readonly total: number
  readonly bandes: readonly { readonly code: string | null; readonly valeur: number; readonly nouvelles: number; readonly reliquats: number; readonly projetees: number; readonly lignes: readonly LigneInfobulle[] }[]
  readonly run: { readonly valeur: number; readonly lignes: readonly LigneInfobulle[] }
  readonly accompagnement: number
}

/** Lignes servies d'un groupe : valeur exacte non négligeable (à défaut, non nulle), arrondies au plus fort reste vers la valeur déjà arrondie du groupe, triées. */
const lignesDe = (
  entrees: readonly Entree[], exact: (e: Entree) => number, cible: number, pas: number, seuil: number, nature: (e: Entree) => NatureRun | null,
): LigneInfobulle[] => {
  const grosses = entrees.filter((e) => Math.abs(exact(e)) >= seuil)
  const retenues = grosses.length > 0 || cible === 0 ? grosses : entrees.filter((e) => Math.abs(exact(e)) > 1e-12)
  const arrondies = repartirAuPlusFortReste(retenues.map(exact), pas, cible)
  return retenues
    .map((e, i): LigneInfobulle => ({ initiative: e.initiative, titre: e.titre, valeur: arrondies[i] ?? 0, reliquat: e.reliquat, projetee: e.projetee, nature: nature(e) }))
    .sort((a, b) => b.valeur - a.valeur || comparerIds(a.initiative, b.initiative))
}

const calculer = (entrees: readonly Entree[], codes: readonly string[], unite: Unite): Calcul => {
  const { pas, seuil } = reglages(unite)
  const bandes = bandesDe(entrees, codes)
  const dans = (code: string | null): Entree[] => entrees.filter((e) => e.bande === code)
  const exactBande = bandes.map((code) => somme(dans(code).map((e) => e.valeur)))
  const exactRun = somme(entrees.map((e) => e.run))
  const total = arrondirAuPas(somme(exactBande) + exactRun, pas)
  const niveau1 = repartirAuPlusFortReste(unite === 'budget' ? [...exactBande, exactRun] : exactBande, pas, total)
  const valeurRun = unite === 'budget' ? (niveau1[bandes.length] ?? 0) : 0
  return {
    pas, total,
    bandes: bandes.map((code, i) => {
      const ici = dans(code)
      const valeur = niveau1[i] ?? 0
      const part = (f: (e: Entree) => boolean): number => somme(ici.filter(f).map((e) => e.valeur))
      const [nouvelles = 0, reliquats = 0, projetees = 0] = repartirAuPlusFortReste([part((e) => !e.reliquat && !e.projetee), part((e) => e.reliquat), part((e) => !e.reliquat && e.projetee)], pas, valeur)
      return { code, valeur, nouvelles, reliquats, projetees, lignes: lignesDe(ici, (e) => e.valeur, valeur, pas, seuil, () => null) }
    }),
    run: { valeur: valeurRun, lignes: unite === 'budget' ? lignesDe(entrees, (e) => e.run, valeurRun, pas, seuil, (e) => e.nature) : [] },
    accompagnement: arrondirAuPas(somme(entrees.map((e) => e.accompagnement)), pas),
  }
}

// --- Segments (RG-PAR-02 et 03) ---

const PREFIXE: Readonly<Record<Exclude<SegmentTrimestre['genre'], 'run'>, string>> = { portefeuille: 'p', reliquats: 'r', projetees: 'j' }

const segment = (genre: SegmentTrimestre['genre'], code: string | null, codes: readonly string[], valeur: number): SegmentTrimestre => ({
  cle: genre === 'run' ? 'run' : `${PREFIXE[genre]}-${cleDe(code)}`, genre, portefeuille: code, teinte: genre === 'run' ? 0 : teinteDe(codes, code), valeur,
})

/**
 * RG-PAR-02 : segments de la barre Budget du trimestre `k` (`lignes` : les retenues). Pour chaque portefeuille de l'exercice puis « sans portefeuille » (s'il a une
 * retenue) : un segment `portefeuille` (build hors reliquats) et un segment `reliquats` (même teinte, hachuré à l'écran) ; puis un segment `run`. Ordre fixe,
 * segments nuls conservés. Somme des segments = total de l'infobulle (RG-PAR-08).
 */
export const segmentsBudget = (lignes: readonly LigneSource[], codes: readonly string[], k: number, avecProjetees = false): SegmentTrimestre[] => {
  const c = calculer(lignes.map((l) => entreeBudget(l, codes, k)), codes, 'budget')
  // UX-E04-F18 (V18-5) : dans l'annuelle, la part des projetées forme un troisième segment (clair) ; sinon elle reste dans `portefeuille` (F09).
  return [
    ...c.bandes.flatMap((b) => [
      segment('portefeuille', b.code, codes, avecProjetees ? b.nouvelles : b.nouvelles + b.projetees), segment('reliquats', b.code, codes, b.reliquats),
      ...(avecProjetees ? [segment('projetees', b.code, codes, b.projetees)] : []),
    ]),
    segment('run', null, codes, c.run.valeur),
  ]
}

/**
 * RG-PAR-03 : segments de la barre Capacitaire du trimestre `k` (`lignes` : les retenues datées et les reliquats) : un segment par portefeuille de l'exercice, puis
 * « sans portefeuille » s'il n'est pas vide.
 */
export const segmentsCapacite = (lignes: readonly LigneSource[], codes: readonly string[], k: number, avecProjetees = false): SegmentTrimestre[] => {
  const c = calculer(lignes.map((l) => entreeCapacite(l, codes, k)), codes, 'etp')
  // UX-E04-F18 (Q2, audit L11 M2) : dans l'annuelle, les projetées forment un second segment (clair) de chaque portefeuille.
  return c.bandes.flatMap((b) => (avecProjetees
    ? [segment('portefeuille', b.code, codes, b.nouvelles + b.reliquats), segment('projetees', b.code, codes, b.projetees)]
    : [segment('portefeuille', b.code, codes, b.valeur)]))
}

// --- Infobulles (RG-PAR-04, 05 et 07) ---

const triGroupes = (groupes: readonly GroupeInfobulle[]): GroupeInfobulle[] => {
  const indexes = groupes.map((g, i) => ({ g, i }))
  return [...indexes.filter((x) => x.g.valeur !== 0).sort((a, b) => b.g.valeur - a.g.valeur || a.i - b.i), ...indexes.filter((x) => x.g.valeur === 0)].map((x) => x.g)
}

const groupesDe = (c: Calcul, codes: readonly string[]): GroupeInfobulle[] =>
  triGroupes(c.bandes.map((b) => ({ portefeuille: b.code, teinte: teinteDe(codes, b.code), valeur: b.valeur, lignes: [...b.lignes] })))

/**
 * RG-PAR-04 : infobulle du trimestre `k` de la vue Budget (`lignes` : les retenues). Groupes : un par portefeuille de l'exercice (tous, même à 0) et « sans portefeuille »
 * s'il a une ligne ; globalement, le run induit (compté, par initiative avec sa nature) puis, à titre d'information, l'accompagnement de l'externe inclus dans les builds.
 * `total` = Σ groupes + run induit ; `reference` = repère du trimestre arrondi au millier ; `ecart = total − reference`.
 */
export const infobulleBudget = (lignes: readonly LigneSource[], codes: readonly string[], k: number, repere: number | null, avecProjetees = false): InfobulleTrimestre => {
  const c = calculer(lignes.map((l) => entreeBudget(l, codes, k)), codes, 'budget')
  const reference = repere === null ? null : arrondirAuPas(repere, c.pas)
  const global: LigneGlobale[] = [{ cle: 'run_induit', code: null, valeur: c.run.valeur, compte: true, capacite: null, lignes: [...c.run.lignes] }]
  if (c.accompagnement !== 0) global.push({ cle: 'accompagnement', code: null, valeur: c.accompagnement, compte: false, capacite: null, lignes: [] })
  const projete = avecProjetees ? somme(c.bandes.map((b) => b.projetees)) : null
  return { total: c.total, reference, ecart: reference === null ? null : arrondirAuPas(c.total - reference, c.pas), projete, groupes: groupesDe(c, codes), global }
}

/**
 * RG-PAR-05 : infobulle du trimestre `k` de la vue Capacitaire, en ETP : groupes (tous les portefeuilles), puis au global l'accompagnement compris dans les groupes et
 * une ligne par pool transverse actif (charge et capacité, hors du besoin des portefeuilles). `total` = besoin (projetées comprises dans l'annuelle) ;
 * `reference` = capacité ; `ecart = besoin − capacité` (positif : dépassement) ; `projete` = part des projetées (annuelle), nulle sinon.
 */
export const infobulleCapacite = (
  lignes: readonly LigneSource[], codes: readonly string[], k: number, capaciteEtp: number | null, pools: readonly PoolSource[], avecProjetees = false,
): InfobulleTrimestre => {
  // `capaciteEtp` : la capacité de ce trimestre (équipes du Paramétrage).
  const c = calculer(lignes.map((l) => entreeCapacite(l, codes, k)), codes, 'etp')
  const global: LigneGlobale[] = []
  if (c.accompagnement !== 0) global.push({ cle: 'accompagnement', code: null, valeur: c.accompagnement, compte: false, capacite: null, lignes: [] })
  for (const p of pools) global.push({ cle: 'transverse', code: p.code, valeur: arrondirAuPas(p.charge[k] ?? 0, c.pas), compte: false, capacite: p.capaciteEtp, lignes: [] })
  const reference = capaciteEtp === null ? null : arrondirAuPas(capaciteEtp, c.pas)
  const projete = avecProjetees ? somme(c.bandes.map((b) => b.projetees)) : null
  return { total: c.total, reference, ecart: reference === null ? null : arrondirAuPas(c.total - reference, c.pas), projete, groupes: groupesDe(c, codes), global }
}

// --- Légende ---

/** La légende des portefeuilles de la vue : ceux de l'exercice dans leur ordre, puis « sans portefeuille » s'il existe. */
export const legendeCampagne = (lignes: readonly LigneSource[], codes: readonly string[]): EntreeLegende[] => {
  const sans = lignes.some((l) => bandeDe(codes, l.portefeuille) === null)
  const entrees: (string | null)[] = [...codes, ...(sans ? [null] : [])]
  return entrees.map((code) => ({ portefeuille: code, teinte: teinteDe(codes, code) }))
}

/** RG-PAR-03 et 05 : les huit barres de la vue Capacitaire (segments et infobulle de chaque trimestre de l'horizon) ; `avecProjetees` : annuelle (segment clair). */
export const barresCapacite = (
  lignes: readonly LigneSource[], codes: readonly string[], trimestres: readonly Trimestre[], capaciteEtp: number | null | readonly (number | null)[], pools: readonly PoolSource[], avecProjetees = false,
): BarreTrimestre[] =>
  trimestres.map((trimestre, k) => ({
    trimestre, segments: segmentsCapacite(lignes, codes, k, avecProjetees),
    infobulle: infobulleCapacite(lignes, codes, k, capaciteEtp === null || typeof capaciteEtp === 'number' ? capaciteEtp : (capaciteEtp[k] ?? null), pools, avecProjetees),
  }))
