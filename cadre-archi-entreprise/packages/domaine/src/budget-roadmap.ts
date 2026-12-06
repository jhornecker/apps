import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { ExerciceId, IniId } from './id.ts'
import { Etp, MontantEuros, MontantSigne, NatureRun, Pourcentage, type RunInitiative } from './budget.ts'
import { arrondi2 } from './capacite.ts'
import { capacitePortefeuille, capaciteTotale, tjDuPortefeuille } from './budget-exercice.ts'
import { AgregatsCapexOpex, TRIMESTRES_HORIZON, trimestresHorizon, type ContexteMontants, type InitiativeMontants, type TrimestreHorizon } from './budget-montants.ts'
import { estDatee, perimetre, type LigneCampagne, type LigneEnveloppeSansCapacite, type PerimetreCampagne } from './budget-campagne.ts'
import { indexDe, Trimestre, trimestreDe } from './consolidation.ts'
import { comparerIds } from './ordre-ids.ts'
import type { Exercice } from './objets/exercice.ts'
import { Priorite } from './priorisation.ts'

// Roadmap pendant la campagne (UX-E04-F09) : frise, budget par trimestre, charge en ETP face à la capacité. RG-ROA-01 à 15.
// Un seul modèle de charge : les ETP viennent du budget (F02, RG-BUD-13 et 14), étendus aux huit trimestres de l'horizon (V9-1).
// Fonctions pures et déterministes. Les sorties sont **arrondies** (euros à l'euro, ETP à deux décimales) après les sommes, jamais avant.

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)
const r = Math.round
const r2 = arrondi2
const SEUIL_TRIMESTRE_VIDE = 0.05

// --- Schémas ---

export const Contributeur = z.strictObject({ initiative: IniId, titre: z.string(), valeur: z.number(), nature: z.string().nullable() })
export type Contributeur = z.infer<typeof Contributeur>

export const BlocRoadmap = z.strictObject({
  initiative: IniId,
  titre: z.string(),
  portefeuille: CodeParametre.nullable(),
  priorite: Priorite,
  reliquat: z.boolean(),
  datee: z.boolean(),
  etalee: z.boolean(),
  /** `|alloué − demandé| > 0,5` : à la hausse comme à la baisse (L6). */
  ajustee: z.boolean(),
  debut: Trimestre,
  fin: Trimestre,
  colonne: z.number().int().min(0).max(TRIMESTRES_HORIZON - 1),
  etendue: z.number().int().min(1).max(TRIMESTRES_HORIZON),
  coupeAvant: z.boolean(),
  coupeApres: z.boolean(),
  buildExercice: MontantEuros,
  totalExercice: MontantEuros,
  coutTotalAlloue: MontantEuros,
  coutTotalDemande: MontantEuros,
  report: MontantEuros,
  chargeInterneJhExercice: z.number(),
  dependancesNonTenues: z.array(IniId),
  annotation: z.string().nullable(),
  empreinte: z.string(),
  deplacable: z.boolean(),
})
export type BlocRoadmap = z.infer<typeof BlocRoadmap>

export const BandeRoadmap = z.strictObject({ portefeuille: CodeParametre.nullable(), aPlacer: z.number().int(), sansDate: z.number().int(), blocs: z.array(BlocRoadmap) })
export type BandeRoadmap = z.infer<typeof BandeRoadmap>

export const RoadmapCampagne = z.strictObject({
  exercice: ExerciceId,
  trimestres: z.array(Trimestre).length(TRIMESTRES_HORIZON),
  bandes: z.array(BandeRoadmap),
})
export type RoadmapCampagne = z.infer<typeof RoadmapCampagne>

export const TrimestreBudget = z.strictObject({
  trimestre: Trimestre,
  dansExercice: z.boolean(),
  portefeuilles: z.array(z.strictObject({ portefeuille: CodeParametre.nullable(), reliquats: MontantEuros, nouvelles: MontantEuros, contributeurs: z.array(Contributeur) })),
  runInduit: MontantSigne,
  contributeursRun: z.array(Contributeur),
  total: MontantSigne,
})
export type TrimestreBudget = z.infer<typeof TrimestreBudget>

export const EngageSuivant = z.strictObject({ initiative: IniId, titre: z.string(), nature: z.enum(['engage_reconduit', 'reste_a_faire_projete']), montant: MontantEuros })
export const RunBasculant = z.strictObject({ initiative: IniId, titre: z.string(), nature: NatureRun, montantAnnuel: MontantSigne })
export type EngageSuivant = z.infer<typeof EngageSuivant>
export type RunBasculant = z.infer<typeof RunBasculant>

export const IndicateursBudget = z.strictObject({
  /** Nuls tant que l'enveloppe globale n'est pas saisie (le disponible est alors indéfini). */
  budgetProjets: MontantSigne.nullable(),
  projete: MontantSigne,
  ecart: MontantSigne.nullable(),
  runInduit: MontantSigne,
  engageSuivant: MontantSigne,
})
export type IndicateursBudget = z.infer<typeof IndicateursBudget>

export const LigneTableauBudget = z.strictObject({
  portefeuille: CodeParametre.nullable(),
  nature: z.enum(['nouvelles', 'reliquats']),
  parTrimestre: z.array(MontantSigne).length(4),
  total: MontantSigne,
  enveloppe: MontantEuros.nullable(),
  ecart: MontantSigne.nullable(),
})
export type LigneTableauBudget = z.infer<typeof LigneTableauBudget>

export const RoadmapBudget = z.strictObject({
  exercice: ExerciceId,
  trimestres: z.array(TrimestreBudget).length(TRIMESTRES_HORIZON),
  repere: MontantSigne.nullable(),
  indicateurs: IndicateursBudget,
  tableau: z.array(LigneTableauBudget),
  suivant: z.strictObject({ engages: z.array(EngageSuivant), runBasculant: z.array(RunBasculant) }),
  capexOpex: AgregatsCapexOpex,
})
export type RoadmapBudget = z.infer<typeof RoadmapBudget>

export const TendanceCharge = z.enum(['croissance', 'decroissance', 'stable'])
export type TendanceCharge = z.infer<typeof TendanceCharge>
export const ConseilCharge = z.enum(['recrutement', 'renfort_temporaire', 'absorbable'])
export type ConseilCharge = z.infer<typeof ConseilCharge>

export const StatsCharge = z.strictObject({
  moyenne: Etp,
  pic: Etp,
  ratioPicMoyenne: z.number(),
  trimestresAuDessus: z.number().int(),
  plusForteMontee: z.number(),
  plusForteDescente: z.number(),
  etpTemporaires: Etp,
  coutDuPic: MontantEuros,
  pente: z.number(),
  tendance: TendanceCharge,
  conseil: ConseilCharge,
})
export type StatsCharge = z.infer<typeof StatsCharge>

export const SerieCharge = z.strictObject({
  /** Nul : le total du périmètre. */
  portefeuille: CodeParametre.nullable(),
  capaciteEtp: Etp.nullable(),
  trimestres: z
    .array(z.strictObject({ trimestre: Trimestre, besoin: Etp, depasse: z.boolean(), variation: z.enum(['montee', 'descente']).nullable(), contributeurs: z.array(Contributeur) }))
    .length(TRIMESTRES_HORIZON),
  stats: StatsCharge,
})
export type SerieCharge = z.infer<typeof SerieCharge>

export const SansCompensation = z.strictObject({ trimestre: Trimestre, surcharges: z.array(CodeParametre), sousCharges: z.array(CodeParametre) })
export const PoolTransverse = z.strictObject({
  code: CodeParametre,
  pourcentage: Pourcentage,
  capaciteEtp: Etp.nullable(),
  charge: z.array(Etp).length(TRIMESTRES_HORIZON),
  depasse: z.array(z.boolean()).length(TRIMESTRES_HORIZON),
})
export type PoolTransverse = z.infer<typeof PoolTransverse>

export const RoadmapCapacitaire = z.strictObject({
  exercice: ExerciceId,
  selection: CodeParametre.nullable(),
  series: z.array(SerieCharge),
  total: SerieCharge,
  sansCompensation: z.array(SansCompensation),
  transverses: z.array(PoolTransverse),
  plafondMonteePct: Pourcentage,
  /** Rôle et exercice ouvert, annoncés par le serveur. */
  droits: z.strictObject({ lisser: z.boolean() }),
})
export type RoadmapCapacitaire = z.infer<typeof RoadmapCapacitaire>

// --- Entrée commune ---

/** Une ligne de campagne avec ce qu'il faut pour les huit trimestres (RG-ROA-01), pour la frise et pour rejouer un calcul (lissage). */
export type LigneHorizon = LigneCampagne & {
  readonly source: InitiativeMontants
  readonly ctx: ContexteMontants
  readonly horizon: readonly TrimestreHorizon[]
}

/** Assemble une ligne de campagne et les huit trimestres de l'initiative. */
export const ligneHorizon = (l: LigneCampagne, source: InitiativeMontants, ctx: ContexteMontants): LigneHorizon => ({ ...l, source, ctx, horizon: trimestresHorizon(source, l.montants, ctx) })

/** Les huit trimestres de l'horizon : l'exercice (dont `premier` est le premier trimestre), puis les quatre suivants (V9-2). */
export const trimestresDeLHorizon = (premier: Trimestre): Trimestre[] => Array.from({ length: TRIMESTRES_HORIZON }, (_, k) => trimestreDe(indexDe(premier) + k))

/** Retenues datées (hors « à placer ») et reliquats : le périmètre de la frise et de la charge (RG-CAD-01). */
export const datees = (lignes: readonly LigneHorizon[]): LigneHorizon[] => {
  const p: PerimetreCampagne = perimetre(lignes)
  return p.retenues.filter((l) => l.montants.reliquatEngage || estDatee(l.montants)).flatMap((l) => lignes.filter((x) => x.initiative === l.initiative))
}

const retenues = (lignes: readonly LigneHorizon[]): LigneHorizon[] => {
  const ids = new Set(perimetre(lignes).retenues.map((l) => l.initiative))
  return lignes.filter((l) => ids.has(l.initiative))
}

// --- Frise ---

export type ExtrasBloc = { readonly empreinte: string; readonly annotation: string | null; readonly deplacable: boolean; readonly dependancesNonTenues: readonly IniId[] }

/**
 * RG-ROA-02 : position d'une initiative dans l'horizon. `debut` / `fin` = début effectif et fin effective (durée allongée par un étalement) ;
 * `colonne` = rang du début dans l'horizon (0 si avant) ; `etendue` = trimestres du bloc dans l'horizon ; nul (non rendu) si le bloc est tout entier hors horizon.
 */
export const blocRoadmap = (l: LigneHorizon, horizon: readonly Trimestre[], extras: ExtrasBloc): BlocRoadmap | null => {
  const m = l.montants
  const premier = horizon[0]
  const dernier = horizon[horizon.length - 1]
  if (m.debutEffectif === null || m.finEffective === null || premier === undefined || dernier === undefined) return null
  const d = indexDe(m.debutEffectif)
  const f = indexDe(m.finEffective)
  const h0 = indexDe(premier)
  const h1 = indexDe(dernier)
  if (f < h0 || d > h1) return null
  return {
    initiative: l.initiative, titre: l.titre, portefeuille: l.portefeuille, priorite: l.priorite, reliquat: m.reliquatEngage, datee: estDatee(m) || m.reliquatEngage,
    etalee: m.etalee, ajustee: Math.abs(m.reduction) > 0.5, debut: m.debutEffectif, fin: m.finEffective, colonne: Math.max(0, d - h0), etendue: Math.min(f, h1) - Math.max(d, h0) + 1,
    coupeAvant: d < h0, coupeApres: f > h1, buildExercice: r(m.buildExercice), totalExercice: r(m.totalExercice), coutTotalAlloue: r(m.coutTotalAlloue), coutTotalDemande: r(m.coutTotalDemande),
    report: r(m.report), chargeInterneJhExercice: r2(somme(l.horizon.slice(0, 4).map((q) => q.chargeInterneJh))), dependancesNonTenues: [...extras.dependancesNonTenues],
    annotation: extras.annotation, empreinte: extras.empreinte, deplacable: extras.deplacable,
  }
}

/**
 * RG-ROA-03 : une bande par portefeuille de l'exercice (puis « sans portefeuille » si non vide). `blocs` : retenues ayant un début effectif, triées par début puis
 * ID (`datee: false` pour les « à placer », en fantôme) ; `aPlacer` : retenues non datées, hors reliquats ; `sansDate` : parmi elles, celles sans date souhaitée (aucun bloc).
 */
export const bandesRoadmap = (
  lignes: readonly LigneHorizon[], codes: readonly string[], horizon: readonly Trimestre[], extras: (l: LigneHorizon) => ExtrasBloc, portefeuille: string | null = null,
): BandeRoadmap[] => {
  const toutes = retenues(lignes)
  const bandes: (string | null)[] = [...codes]
  if (toutes.some((l) => l.portefeuille === null)) bandes.push(null)
  return bandes
    .filter((code) => portefeuille === null || code === portefeuille)
    .map((code): BandeRoadmap => {
      const deLaBande = toutes.filter((l) => l.portefeuille === code)
      const nonDatees = deLaBande.filter((l) => !l.montants.reliquatEngage && !estDatee(l.montants))
      const blocs = deLaBande
        .toSorted((a, b) => indexDe(a.montants.debutEffectif ?? '0000-T1') - indexDe(b.montants.debutEffectif ?? '0000-T1') || comparerIds(a.initiative, b.initiative))
        .flatMap((l) => {
          const b = blocRoadmap(l, horizon, extras(l))
          return b === null ? [] : [b]
        })
      return { portefeuille: code, aPlacer: nonDatees.length, sansDate: nonDatees.filter((l) => l.montants.debutEffectif === null).length, blocs }
    })
}

// --- Budget ---

/** Contributeurs d'une valeur : initiatives de valeur non nulle (après arrondi), par valeur décroissante puis ID. `etp` : deux décimales, sinon l'euro. */
const contributeurs = (lignes: readonly LigneHorizon[], valeur: (l: LigneHorizon) => number, etp = false, nature: (l: LigneHorizon) => string | null = () => null): Contributeur[] =>
  lignes
    .map((l) => ({ initiative: l.initiative, titre: l.titre, valeur: etp ? r2(valeur(l)) : r(valeur(l)), nature: nature(l) }))
    .filter((c) => c.valeur !== 0)
    .sort((a, b) => Math.abs(b.valeur) - Math.abs(a.valeur) || comparerIds(a.initiative, b.initiative))

/**
 * RG-ROA-05 : par trimestre et portefeuille, `reliquats` = Σ build des reliquats, `nouvelles` = Σ build des autres retenues (les « à placer » à leur date souhaitée) ;
 * `runInduit` = Σ run de toutes les retenues ; `total` = reliquats + nouvelles + run. Contributeurs : valeur non nulle, par valeur décroissante.
 */
export const budgetParTrimestre = (lignes: readonly LigneHorizon[], codes: readonly string[], trimestres: readonly Trimestre[]): TrimestreBudget[] => {
  const toutes = retenues(lignes)
  const bandes: (string | null)[] = [...codes]
  if (toutes.some((l) => l.portefeuille === null)) bandes.push(null)
  return Array.from({ length: TRIMESTRES_HORIZON }, (_, k): TrimestreBudget => {
    const buildDe = (l: LigneHorizon): number => l.horizon[k]?.build ?? 0
    const runDe = (l: LigneHorizon): number => l.horizon[k]?.run ?? 0
    const portefeuilles = bandes.map((code) => {
      const ici = toutes.filter((l) => l.portefeuille === code)
      const rel = ici.filter((l) => l.montants.reliquatEngage)
      const nouv = ici.filter((l) => !l.montants.reliquatEngage)
      return { portefeuille: code, reliquats: r(somme(rel.map(buildDe))), nouvelles: r(somme(nouv.map(buildDe))), contributeurs: contributeurs(ici, buildDe) }
    })
    return {
      trimestre: trimestres[k] ?? '0000-T1', dansExercice: k < 4, portefeuilles, runInduit: r(somme(toutes.map(runDe))),
      contributeursRun: contributeurs(toutes, runDe, false, (l) => l.source.run?.nature ?? null),
      total: r(somme(toutes.map((l) => buildDe(l) + runDe(l)))),
    }
  })
}

/**
 * RG-ROA-06 : `budgetProjets = disponible + reliquats` ; `projete` = Σ total des quatre trimestres de l'exercice ; `ecart = budgetProjets − projete` ;
 * `runInduit` = Σ du run induit de l'exercice ; `engageSuivant` = Σ total des quatre trimestres suivants. Nuls tant que le disponible l'est.
 */
export const indicateursBudget = (serie: readonly TrimestreBudget[], synthese: { readonly disponible: number | null; readonly reliquats: number }): IndicateursBudget => {
  const projete = somme(serie.slice(0, 4).map((t) => t.total))
  const budgetProjets = synthese.disponible === null ? null : r(synthese.disponible + synthese.reliquats)
  return {
    budgetProjets, projete: r(projete), ecart: budgetProjets === null ? null : r(budgetProjets - projete), runInduit: r(somme(serie.slice(0, 4).map((t) => t.runInduit))),
    engageSuivant: r(somme(serie.slice(4).map((t) => t.total))),
  }
}

/** Repère de la barre : budget des projets ÷ 4 (RG-ROA-06) ; nul sans budget des projets. */
export const repereBudget = (budgetProjets: number | null): number | null => (budgetProjets === null ? null : r(budgetProjets / 4))

/**
 * RG-ROA-07 : une ligne `nouvelles` par portefeuille de la synthèse (build + run des retenues hors reliquats, par trimestre de l'exercice), avec son
 * enveloppe et son écart (nul sur réserve) ; une ligne `reliquats` (build + run des reliquats). Invariant : Σ total(nouvelles) = `avecAPlacer` (F08).
 */
export const tableauBudget = (lignes: readonly LigneHorizon[], enveloppes: readonly LigneEnveloppeSansCapacite[]): LigneTableauBudget[] => {
  const toutes = retenues(lignes)
  const parTrimestre = (ici: readonly LigneHorizon[]): number[] => Array.from({ length: 4 }, (_, k) => r(somme(ici.map((l) => (l.horizon[k]?.build ?? 0) + (l.horizon[k]?.run ?? 0)))))
  const sortie: LigneTableauBudget[] = enveloppes.map((e) => {
    const ici = toutes.filter((l) => !l.montants.reliquatEngage && l.portefeuille === e.portefeuille)
    const t = ici.reduce((acc, l) => acc + l.montants.totalExercice, 0)
    return {
      portefeuille: e.portefeuille, nature: 'nouvelles', parTrimestre: parTrimestre(ici), total: r(t), enveloppe: e.enveloppe === null ? null : r(e.enveloppe),
      ecart: e.surReserve || e.enveloppe === null ? null : r(e.enveloppe - t),
    }
  })
  const rel = toutes.filter((l) => l.montants.reliquatEngage)
  sortie.push({ portefeuille: null, nature: 'reliquats', parTrimestre: parTrimestre(rel), total: r(somme(rel.map((l) => l.montants.totalExercice))), enveloppe: null, ecart: null })
  return sortie
}

/** RG-ROA-08 : retenues datées ou reliquats dont le report est positif ; `engage_reconduit` si reliquat ou engagée, sinon `reste_a_faire_projete`. */
export const engagesSurSuivant = (lignes: readonly LigneHorizon[]): EngageSuivant[] =>
  datees(lignes)
    .filter((l) => l.montants.report > 0.5)
    .map((l): EngageSuivant => ({
      initiative: l.initiative, titre: l.titre, nature: l.montants.reliquatEngage || l.montants.statutBudget === 'engagee' ? 'engage_reconduit' : 'reste_a_faire_projete', montant: r(l.montants.report),
    }))
    .sort((a, b) => comparerIds(a.initiative, b.initiative))

/** RG-ROA-09 : retenues datées ou reliquats dont le run compte dans l'exercice, pour leur montant **annuel** (négatif : décommissionnement). C'est ce que F10 bascule. */
export const runBasculant = (lignes: readonly LigneHorizon[]): RunBasculant[] =>
  datees(lignes)
    .filter((l) => Math.abs(l.montants.runExercice) > 0.5)
    .flatMap((l) => {
      const run: RunInitiative | null = l.source.run
      return run === null ? [] : [{ initiative: l.initiative, titre: l.titre, nature: run.nature, montantAnnuel: run.annuel }]
    })
    .sort((a, b) => comparerIds(a.initiative, b.initiative))

// --- Capacitaire ---

type SerieBrute = { readonly portefeuille: string | null; readonly capaciteEtp: number | null; readonly besoin: readonly number[]; readonly contributeurs: readonly (readonly Contributeur[])[] }

/**
 * RG-ROA-11 : besoin en ETP par trimestre de l'horizon = Σ ETP (RG-ROA-01) des retenues datées et des reliquats ; `depasse` quand la capacité est renseignée et dépassée.
 * `code` nul : le total du périmètre.
 */
const serieBrute = (lignes: readonly LigneHorizon[], code: string | null, capaciteEtp: number | null): SerieBrute => {
  const ici = datees(lignes).filter((l) => code === null || l.portefeuille === code)
  const etp = (l: LigneHorizon, k: number): number => l.horizon[k]?.chargeInterneEtp ?? 0
  return {
    portefeuille: code, capaciteEtp,
    besoin: Array.from({ length: TRIMESTRES_HORIZON }, (_, k) => somme(ici.map((l) => etp(l, k)))),
    contributeurs: Array.from({ length: TRIMESTRES_HORIZON }, (_, k) => contributeurs(ici, (l) => etp(l, k), true)),
  }
}

/** RG-ROA-12 : variations de besoin d'un trimestre au précédent, au-delà du plafond de montée (en % du besoin précédent). */
export const variations = (besoin: readonly number[], plafondPct: number): (('montee' | 'descente') | null)[] =>
  besoin.map((b, q) => {
    const prec = q === 0 ? 0 : (besoin[q - 1] ?? 0)
    if (q === 0 || prec <= 0) return null
    const delta = b - prec
    return Math.abs(delta) > (prec * plafondPct) / 100 ? (delta > 0 ? 'montee' : 'descente') : null
  })

/** RG-ROA-14 : tendance (pente de la charge) et conseil. */
export const tendanceEtConseil = (pente: number, trimestresAuDessus: number): { readonly tendance: TendanceCharge; readonly conseil: ConseilCharge } => ({
  tendance: pente > 0.3 ? 'croissance' : pente < -0.3 ? 'decroissance' : 'stable',
  conseil: pente > 0.3 && trimestresAuDessus > 2 ? 'recrutement' : trimestresAuDessus > 0 ? 'renfort_temporaire' : 'absorbable',
})

/**
 * RG-ROA-13 : statistiques d'une série. Trimestres non vides : besoin > 0,05. `moyenne` sur les non vides, `pic` = maximum, `ratioPicMoyenne`, `trimestresAuDessus`
 * (besoin > capacité), plus fortes montée et descente, `etpTemporaires = max(0, pic − capacité)`, `coutDuPic = ETP temporaires × coût d'intégration (jours) × TJ`,
 * `pente` = pente de la régression linéaire du besoin sur le rang des trimestres non vides (0 s'il y en a moins de deux).
 */
export const statsCharge = (besoin: readonly number[], capaciteEtp: number | null, coutIntegrationEtpJours: number, tj: number): StatsCharge => {
  const nonVides = besoin.filter((b) => b > SEUIL_TRIMESTRE_VIDE)
  const moyenne = nonVides.length === 0 ? 0 : somme(nonVides) / nonVides.length
  const pic = Math.max(0, ...besoin)
  const deltas = besoin.slice(1).map((b, q) => b - (besoin[q] ?? 0))
  const au = capaciteEtp === null ? 0 : besoin.filter((b) => b > capaciteEtp).length
  const temporaires = capaciteEtp === null ? 0 : Math.max(0, pic - capaciteEtp)
  let pente = 0
  if (nonVides.length >= 2) {
    const xm = (nonVides.length - 1) / 2
    const num = somme(nonVides.map((y, x) => (x - xm) * (y - moyenne)))
    const den = somme(nonVides.map((_, x) => (x - xm) ** 2))
    pente = num / den
  }
  return {
    moyenne: r2(moyenne), pic: r2(pic), ratioPicMoyenne: moyenne > 0 ? r2(pic / moyenne) : 0, trimestresAuDessus: au,
    plusForteMontee: r2(Math.max(0, ...deltas)), plusForteDescente: r2(Math.min(0, ...deltas)), etpTemporaires: r2(temporaires),
    coutDuPic: r(temporaires * coutIntegrationEtpJours * tj), pente: r2(pente), ...tendanceEtConseil(pente, au),
  }
}

const habiller = (b: SerieBrute, trimestres: readonly Trimestre[], plafondPct: number, cout: number, tj: number): SerieCharge => {
  const vars = variations(b.besoin, plafondPct)
  return {
    portefeuille: b.portefeuille, capaciteEtp: b.capaciteEtp === null ? null : r2(b.capaciteEtp),
    trimestres: trimestres.map((trimestre, k) => ({
      trimestre, besoin: r2(b.besoin[k] ?? 0), depasse: b.capaciteEtp !== null && (b.besoin[k] ?? 0) > b.capaciteEtp, variation: vars[k] ?? null, contributeurs: [...(b.contributeurs[k] ?? [])],
    })),
    stats: statsCharge(b.besoin, b.capaciteEtp, cout, tj),
  }
}

/** RG-ROA-11 à 14 : une série par portefeuille de l'exercice et le total du périmètre. */
export const seriesCharge = (
  lignes: readonly LigneHorizon[], exercice: Pick<Exercice, 'portefeuilles' | 'tjInterne' | 'plafondMonteeChargePct' | 'coutIntegrationEtpJours'>, codes: readonly string[], trimestres: readonly Trimestre[],
): { readonly series: SerieCharge[]; readonly total: SerieCharge } => {
  const series = codes.map((c) => habiller(serieBrute(lignes, c, capacitePortefeuille(exercice, c)), trimestres, exercice.plafondMonteeChargePct, exercice.coutIntegrationEtpJours, tjDuPortefeuille(exercice, c)))
  const total = habiller(serieBrute(lignes, null, capaciteTotale(exercice)), trimestres, exercice.plafondMonteeChargePct, exercice.coutIntegrationEtpJours, exercice.tjInterne)
  return { series, total }
}

/** RG-ROA-15 : un trimestre est listé si un portefeuille dépasse sa capacité pendant qu'un autre est sous 70 % de la sienne (pas de compensation, V8-7). */
export const sansCompensation = (series: readonly SerieCharge[]): z.infer<typeof SansCompensation>[] => {
  const premier = series[0]
  if (premier === undefined) return []
  return premier.trimestres.flatMap((q, k) => {
    const surcharges = series.filter((s) => s.capaciteEtp !== null && (s.trimestres[k]?.besoin ?? 0) > s.capaciteEtp).flatMap((s) => (s.portefeuille === null ? [] : [s.portefeuille]))
    const sousCharges = series.filter((s) => s.capaciteEtp !== null && s.capaciteEtp > 0 && (s.trimestres[k]?.besoin ?? 0) < 0.7 * s.capaciteEtp).flatMap((s) => (s.portefeuille === null ? [] : [s.portefeuille]))
    return surcharges.length > 0 && sousCharges.length > 0 ? [{ trimestre: q.trimestre, surcharges, sousCharges }] : []
  })
}

/** RG-ROA-15 : pools des fonctions transverses actives : `charge = Σ ETP transverse` (RG-ROA-01, base accompagnement compris, V9-9) du périmètre ; dépassement si la capacité est renseignée. */
export const poolsTransverses = (lignes: readonly LigneHorizon[], exercice: Pick<Exercice, 'transverses'>, portefeuille: string | null = null): PoolTransverse[] => {
  const ici = datees(lignes).filter((l) => portefeuille === null || l.portefeuille === portefeuille)
  return exercice.transverses.filter((f) => f.active).map((f) => {
    const brut = Array.from({ length: TRIMESTRES_HORIZON }, (_, k) => somme(ici.map((l) => l.horizon[k]?.transverses.find((t) => t.code === f.code)?.etp ?? 0)))
    return { code: f.code, pourcentage: f.pourcentage, capaciteEtp: f.capaciteEtp === null ? null : r2(f.capaciteEtp), charge: brut.map(r2), depasse: brut.map((b) => f.capaciteEtp !== null && b > f.capaciteEtp) }
  })
}
