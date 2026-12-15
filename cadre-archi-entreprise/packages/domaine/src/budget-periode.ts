import { z } from 'zod'
import { CampagneId, type ExerciceId, type IniId } from './id.ts'
import { EtatCampagne, NatureCampagne, PeriodeCampagne } from './budget.ts'
import { campagneDe, dureePeriode, debutPeriode, estNonRetenueSurExercice, estProjetee, estRetenueSurExercice, idCampagne, rangsPeriode, trimestresPeriode } from './budget-campagnes.ts'
import type { MontantsInitiative } from './budget-montants.ts'
import { CodeParametre } from './codes.ts'
import { Trimestre } from './consolidation.ts'
import type { Campagne, Exercice } from './objets/exercice.ts'
import type { Initiative } from './objets/initiative.ts'

// Calculs de période (UX-E04-F13, RG-PER-01 à 13, questions Q1 à Q6 tranchées le 6 décembre 2026 ; LLD `docs/lld/UX-E04-F13.md`). Fonctions pures et
// déterministes, aucun champ stocké : passé, base et retenu des campagnes, base réévaluée, atterrissage à périmètre constant, repère trimestriel, ETP
// arrondis. Montants en euros **non arrondis** (l'application arrondit à l'euro en sortie) ; un indicateur sans base vaut `null`, jamais 0.

const RANGS = [1, 2, 3, 4] as const
const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)

// --- Entrées ---

/** Une initiative vue par les calculs de période (V13-2 à V13-4). */
export type LignePeriode = {
  readonly initiative: IniId
  readonly portefeuille: string | null
  /** V13-3 : retenue dans une campagne de l'exercice, dans la campagne, pas `non_retenue`, pas un reliquat engagé (close ou abandonnée comprise : voir `finale`). */
  readonly retenue: boolean
  /** V13-3 (révisé après audit) : close ou abandonnée. Son consommé compte au passé (trimestres traités, passé, base réévaluée), jamais à l'avenir (trimestres non traités). */
  readonly finale: boolean
  /** Non retenue au sens de `estNonRetenueSurExercice` (comprend les initiatives sans budget) : un seul compteur pour l'arbitrage, le bandeau et la Roadmap. */
  readonly nonRetenue: boolean
  /** V13-4 : projetée (dans la campagne, pas `non_retenue`) et non retenue ; vivante, pas un reliquat. */
  readonly projetee: boolean
  /** RG-BUD-18 : reliquat engagé (déjà retiré du disponible). */
  readonly reliquat: boolean
  /**
   * Consommation des quatre trimestres de l'exercice, par rang : build (phasage F02 ou phasage revu F14) **+ run nouveau** du trimestre (Q7, V13-14 révisé :
   * le run nouveau de l'année est porté par le budget projet ; même répartition que les barres de la vue Budget, `runParTrimestre`).
   */
  readonly consommation: readonly number[]
  /** Run nouveau des quatre trimestres (compris dans `consommation`), pour la consolidation « run de l'année » de l'annuelle. */
  readonly runTrimestre: readonly number[]
  /** Build + run des quatre trimestres d'un reliquat engagé (0 sinon) : ce que la barre de la vue Budget hachure (V13-10). */
  readonly reliquatTrimestre: readonly number[]
  /** Build + run nouveau de l'exercice (`totalExercice` de F02). */
  readonly montantExercice: number
  readonly runExercice: number
  /** UX-E04-F21 (RG-VEN-04) : part CAPEX du build de chaque trimestre (`build × part`, `part` = capex ÷ build de l'exercice) ; le run nouveau est toujours OPEX. */
  readonly capexTrimestre: readonly number[]
  /** Part CAPEX du build de l'exercice (`compositionExercice.capex`, accompagnement compris) ; le reste de `montantExercice` est OPEX. */
  readonly capexExercice: number
}

/** Bilan figé d'une campagne de période clôturée (RG-PER-03) : lu du bilan écrit par la clôture (F15 V15-1, `bilansFiges`). */
export type BilanFige = { readonly parPortefeuille: Readonly<Record<string, { readonly base: number | null; readonly retenu: number }>> }

export type CadrePeriode = {
  readonly exercice: Pick<Exercice, 'id' | 'annee' | 'debutMois' | 'portefeuilles' | 'campagnes'>
  /** Disponible de l'exercice (F01) ; nul si l'enveloppe globale n'est pas saisie (RG-PER-13). */
  readonly disponible: number | null
  /** Réserve non affectée (F01 RG-EXE-03) ; nulle avec le disponible. */
  readonly reserve: number | null
  /** Run existant de l'exercice (F01), pour la consolidation « run de l'année » (affichage seulement : le disponible ne retire que lui). */
  readonly runExistant: number
  readonly bilans: Partial<Record<PeriodeCampagne, BilanFige>>
}

const FINALS: readonly string[] = ['cloturee', 'abandonnee']

/** V13-2 à V13-4 : la ligne de période d'une initiative pour un exercice. */
export const lignePeriode = (
  exercice: ExerciceId,
  i: Pick<Initiative, 'id' | 'portefeuille' | 'campagneRetenue' | 'statut'>,
  m: Pick<MontantsInitiative, 'dansLaCampagne' | 'statutBudget' | 'reliquatEngage' | 'trimestresExercice' | 'totalExercice' | 'runExercice' | 'buildExercice' | 'compositionExercice'>,
): LignePeriode => {
  const finale = FINALS.includes(i.statut)
  const compte = !m.reliquatEngage && estProjetee(m)
  const retenue = compte && estRetenueSurExercice(i, exercice)
  const partCapex = m.buildExercice > 0 ? m.compositionExercice.capex / m.buildExercice : 0
  return {
    initiative: i.id, portefeuille: i.portefeuille, retenue, finale, nonRetenue: estNonRetenueSurExercice(i, m, exercice), projetee: compte && !retenue && !finale, reliquat: m.reliquatEngage,
    consommation: RANGS.map((r) => m.trimestresExercice[r - 1]?.total ?? 0),
    runTrimestre: RANGS.map((r) => m.trimestresExercice[r - 1]?.run ?? 0),
    reliquatTrimestre: RANGS.map((r) => (m.reliquatEngage ? (m.trimestresExercice[r - 1]?.total ?? 0) : 0)),
    montantExercice: m.totalExercice,
    runExercice: m.runExercice,
    capexTrimestre: RANGS.map((r) => ((m.trimestresExercice[r - 1]?.build ?? 0)) * partCapex),
    capexExercice: m.compositionExercice.capex,
  }
}

// --- Portefeuilles ---

export const enveloppeDe = (cadre: CadrePeriode, p: string | null): number | null => (p === null ? null : (cadre.exercice.portefeuilles.find((x) => x.portefeuille === p)?.enveloppe ?? null))
const codes = (cadre: CadrePeriode): readonly string[] => cadre.exercice.portefeuilles.map((p) => p.portefeuille)
/** `p` nul : les initiatives sans portefeuille ou d'un portefeuille absent des paramètres de l'exercice. */
const duPortefeuille = (cadre: CadrePeriode, p: string | null) => (l: LignePeriode): boolean =>
  p === null ? l.portefeuille === null || !codes(cadre).includes(l.portefeuille) : l.portefeuille === p

/**
 * RG-PER-01, 03 : consommation des retenues comptées d'un portefeuille sur des rangs de l'exercice. `avenir` : rangs à venir (trimestres non traités), où une
 * initiative close ou abandonnée ne consomme plus ; sinon (passé, trimestres traités) elle compte (V13-3 révisé).
 */
export const consommationPortefeuille = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string | null, rangs: readonly number[], avenir = false): number =>
  somme(lignes.filter((l) => l.retenue && !(avenir && l.finale) && duPortefeuille(cadre, p)(l)).flatMap((l) => rangs.map((r) => l.consommation[r - 1] ?? 0)))

const campagnesDePeriode = (cadre: CadrePeriode, p: string) => cadre.exercice.campagnes.filter((c) => c.periode !== 'annuelle' && c.portefeuilles.includes(p))

/** La campagne de période du portefeuille qui couvre ce rang (en cours ou clôturée : aucune n'est « prévue » dans le fichier). */
export const campagneDuRang = (cadre: CadrePeriode, p: string, rang: number): Campagne | undefined => campagnesDePeriode(cadre, p).find((c) => rangsPeriode(c.periode).includes(rang))

/** RG-PER-08 : trimestre traité pour le portefeuille (couvert par une de ses campagnes de période). */
export const estTraite = (cadre: CadrePeriode, p: string | null, rang: number): boolean => p !== null && campagneDuRang(cadre, p, rang) !== undefined

/** Le bilan figé d'un portefeuille d'une campagne clôturée (base et retenu affichés, repère de ses trimestres : V15-2). */
const bilanDe = (cadre: CadrePeriode, periode: PeriodeCampagne, p: string) =>
  campagneDe(cadre.exercice, periode)?.etat === 'cloturee' ? (cadre.bilans[periode]?.parPortefeuille[p] ?? null) : null

/**
 * RG-PER-05 (révisé par F15 Q3, F13 Q5) : passé du portefeuille avant le début de `periode` = consommation constatée des retenues sur les trimestres d'avant,
 * qu'ils aient été traités ou non. Le bilan figé d'une campagne clôturée n'y entre pas : une retenue tardive compte au passé (V15-2).
 */
export const passeAvant = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string, periode: PeriodeCampagne): number =>
  consommationPortefeuille(cadre, lignes, p, RANGS.filter((r) => r < debutPeriode(periode)))

/** RG-PER-06, Q4 : `(enveloppe − passé) × durée ÷ (5 − début)` en trimestres de l'exercice ; nulle sans enveloppe. */
export const basePortefeuille = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string, periode: PeriodeCampagne): number | null => {
  const enveloppe = enveloppeDe(cadre, p)
  if (enveloppe === null) return null
  return ((enveloppe - passeAvant(cadre, lignes, p, periode)) * dureePeriode(periode)) / (5 - debutPeriode(periode))
}

/** La base affichée : celle du bilan figé d'une campagne clôturée, sinon calculée. */
export const baseAffichee = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string, periode: PeriodeCampagne): number | null => {
  const b = bilanDe(cadre, periode, p)
  return b !== null ? b.base : basePortefeuille(cadre, lignes, p, periode)
}

// --- Synthèse d'une campagne ---

export const PortefeuilleCampagne = z.strictObject({
  portefeuille: CodeParametre,
  enveloppe: z.number().nullable(),
  passe: z.number(),
  base: z.number().nullable(),
  retenu: z.number(),
  ecart: z.number().nullable(),
})
export type PortefeuilleCampagne = z.infer<typeof PortefeuilleCampagne>

export const SyntheseDeCampagne = z.strictObject({
  campagne: CampagneId,
  periode: PeriodeCampagne,
  nature: NatureCampagne,
  etat: EtatCampagne,
  trimestres: z.array(Trimestre),
  base: z.number().nullable(),
  retenu: z.number(),
  ecart: z.number().nullable(),
  /**
   * Annuelle seulement (RG-PER-04) : retenu des retenues, projeté des projetées (build + run nouveau, Q7), reste à affecter = disponible − (retenu + projeté) ;
   * `run` : consolidation d'affichage du run de l'année = run existant + run nouveau des retenues et projetées (Q7 ; aucun double compte : le disponible ne retire que l'existant).
   */
  annuelle: z.strictObject({
    retenu: z.number(), projete: z.number(), resteAAffecter: z.number().nullable(),
    run: z.strictObject({ existant: z.number(), nouveau: z.number(), annee: z.number() }),
  }).nullable(),
  portefeuilles: z.array(PortefeuilleCampagne),
})
export type SyntheseDeCampagne = z.infer<typeof SyntheseDeCampagne>

/** Montant de l'exercice (build + run nouveau) compté pour une ligne : en entier, sauf une initiative close ou abandonnée, comptée sur les seuls trimestres traités de son portefeuille. */
const montantCompte = (cadre: CadrePeriode, l: LignePeriode, run = false): number => {
  const parRang = run ? l.runTrimestre : l.consommation
  return l.finale ? somme(RANGS.filter((r) => estTraite(cadre, l.portefeuille, r)).map((r) => parRang[r - 1] ?? 0)) : run ? l.runExercice : l.montantExercice
}
const montantDe = (cadre: CadrePeriode, lignes: readonly LignePeriode[], filtre: (l: LignePeriode) => boolean, run = false): number =>
  somme(lignes.filter(filtre).map((l) => montantCompte(cadre, l, run)))

/**
 * RG-PER-03, 04, 06, 07 : base, retenu et écart d'une campagne de l'exercice (`undefined` si elle n'existe pas). Période : par portefeuille, base de RG-PER-06
 * (ou du bilan figé), retenu = consommation de ses trimestres (ou du bilan) ; base = Σ des bases non nulles (nulle si aucune), écart = retenu des portefeuilles
 * qui ont une base − base (V13-7). Annuelle : base = disponible, retenu = build + run nouveau de l'exercice des retenues et des projetées (Q7).
 */
export const syntheseDeCampagne = (cadre: CadrePeriode, lignes: readonly LignePeriode[], periode: PeriodeCampagne): SyntheseDeCampagne | undefined => {
  const c = campagneDe(cadre.exercice, periode)
  if (c === undefined) return undefined
  const entete = { campagne: idCampagne(cadre.exercice.id, periode), periode, etat: c.etat, trimestres: trimestresPeriode(cadre.exercice, periode) }
  if (periode === 'annuelle') {
    const retenu = montantDe(cadre, lignes, (l) => l.retenue)
    const projete = montantDe(cadre, lignes, (l) => l.projetee)
    const runNouveau = montantDe(cadre, lignes, (l) => l.retenue || l.projetee, true)
    const portefeuilles = cadre.exercice.portefeuilles.map((x): PortefeuilleCampagne => {
      const r = montantDe(cadre, lignes, (l) => (l.retenue || l.projetee) && l.portefeuille === x.portefeuille)
      return { portefeuille: x.portefeuille, enveloppe: x.enveloppe, passe: 0, base: x.enveloppe, retenu: r, ecart: x.enveloppe === null ? null : r - x.enveloppe }
    })
    const d = cadre.disponible
    return {
      ...entete, nature: 'annuelle', base: d, retenu: retenu + projete, ecart: d === null ? null : retenu + projete - d,
      annuelle: {
        retenu, projete, resteAAffecter: d === null ? null : d - retenu - projete,
        run: { existant: cadre.runExistant, nouveau: runNouveau, annee: cadre.runExistant + runNouveau },
      }, portefeuilles,
    }
  }
  const portefeuilles = c.portefeuilles.map((p): PortefeuilleCampagne => {
    const bilan = bilanDe(cadre, periode, p)
    const base = baseAffichee(cadre, lignes, p, periode)
    const retenu = bilan?.retenu ?? consommationPortefeuille(cadre, lignes, p, rangsPeriode(periode))
    return { portefeuille: p, enveloppe: enveloppeDe(cadre, p), passe: passeAvant(cadre, lignes, p, periode), base, retenu, ecart: base === null ? null : retenu - base }
  })
  const avecBase = portefeuilles.filter((x) => x.base !== null)
  const base = avecBase.length === 0 ? null : somme(avecBase.map((x) => x.base ?? 0))
  return {
    ...entete, nature: 'periode', base, retenu: somme(portefeuilles.map((x) => x.retenu)), ecart: base === null ? null : somme(avecBase.map((x) => x.retenu)) - base,
    annuelle: null, portefeuilles,
  }
}

/** F16 RG-VEX-05 : montant de l'exercice des projetées (non retenues) d'un portefeuille (`undefined` : tous ; `null` : sans portefeuille de l'exercice). */
export const montantProjete = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p?: string | null): number =>
  montantDe(cadre, lignes, (l) => l.projetee && (p === undefined || duPortefeuille(cadre, p)(l)))

/** UX-E04-F18, F19 : montant de l'exercice des retenues d'un portefeuille (`undefined` : tous ; `null` : sans portefeuille de l'exercice), symétrique de `montantProjete`. */
export const montantRetenu = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p?: string | null): number =>
  montantDe(cadre, lignes, (l) => l.retenue && (p === undefined || duPortefeuille(cadre, p)(l)))

/** Les synthèses de toutes les campagnes de l'exercice, dans l'ordre du fichier (annuelle, T1 à T4, S1, S2). */
export const synthesesDeCampagnes = (cadre: CadrePeriode, lignes: readonly LignePeriode[]): SyntheseDeCampagne[] =>
  cadre.exercice.campagnes.flatMap((c) => syntheseDeCampagne(cadre, lignes, c.periode) ?? [])

// --- Base réévaluée, base d'un trimestre, atterrissage ---

/** Q1 : `max(0, enveloppe − consommé des trimestres traités) ÷ trimestres non traités` ; nulle sans enveloppe ; 0 si tous les trimestres sont traités. */
export const baseReevaluee = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string | null): number | null => {
  const enveloppe = enveloppeDe(cadre, p)
  if (enveloppe === null || p === null) return null
  const traites = RANGS.filter((r) => estTraite(cadre, p, r))
  const restants = RANGS.length - traites.length
  return restants === 0 ? 0 : Math.max(0, enveloppe - consommationPortefeuille(cadre, lignes, p, traites)) / restants
}

/** Q3 : base d'un trimestre pour un portefeuille : base de sa campagne de période (bilan figé si clôturée) ÷ ses trimestres, sinon base réévaluée ; nulle sans enveloppe. */
export const baseTrimestre = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string | null, rang: number): number | null => {
  if (p === null || enveloppeDe(cadre, p) === null) return null
  const c = campagneDuRang(cadre, p, rang)
  if (c === undefined) return baseReevaluee(cadre, lignes, p)
  const base = baseAffichee(cadre, lignes, p, c.periode)
  return base === null ? null : base / dureePeriode(c.periode)
}

/** V13-10 : repère d'un trimestre de la vue Budget = Σ des bases du trimestre des portefeuilles + reliquats du trimestre ; nul si aucun portefeuille n'a de base. */
export const repereTrimestre = (cadre: CadrePeriode, lignes: readonly LignePeriode[], rang: number): number | null => {
  const bases = codes(cadre).map((p) => baseTrimestre(cadre, lignes, p, rang)).filter((b): b is number => b !== null)
  return bases.length === 0 ? null : somme(bases) + somme(lignes.map((l) => l.reliquatTrimestre[rang - 1] ?? 0))
}

export const TrimestreAtterrissage = z.strictObject({ rang: z.number().int(), traite: z.boolean(), consommation: z.number(), base: z.number().nullable(), atterri: z.number() })
export const AtterrissagePortefeuille = z.strictObject({
  /** Nul : l'engagé des initiatives sans portefeuille de l'exercice. */
  portefeuille: CodeParametre.nullable(),
  enveloppe: z.number().nullable(),
  baseReevaluee: z.number().nullable(),
  /** Consommé des trimestres traités. */
  consomme: z.number(),
  /** Trimestres non traités : `max(base réévaluée, consommation)` (sans enveloppe : la consommation). */
  restant: z.number(),
  total: z.number(),
  ecart: z.number().nullable(),
  trimestres: z.array(TrimestreAtterrissage).length(4),
})
export type AtterrissagePortefeuille = z.infer<typeof AtterrissagePortefeuille>

export const AtterrissageExercice = z.strictObject({
  disponible: z.number().nullable(),
  /** Consommé des trimestres traités, portefeuilles avec enveloppe. */
  engage: z.number(),
  /** Trimestres non traités, portefeuilles avec enveloppe. */
  restant: z.number(),
  /** Engagé (quatre trimestres) des portefeuilles sans enveloppe et des initiatives sans portefeuille de l'exercice (Q4). */
  sansEnveloppe: z.number(),
  reserve: z.number().nullable(),
  /** Q4 : `max(réserve, engagé sans enveloppe)` : l'engagé sans enveloppe est pris d'abord sur la réserve. */
  reserveComptee: z.number().nullable(),
  /** `engage + restant + reserveComptee` ; nul sans disponible (RG-PER-13). */
  total: z.number().nullable(),
  ecart: z.number().nullable(),
  /** Écart rapporté au disponible (0,1 = +10 %) ; nul sans disponible (F16 : pastille de l'atterrissage). */
  ecartPart: z.number().nullable(),
  /** RG-PER-11 : projection de l'annuelle = build + run nouveau de l'exercice des retenues et des projetées. */
  projection: z.number(),
  portefeuilles: z.array(AtterrissagePortefeuille),
})
export type AtterrissageExercice = z.infer<typeof AtterrissageExercice>

/** RG-PER-09, 10, Q1, Q4 : atterrissage à périmètre constant d'un portefeuille (`null` : sans portefeuille de l'exercice). */
export const atterrissagePortefeuille = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string | null): AtterrissagePortefeuille => {
  const enveloppe = enveloppeDe(cadre, p)
  const bq = baseReevaluee(cadre, lignes, p)
  // Décision porteur (15 déc., remplace F13 Q1 du 6 déc.) : la base d'un trimestre à venir est fixe (enveloppe ÷ 4) ; un dépassement constaté sur un trimestre
  // traité n'est pas absorbé par les suivants, il s'ajoute (100 sur 4 trimestres, un trimestre à 40 : atterrissage 115, +15).
  const baseFixe = enveloppe === null ? null : enveloppe / RANGS.length
  const trimestres = RANGS.map((rang) => {
    const traite = estTraite(cadre, p, rang)
    // V13-3 révisé : trimestre traité, tout le consommé (closes comprises) ; à venir, les closes et abandonnées ne consomment plus.
    const consommation = consommationPortefeuille(cadre, lignes, p, [rang], !traite)
    return { rang, traite, consommation, base: baseTrimestre(cadre, lignes, p, rang), atterri: traite || baseFixe === null ? consommation : Math.max(baseFixe, consommation) }
  })
  // Décision porteur (13 déc.) : l'atterrissage est celui du retenu, il peut dépasser le budget mais jamais descendre sous le retenu ;
  // un trimestre non engagé prend toujours sa part (base réévaluée) ; l'écart éventuel au retenu est porté par le dernier trimestre à venir.
  const retenu = montantRetenu(cadre, lignes, p)
  const brut = somme(trimestres.map((t) => t.atterri))
  const manque = Math.max(0, retenu - brut)
  const dernierAVenir = trimestres.reduce((k, t, i) => (t.traite ? k : i), -1)
  const ajuste = trimestres.map((t, i) => (i === dernierAVenir ? { ...t, atterri: t.atterri + manque } : t))
  const consomme = somme(ajuste.filter((t) => t.traite).map((t) => t.atterri)) + (dernierAVenir === -1 ? manque : 0)
  const restant = somme(ajuste.filter((t) => !t.traite).map((t) => t.atterri))
  const total = consomme + restant
  return { portefeuille: p, enveloppe, baseReevaluee: bq, consomme, restant, total, ecart: enveloppe === null ? null : total - enveloppe, trimestres: ajuste }
}

/** RG-PER-09 à 11, 13 : atterrissage de l'exercice ; le groupe « sans portefeuille » n'apparaît que s'il a de l'engagé. */
export const atterrissageExercice = (cadre: CadrePeriode, lignes: readonly LignePeriode[]): AtterrissageExercice => {
  const sansPortefeuille = lignes.some((l) => l.retenue && duPortefeuille(cadre, null)(l))
  const portefeuilles = [...codes(cadre).map((p) => atterrissagePortefeuille(cadre, lignes, p)), ...(sansPortefeuille ? [atterrissagePortefeuille(cadre, lignes, null)] : [])]
  const avec = portefeuilles.filter((x) => x.enveloppe !== null)
  const engage = somme(avec.map((x) => x.consomme))
  const restant = somme(avec.map((x) => x.restant))
  const sansEnveloppe = somme(portefeuilles.filter((x) => x.enveloppe === null).map((x) => x.total))
  const reserveComptee = cadre.reserve === null ? null : Math.max(cadre.reserve, sansEnveloppe)
  const total = cadre.disponible === null || reserveComptee === null ? null : engage + restant + reserveComptee
  return {
    disponible: cadre.disponible, engage, restant, sansEnveloppe, reserve: cadre.reserve, reserveComptee, total,
    ecart: total === null || cadre.disponible === null ? null : total - cadre.disponible,
    ecartPart: total === null || cadre.disponible === null || cadre.disponible === 0 ? null : (total - cadre.disponible) / cadre.disponible,
    projection: montantDe(cadre, lignes, (l) => l.retenue || l.projetee), portefeuilles,
  }
}

// --- ETP arrondis (RG-PER-12) ---

export const EtpArrondi = z.strictObject({ calcule: z.number(), arrondi: z.number() })
export type EtpArrondi = z.infer<typeof EtpArrondi>

/** RG-PER-12 : arrondi au demi-ETP supérieur, sans bruit flottant (centièmes entiers d'abord) : 0,35 → 0,5 ; 4,67 → 5 ; 2 → 2 ; 0,51 → 1. */
export const arrondirEtp = (v: number): number => {
  const centiemes = Math.round(v * 100)
  return Math.ceil(centiemes / 50) / 2
}

/** RG-PER-12 : chaque valeur arrondie ; le total est la **somme des arrondis** (pas l'arrondi de la somme). */
export const etpArrondis = (valeurs: readonly number[]): { readonly valeurs: EtpArrondi[]; readonly total: EtpArrondi } => {
  const arrondies = valeurs.map((v) => ({ calcule: v, arrondi: arrondirEtp(v) }))
  return { valeurs: arrondies, total: { calcule: somme(valeurs), arrondi: somme(arrondies.map((x) => x.arrondi)) } }
}
