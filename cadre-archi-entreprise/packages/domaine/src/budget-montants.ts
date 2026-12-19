import { z } from 'zod'
import { IniId, ExerciceId } from './id.ts'
import { CodeParametre } from './codes.ts'
import { indexDe, trimestreDe, Trimestre } from './consolidation.ts'
import { NatureMontant, Pourcentage, SousEnveloppe, StatutBudget, Tj, type ResteAFaire, type RunInitiative } from './budget.ts'
import { FonctionTransverse } from './objets/exercice.ts'
import { porteAtteinteRevues } from './revues-lecture.ts'
import type { Initiative } from './objets/initiative.ts'
import { repartirAuPlusFortReste } from './budget-arrondi.ts'
import { comparerCodes } from './ordre-ids.ts'

// Modèle de montants de l'initiative (UX-E04-F02, RG-BUD-01 à 20) : sous-enveloppes, coût total, phasage, part de l'exercice, report,
// run, charge interne et transverse. Fonctions pures et déterministes (aucune horloge, aucun fichier) : c'est le **seul** calcul de
// montants de l'application. Montants en euros, **non arrondis** (l'arrondi à l'euro est fait en sortie de requête, jamais ici).
//
// Décision du porteur (V2-1) : l'accompagnement de l'externe **s'ajoute**, en interne. Pour chaque euro externe saisi, on ajoute
// `taux` d'accompagnement interne ; il est **calculé**, jamais saisi, de nature capex par défaut.

/** Les champs de l'initiative que lit le calcul. */
export type InitiativeMontants = Pick<
  Initiative,
  'id' | 'sousEnveloppes' | 'coutTotalAlloue' | 'run' | 'demarrage' | 'etalement' | 'statutBudget' | 'transversesPct' | 'dateSouhaitee' | 'dureeTrimestres' | 'validation' | 'revues'
> & {
  /** RG-BUD-23 : transverses en plus du coût saisi ; absent = déjà inclus. */
  readonly transversesEnPlus?: true | undefined
  /** Revue du reste à faire (F14) ; absente ou nulle : le phasage de F02. */
  readonly resteAFaire?: ResteAFaire | null
}

// --- Schémas de sortie et de contexte ---

export const ContexteMontants = z.strictObject({
  exercice: ExerciceId,
  trimestres: z.tuple([Trimestre, Trimestre, Trimestre, Trimestre]),
  accompagnementExternePct: Pourcentage,
  /** TJ du portefeuille de l'initiative (F01 RG-EXE-05). */
  tj: Tj,
  /** TJ global (F01 V1-10). */
  tjTransverse: Tj,
  joursProductifsTrimestre: z.number().positive(),
  /** Fonctions transverses **actives**. */
  transverses: z.array(FonctionTransverse),
  /** RG-PAS-04 : exercice ouvert par passage (`reprise` non nulle), le run commencé avant l'exercice est dans le run existant global. */
  runAnterieurAuGlobal: z.boolean().exactOptional(),
})
export type ContexteMontants = z.infer<typeof ContexteMontants>

/** Répartition d'un coût : sous-enveloppes saisies par source, accompagnement calculé (en plus), nature. */
export const CompositionMontants = z.strictObject({
  interne: z.number(),
  externe: z.number(),
  accompagnement: z.number(),
  capex: z.number(),
  opex: z.number(),
  chargeInterneEuros: z.number(),
})
export type CompositionMontants = z.infer<typeof CompositionMontants>

export const TrimestreMontants = z.strictObject({
  trimestre: Trimestre,
  build: z.number(),
  run: z.number(),
  total: z.number(),
  chargeInterneEuros: z.number(),
  chargeInterneJh: z.number(),
  chargeInterneEtp: z.number(),
  transverses: z.array(z.strictObject({ code: CodeParametre, jh: z.number(), etp: z.number() })),
})
export type TrimestreMontants = z.infer<typeof TrimestreMontants>

export const AlerteMontants = z.discriminatedUnion('code', [
  z.strictObject({ code: z.literal('sans_trimestre') }),
  z.strictObject({ code: z.literal('statut_budget_incoherent'), statut: StatutBudget }),
  z.strictObject({ code: z.literal('transverse_inconnue'), fonction: CodeParametre }),
])
export type AlerteMontants = z.infer<typeof AlerteMontants>

export const MontantsInitiative = z.strictObject({
  initiative: IniId,
  chiffree: z.boolean(),
  /** Non datée : calcul sur le trimestre souhaité. */
  provisoire: z.boolean(),
  /** `demarrage ?? dateSouhaitee`. */
  debutEffectif: Trimestre.nullable(),
  dureeReference: z.number().int(),
  dureeEffective: z.number().int(),
  etalee: z.boolean(),
  finEffective: Trimestre.nullable(),
  debutRun: Trimestre.nullable(),
  /** Σ des sous-enveloppes saisies. */
  coutSaisi: z.number(),
  /** Ligne calculée (V2-1) : taux × externes saisis, interne, capex par défaut. */
  accompagnement: z.strictObject({ demande: z.number(), alloue: z.number(), nature: NatureMontant }),
  /** `coutSaisi + accompagnement.demande`. */
  coutTotalDemande: z.number(),
  coutTotalAlloue: z.number(),
  /** `demandé − alloué`, **signé** : négatif quand le coût alloué dépasse le demandé (hausse actée, RG-AJU-10). */
  reduction: z.number(),
  /** Sous-enveloppes saisies, au prorata (l'accompagnement suit les externes). */
  sousEnveloppesAllouees: z.array(SousEnveloppe),
  partAnterieure: z.number(),
  buildExercice: z.number(),
  buildNominalExercice: z.number(),
  /** RG-ETA-02 : plus grand build saisissable sur l'exercice (étaler). */
  plafondBuildExercice: z.number(),
  report: z.number(),
  runExercice: z.number(),
  totalExercice: z.number(),
  compositionExercice: CompositionMontants,
  /** Tous les trimestres du build. */
  phasage: z.array(z.strictObject({ trimestre: Trimestre, build: z.number() })),
  trimestresExercice: z.array(TrimestreMontants).length(4),
  statutBudget: StatutBudget.nullable(),
  /** RG-BUD-19 : `statutBudget` non nul et au moins une sous-enveloppe. */
  dansLaCampagne: z.boolean(),
  /** RG-BUD-18 : engagée et démarrée avant l'exercice. */
  reliquatEngage: z.boolean(),
  alertes: z.array(AlerteMontants),
})
export type MontantsInitiative = z.infer<typeof MontantsInitiative>

export const AgregatsCapexOpex = z.strictObject({
  /** Nul : tout l'exercice. */
  portefeuille: CodeParametre.nullable(),
  capex: z.number(),
  opex: z.number(),
  interne: z.number(),
  externe: z.number(),
  accompagnement: z.number(),
  run: z.number(),
})
export type AgregatsCapexOpex = z.infer<typeof AgregatsCapexOpex>

// --- Outils ---

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)

const compositionNulle = (): CompositionMontants => ({ interne: 0, externe: 0, accompagnement: 0, capex: 0, opex: 0, chargeInterneEuros: 0 })
const echelle = (c: CompositionMontants, k: number): CompositionMontants => ({
  interne: c.interne * k,
  externe: c.externe * k,
  accompagnement: c.accompagnement * k,
  capex: c.capex * k,
  opex: c.opex * k,
  chargeInterneEuros: c.chargeInterneEuros * k,
})

// --- Sous-enveloppes, coût total, accompagnement ---

/** RG-BUD-01 : sans découpage, une seule sous-enveloppe capex interne, libellé nul. */
export const sousEnveloppeParDefaut = (montant: number): SousEnveloppe => ({ libelle: null, montant, nature: 'capex', source: 'interne' })

/** Σ des sous-enveloppes saisies (l'accompagnement n'en fait pas partie). */
export const coutSaisi = (sousEnveloppes: readonly SousEnveloppe[]): number => somme(sousEnveloppes.map((s) => s.montant))

/** Σ des montants externes saisis. */
export const montantExterne = (sousEnveloppes: readonly SousEnveloppe[]): number => somme(sousEnveloppes.filter((s) => s.source === 'externe').map((s) => s.montant))

/** RG-BUD-02 : accompagnement interne de l'externe = taux × externes saisis (calculé, jamais saisi). */
export const accompagnement = (sousEnveloppes: readonly SousEnveloppe[], tauxAccompagnementPct: number): number => (montantExterne(sousEnveloppes) * tauxAccompagnementPct) / 100

/**
 * RG-BUD-23 : supplément des fonctions transverses (architecture comprise) quand la case « en plus » est cochée :
 * Σ % × (coût saisi + accompagnement), sans cascade. Nul si la case n'est pas cochée ou sans exercice (`transversesPct` = 0).
 */
export const supplementTransverses = (
  i: Pick<InitiativeMontants, 'sousEnveloppes'> & { readonly transversesEnPlus?: true | undefined },
  tauxAccompagnementPct: number,
  sommeTransversesPct = 0,
): number =>
  i.transversesEnPlus === true && sommeTransversesPct > 0
    ? ((coutSaisi(i.sousEnveloppes) + accompagnement(i.sousEnveloppes, tauxAccompagnementPct)) * sommeTransversesPct) / 100
    : 0

/** Σ des % des fonctions transverses actives pour une initiative (surcharge sinon % de l'exercice). */
export const sommePourcentagesTransverses = (
  transverses: readonly Pick<FonctionTransverse, 'code' | 'pourcentage'>[],
  surcharge: Readonly<Record<string, number>>,
): number => somme(transverses.map((f) => pourcentageTransverse(f, surcharge)))

/** RG-BUD-02 : coût total demandé = Σ sous-enveloppes saisies + accompagnement (+ transverses « en plus », RG-BUD-23) ; 0 si non chiffrée. */
export const coutTotalDemande = (
  i: Pick<InitiativeMontants, 'sousEnveloppes'> & { readonly transversesEnPlus?: true | undefined },
  tauxAccompagnementPct: number,
  sommeTransversesPct = 0,
): number =>
  coutSaisi(i.sousEnveloppes) + accompagnement(i.sousEnveloppes, tauxAccompagnementPct) + supplementTransverses(i, tauxAccompagnementPct, sommeTransversesPct)

/** RG-BUD-03 (modifiée, RG-AJU-10) : coût total alloué = `alloué ?? demandé`, sans plafond : un arbitrage peut dépasser le demandé. */
export const coutTotalAlloue = (i: Pick<InitiativeMontants, 'sousEnveloppes' | 'coutTotalAlloue'> & { readonly transversesEnPlus?: true | undefined }, tauxAccompagnementPct: number, transversesPct = 0): number =>
  i.coutTotalAlloue ?? coutTotalDemande(i, tauxAccompagnementPct, transversesPct)

export const reduction = (i: Pick<InitiativeMontants, 'sousEnveloppes' | 'coutTotalAlloue'> & { readonly transversesEnPlus?: true | undefined }, tauxAccompagnementPct: number, transversesPct = 0): number =>
  coutTotalDemande(i, tauxAccompagnementPct, transversesPct) - coutTotalAlloue(i, tauxAccompagnementPct, transversesPct)

/** Facteur de prorata `alloué / demandé` (1 si rien n'est demandé) ; supérieur à 1 après une hausse. */
export const facteurAlloue = (i: Pick<InitiativeMontants, 'sousEnveloppes' | 'coutTotalAlloue'> & { readonly transversesEnPlus?: true | undefined }, tauxAccompagnementPct: number, transversesPct = 0): number => {
  const demande = coutTotalDemande(i, tauxAccompagnementPct, transversesPct)
  return demande > 0 ? coutTotalAlloue(i, tauxAccompagnementPct, transversesPct) / demande : 1
}

/**
 * RG-BUD-04 : sous-enveloppes **saisies** réduites au prorata, arrondies à l'euro par la méthode du plus fort reste : leur somme vaut
 * exactement `round(Σ saisies × k)` (`repartirAuPlusFortReste`). `k` peut dépasser 1 après une hausse (RG-AJU-10). L'accompagnement alloué suit les externes allouées (`accompagnementAlloue`).
 */
export const sousEnveloppesAllouees = (i: Pick<InitiativeMontants, 'sousEnveloppes' | 'coutTotalAlloue'> & { readonly transversesEnPlus?: true | undefined }, tauxAccompagnementPct: number, transversesPct = 0): SousEnveloppe[] => {
  const k = facteurAlloue(i, tauxAccompagnementPct, transversesPct)
  const montants = repartirAuPlusFortReste(i.sousEnveloppes.map((s) => s.montant * k), 1)
  return i.sousEnveloppes.map((s, rang) => ({ ...s, montant: montants[rang] ?? 0 }))
}

/** Accompagnement alloué : taux × externes allouées (il suit les externes, il n'est pas réduit à part). */
export const accompagnementAlloue = (alloues: readonly SousEnveloppe[], tauxAccompagnementPct: number): number => accompagnement(alloues, tauxAccompagnementPct)

/**
 * RG-BUD-05 : composition d'une liste de sous-enveloppes saisies. L'accompagnement s'ajoute (interne, capex) ;
 * `interne + externe + accompagnement = capex + opex = coût total` ; `chargeInterneEuros = interne + accompagnement`.
 */
export const composition = (sousEnveloppes: readonly SousEnveloppe[], tauxAccompagnementPct: number, transversesPct = 0): CompositionMontants => {
  const interne = somme(sousEnveloppes.filter((s) => s.source === 'interne').map((s) => s.montant))
  const externe = montantExterne(sousEnveloppes)
  const acc = (externe * tauxAccompagnementPct) / 100
  /** RG-BUD-23 : supplément transverse (interne, capex), compté avec l'accompagnement ; `transversesPct` nul si la case est décochée. */
  const trans = transversesPct > 0 ? ((somme(sousEnveloppes.map((s) => s.montant)) + acc) * transversesPct) / 100 : 0
  return {
    interne: interne + trans,
    externe,
    accompagnement: acc,
    capex: somme(sousEnveloppes.filter((s) => s.nature === 'capex').map((s) => s.montant)) + acc + trans,
    opex: somme(sousEnveloppes.filter((s) => s.nature === 'opex').map((s) => s.montant)),
    chargeInterneEuros: interne + acc + trans,
  }
}

/**
 * RG-BUD-06 : chaque grandeur de la composition ÷ coût total demandé, accompagnement compris. Les proportions sont les mêmes pour
 * l'alloué (le prorata les conserve) : la composition d'une part (trimestre, exercice) se calcule au prorata, jamais saisie.
 */
export const ratiosComposition = (i: Pick<InitiativeMontants, 'sousEnveloppes'> & { readonly transversesEnPlus?: true | undefined }, tauxAccompagnementPct: number, transversesPct = 0): CompositionMontants => {
  const demande = coutTotalDemande(i, tauxAccompagnementPct, transversesPct)
  const pct = i.transversesEnPlus === true ? transversesPct : 0
  return demande > 0 ? echelle(composition(i.sousEnveloppes, tauxAccompagnementPct, pct), 1 / demande) : compositionNulle()
}

/** CompositionMontants du coût **alloué** (la composition demandée × le facteur de prorata). */
export const compositionAllouee = (i: Pick<InitiativeMontants, 'sousEnveloppes' | 'coutTotalAlloue'> & { readonly transversesEnPlus?: true | undefined }, tauxAccompagnementPct: number, transversesPct = 0): CompositionMontants =>
  echelle(composition(i.sousEnveloppes, tauxAccompagnementPct, i.transversesEnPlus === true ? transversesPct : 0), facteurAlloue(i, tauxAccompagnementPct, transversesPct))

// --- Début, durée, phasage ---

/** RG-BUD-07 : `demarrage ?? dateSouhaitee` ; nul si l'initiative n'est ni datée ni souhaitée. */
export const debutEffectif = (i: Pick<InitiativeMontants, 'demarrage' | 'dateSouhaitee'>): Trimestre | null => i.demarrage ?? i.dateSouhaitee ?? null

/** Provisoire : non datée (`demarrage` nul) mais calculée sur le trimestre souhaité. */
export const estProvisoire = (i: Pick<InitiativeMontants, 'demarrage' | 'dateSouhaitee'>): boolean => i.demarrage === null && i.dateSouhaitee !== null

/** Durée de référence : `dureeTrimestres`, nulle = 1 trimestre (V2-17). */
export const dureeReference = (i: Pick<InitiativeMontants, 'dureeTrimestres'>): number => i.dureeTrimestres ?? 1

type LignePhasage = { readonly trimestre: Trimestre; readonly build: number }

const trier = (m: ReadonlyMap<number, number>): LignePhasage[] => [...m.entries()].sort((a, b) => a[0] - b[0]).map(([q, build]) => ({ trimestre: trimestreDe(q), build }))

/**
 * RG-BUD-08 et RG-RED-06 : phasage **linéaire** (`total / duree` sur `duree` trimestres depuis `debut`). Les trimestres **antérieurs** à l'exercice
 * portent chacun `demande / duree` (le rythme de la demande : une réduction ne réécrit pas le passé, V6-5), plafonné pour que l'antérieur ne dépasse
 * pas `total` ; le reste (`total − antérieur`) se répartit sur les trimestres nominaux restants. `demande` vaut `total` sans réduction : le résultat est
 * alors celui de F02. Avec un build plafonné sur l'exercice (étalement, F06) : trimestres antérieurs inchangés ; les trimestres nominaux qui tombent
 * dans l'exercice reçoivent `build / n` chacun ; le reste s'écoule après l'exercice au même rythme, jusqu'à épuisement. Le build est borné à `total − antérieur`.
 */
export const phasage = (
  total: number,
  debut: Trimestre,
  duree: number,
  etalementBuild: number | null,
  trimestresExercice: readonly [Trimestre, Trimestre, Trimestre, Trimestre],
  demande: number = total,
): LignePhasage[] => {
  const d0 = indexDe(debut)
  const e0 = indexDe(trimestresExercice[0])
  const e3 = e0 + 3
  const d = Math.max(1, duree)
  const trimestres = Array.from({ length: d }, (_, k) => d0 + k)
  const anterieurs = trimestres.filter((q) => q < e0)
  const restants = trimestres.filter((q) => q >= e0)
  const anterieur = Math.min(total, (anterieurs.length * demande) / d)
  const nominal = new Map<number, number>()
  for (const q of anterieurs) nominal.set(q, anterieur / anterieurs.length)
  for (const q of restants) nominal.set(q, (total - anterieur) / restants.length)
  if (etalementBuild === null) return trier(nominal)
  const dansExercice = restants.filter((q) => q <= e3)
  if (dansExercice.length === 0) return trier(nominal)
  const build = Math.max(0, Math.min(etalementBuild, total - anterieur))
  const rythme = build / dansExercice.length
  const sortie = new Map<number, number>(anterieurs.map((q) => [q, anterieur / anterieurs.length]))
  for (const q of dansExercice) sortie.set(q, rythme)
  let reste = total - anterieur - build
  let q = e3 + 1
  for (let n = 0; n < 40 && reste > 0.01 && rythme > 0; n++, q++) {
    // RG-AJU-07 : après `n` trimestres de report (n ≥ 1), un reste de moins de `n` euros (arrondi de l'étalement écrit à l'euro) s'ajoute au dernier trimestre posé.
    if (n >= 1 && reste < n) {
      sortie.set(q - 1, (sortie.get(q - 1) ?? 0) + reste)
      break
    }
    const part = Math.min(rythme, reste)
    sortie.set(q, part)
    reste -= part
  }
  return trier(sortie)
}

/**
 * RG-RAF-05 (F14, LLD V14-3) : phasage d'une initiative dont le reste à faire a été revu. Les trimestres du passé figé (jusqu'à `arrete`), puis le reste
 * `max(0, total − Σ passé)` **à parts égales** de `max(arrete + 1, début)` jusqu'à la fin (`début + durée − 1`), sur au moins un trimestre. Pas d'étalement.
 */
export const phasageRevu = (total: number, debut: Trimestre, duree: number, revue: Pick<ResteAFaire, 'arrete' | 'passe'>): LignePhasage[] => {
  const sortie = new Map<number, number>()
  for (const l of revue.passe) sortie.set(indexDe(l.trimestre), (sortie.get(indexDe(l.trimestre)) ?? 0) + l.montant)
  const passe = somme(revue.passe.map((l) => l.montant))
  const debutReste = debutDuReste(revue.arrete, debut)
  const fin = indexDe(debut) + Math.max(1, duree) - 1
  const n = Math.max(1, fin - debutReste + 1)
  const reste = Math.max(0, total - passe)
  if (reste > 0) for (let q = debutReste; q < debutReste + n; q++) sortie.set(q, (sortie.get(q) ?? 0) + reste / n)
  return trier(sortie)
}

/** Premier trimestre du reste à faire (rang absolu) : celui qui suit l'arrêt, ou le début s'il est plus tard (initiative pas encore démarrée). */
export const debutDuReste = (arrete: Trimestre, debut: Trimestre): number => Math.max(indexDe(arrete) + 1, indexDe(debut))

/** RG-BUD-09 : part antérieure, part de l'exercice et report ; `antérieure + exercice + report = total`. */
export const partsExercice = (
  phasageBuild: readonly LignePhasage[],
  trimestresExercice: readonly [Trimestre, Trimestre, Trimestre, Trimestre],
  total: number,
): { readonly partAnterieure: number; readonly buildExercice: number; readonly report: number } => {
  const e0 = indexDe(trimestresExercice[0])
  const e3 = e0 + 3
  const partAnterieure = somme(phasageBuild.filter((l) => indexDe(l.trimestre) < e0).map((l) => l.build))
  const buildExercice = somme(phasageBuild.filter((l) => indexDe(l.trimestre) >= e0 && indexDe(l.trimestre) <= e3).map((l) => l.build))
  return { partAnterieure, buildExercice, report: Math.max(0, total - partAnterieure - buildExercice) }
}

/** RG-BUD-10 et RG-ETA-01 : build de l'exercice sans étalement (`demande` : le coût demandé, qui fixe le rythme de l'antérieur, RG-RED-06). */
export const buildNominalExercice = (
  total: number,
  debut: Trimestre,
  duree: number,
  trimestresExercice: readonly [Trimestre, Trimestre, Trimestre, Trimestre],
  demande: number = total,
): number => partsExercice(phasage(total, debut, duree, null, trimestresExercice, demande), trimestresExercice, total).buildExercice

/** RG-ETA-03 : nombre de trimestres du phasage nominal qui tombent dans l'exercice (`n`) ; zéro : rien à étaler sur cet exercice. */
export const trimestresNominauxDansExercice = (
  debut: Trimestre | null,
  duree: number,
  trimestresExercice: readonly [Trimestre, Trimestre, Trimestre, Trimestre],
): number => {
  if (debut === null) return 0
  const d0 = indexDe(debut)
  const e0 = indexDe(trimestresExercice[0])
  const debutRang = Math.max(d0, e0)
  const finRang = Math.min(d0 + Math.max(1, duree) - 1, e0 + 3)
  return Math.max(0, finRang - debutRang + 1)
}

/**
 * RG-ETA-02 (modifiée, RG-AJU-10) : plafond du build de l'exercice = `min(max(B_nom(max(D, A)), B), A − part antérieure)`. Sans ajustement, c'est le nominal ;
 * après un ajustement au prorata, le build courant reste saisissable (même au-dessus du nominal du demandé, après une hausse).
 */
export const plafondBuildExercice = (buildNominalMax: number, buildCourant: number, alloue: number, partAnterieure: number): number =>
  Math.max(0, Math.min(Math.max(buildNominalMax, buildCourant), alloue - partAnterieure))

/** Étalée si le build de l'exercice s'écarte du nominal de plus de 0,5 €. */
export const estEtalee = (buildExercice: number, buildNominal: number): boolean => Math.abs(buildExercice - buildNominal) > 0.5

/** Durée effective = dernier trimestre du phasage − début + 1 (la durée de référence si le phasage est vide). */
export const dureeEffective = (phasageBuild: readonly LignePhasage[], debut: Trimestre | null, reference: number): number => {
  const dernier = phasageBuild[phasageBuild.length - 1]
  return dernier === undefined || debut === null ? reference : indexDe(dernier.trimestre) - indexDe(debut) + 1
}

export const finEffectiveBuild = (debut: Trimestre | null, duree: number): Trimestre | null => (debut === null ? null : trimestreDe(indexDe(debut) + duree - 1))

// --- Étalement d'un exercice antérieur (RG-PAS-05) ---

/** Année d'un ID d'exercice `EXE-AAAA`. */
export const anneeDeExercice = (id: string): number => Number(id.slice(4))

/** Vrai si l'exercice de l'étalement est **postérieur** à l'exercice regardé : l'étalement n'agit pas encore (comportement de F06). */
const etalementPosterieur = (exerciceEtalement: string, exercice: string): boolean => anneeDeExercice(exerciceEtalement) > anneeDeExercice(exercice)

/** Trimestres de référence du phasage : ceux de l'exercice **de l'étalement** (RG-PAS-05), sinon ceux de l'exercice regardé. */
const trimestresPourEtalement = (etalement: InitiativeMontants['etalement'], ctx: Pick<ContexteMontants, 'exercice' | 'trimestres'>): [Trimestre, Trimestre, Trimestre, Trimestre] =>
  etalement === null || etalementPosterieur(etalement.exercice, ctx.exercice) ? ctx.trimestres : trimestresDecales(ctx.trimestres, anneeDeExercice(etalement.exercice) - anneeDeExercice(ctx.exercice))

/** Les quatre trimestres de l'exercice décalés de `annees` années (l'exercice d'un étalement antérieur : même début de mois, RG-PAS-01). */
export const trimestresDecales = (trimestres: readonly [Trimestre, Trimestre, Trimestre, Trimestre], annees: number): [Trimestre, Trimestre, Trimestre, Trimestre] => {
  const d = (t: Trimestre): Trimestre => trimestreDe(indexDe(t) + annees * 4)
  return [d(trimestres[0]), d(trimestres[1]), d(trimestres[2]), d(trimestres[3])]
}

// --- Run ---

/** RG-BUD-11 : début du run = le démarrage si `demarrage`, sinon le trimestre qui suit la fin effective. */
export const debutRun = (run: RunInitiative | null, debut: Trimestre | null, fin: Trimestre | null): Trimestre | null => {
  if (run === null) return null
  if (run.debut === 'demarrage') return debut
  return fin === null ? null : trimestreDe(indexDe(fin) + 1)
}

/** `annuel / 4` par trimestre à partir du début du run ; peut être négatif ; ne consomme pas de capacité. */
export const runParTrimestre = (run: RunInitiative | null, debut: Trimestre | null, t: Trimestre): number =>
  run === null || debut === null || indexDe(t) < indexDe(debut) ? 0 : run.annuel / 4

export const runExercice = (run: RunInitiative | null, debut: Trimestre | null, trimestresExercice: readonly Trimestre[]): number =>
  somme(trimestresExercice.map((t) => runParTrimestre(run, debut, t)))

/** RG-BUD-12 : build + run = total de l'exercice. */
export const totalExercice = (buildExercice: number, runDeLExercice: number): number => buildExercice + runDeLExercice

// --- Charges ---

/** RG-BUD-13 : charge interne d'un trimestre = build × part de charge interne ; j/h = € ÷ TJ ; ETP = j/h ÷ jours productifs du trimestre. */
export const chargeInterne = (buildTrimestre: number, ratioChargeInterne: number, tj: number, joursTrimestre: number): { readonly euros: number; readonly jh: number; readonly etp: number } => {
  const euros = buildTrimestre * ratioChargeInterne
  const jh = euros / tj
  return { euros, jh, etp: jh / joursTrimestre }
}

/** Pourcentage d'une fonction transverse pour une initiative : la surcharge, sinon celui de l'exercice. */
export const pourcentageTransverse = (fonction: Pick<FonctionTransverse, 'code' | 'pourcentage'>, surcharge: Readonly<Record<string, number>>): number => surcharge[fonction.code] ?? fonction.pourcentage

/**
 * RG-BUD-14 : charge d'une fonction transverse = % × coût total **accompagnement compris** (décision du porteur), converti
 * en j/h au TJ global puis en ETP. Aucun euro n'est ajouté à l'initiative : c'est de la charge sur le pool, imputée en structure.
 */
export const chargeTransverse = (
  baseBuildTrimestre: number,
  fonction: Pick<FonctionTransverse, 'code' | 'pourcentage'>,
  surcharge: Readonly<Record<string, number>>,
  tjTransverse: number,
  joursTrimestre: number,
): { readonly code: string; readonly euros: number; readonly jh: number; readonly etp: number } => {
  const euros = (pourcentageTransverse(fonction, surcharge) / 100) * baseBuildTrimestre
  const jh = euros / tjTransverse
  return { code: fonction.code, euros, jh, etp: jh / joursTrimestre }
}

// --- Lecture d'une initiative : trimestres affichés, bornes, pic de charge, regroupement des transverses ---

/** Un trimestre du phasage affiché : le build et le run qu'il porte. */
export type TrimestrePhasage = { readonly trimestre: Trimestre; readonly dansExercice: boolean; readonly build: number; readonly run: number }
export type BornesTrimestres = { readonly debut: Trimestre; readonly fin: Trimestre }

const bornes = (trimestres: readonly Trimestre[]): BornesTrimestres | null => {
  const premier = trimestres[0]
  const dernier = trimestres[trimestres.length - 1]
  return premier === undefined || dernier === undefined ? null : { debut: premier, fin: dernier }
}

/**
 * RG-BUD-21 : les huit trimestres du phasage affiché (l'exercice, puis les quatre suivants) avec le build et le run de chacun. Le run d'un
 * trimestre hors exercice est le quart du run annuel dès le début du run ; dans l'exercice, c'est celui du calcul de l'exercice.
 */
export const trimestresDuPhasage = (m: Pick<MontantsInitiative, 'trimestresExercice' | 'phasage' | 'debutRun'>, run: RunInitiative | null): TrimestrePhasage[] => {
  const dedans = m.trimestresExercice.map((q): TrimestrePhasage => ({ trimestre: q.trimestre, dansExercice: true, build: q.build, run: q.run }))
  const dernier = m.trimestresExercice[m.trimestresExercice.length - 1]
  if (dernier === undefined) return dedans
  const suite = [1, 2, 3, 4].map((i): TrimestrePhasage => {
    const trimestre = trimestreDe(indexDe(dernier.trimestre) + i)
    return { trimestre, dansExercice: false, build: m.phasage.find((l) => l.trimestre === trimestre)?.build ?? 0, run: runParTrimestre(run, m.debutRun, trimestre) }
  })
  return [...dedans, ...suite]
}

/** Un trimestre de l'horizon de la Roadmap de campagne (RG-ROA-01) : le build, le run et la charge interne et transverse qu'il porte. */
export type TrimestreHorizon = TrimestreMontants & { readonly dansExercice: boolean }

/** Nombre de trimestres de l'horizon de la Roadmap de campagne : l'exercice et les quatre suivants (V9-2). */
export const TRIMESTRES_HORIZON = 8

/**
 * RG-ROA-01 : pour chacun des huit trimestres de l'horizon (l'exercice, puis les quatre suivants), `build` (phasage RG-BUD-08), `run` (RG-BUD-11),
 * charge interne (RG-BUD-13 : build × part interne, accompagnement compris ; j/h au TJ du portefeuille ; ETP sur les jours productifs du trimestre)
 * et charge transverse (RG-BUD-14 : % × build, au TJ global). Les quatre premiers sont égaux à `trimestresExercice` de `montantsInitiative`.
 */
export const trimestresHorizon = (i: InitiativeMontants, m: MontantsInitiative, ctx: ContexteMontants): TrimestreHorizon[] => {
  const ratio = ratiosComposition(i, ctx.accompagnementExternePct).chargeInterneEuros
  const calculable = m.chiffree && m.debutEffectif !== null
  const premier = indexDe(ctx.trimestres[0])
  const build = new Map(m.phasage.map((l) => [l.trimestre, l.build]))
  return Array.from({ length: TRIMESTRES_HORIZON }, (_, k): TrimestreHorizon => {
    const trimestre = trimestreDe(premier + k)
    const b = build.get(trimestre) ?? 0
    const run = calculable ? runParTrimestre(i.run, m.debutRun, trimestre) : 0
    const charge = chargeInterne(b, ratio, ctx.tj, ctx.joursProductifsTrimestre)
    return {
      trimestre, dansExercice: k < 4, build: b, run, total: b + run,
      chargeInterneEuros: charge.euros, chargeInterneJh: charge.jh, chargeInterneEtp: charge.etp,
      transverses: ctx.transverses.map((f) => {
        const c = chargeTransverse(b, f, i.transversesPct, ctx.tjTransverse, ctx.joursProductifsTrimestre)
        return { code: f.code, jh: c.jh, etp: c.etp }
      }),
    }
  })
}

/** RG-BUD-21 : premier et dernier trimestre portant du build dans l'exercice, et ceux du report après l'exercice ; nuls s'il n'y en a pas. */
export const bornesDuPhasage = (m: Pick<MontantsInitiative, 'trimestresExercice' | 'phasage'>): { readonly exercice: BornesTrimestres | null; readonly report: BornesTrimestres | null } => {
  const dernier = m.trimestresExercice[m.trimestresExercice.length - 1]
  const connus = new Set(m.trimestresExercice.map((q) => q.trimestre))
  return {
    exercice: bornes(m.trimestresExercice.filter((q) => q.build > 0).map((q) => q.trimestre)),
    report: bornes(m.phasage.filter((l) => dernier !== undefined && !connus.has(l.trimestre) && indexDe(l.trimestre) > indexDe(dernier.trimestre) && l.build > 0).map((l) => l.trimestre)),
  }
}

/** Build du premier trimestre qui en porte (le « par trimestre » du phasage linéaire) ; 0 sans build. */
export const buildParTrimestre = (phasageAffiche: readonly TrimestrePhasage[]): number => phasageAffiche.find((q) => q.build > 0)?.build ?? 0

/** RG-BUD-21 : charge interne de l'exercice en j/h, et trimestre le plus chargé (le premier en cas d'égalité). */
export const chargeDeLExercice = (m: Pick<MontantsInitiative, 'trimestresExercice'>): { readonly jh: number; readonly pic: { readonly jh: number; readonly etp: number } } => {
  const pic = m.trimestresExercice.reduce<TrimestreMontants | undefined>((p, q) => (p === undefined || q.chargeInterneJh > p.chargeInterneJh ? q : p), undefined)
  return { jh: somme(m.trimestresExercice.map((q) => q.chargeInterneJh)), pic: { jh: pic?.chargeInterneJh ?? 0, etp: pic?.chargeInterneEtp ?? 0 } }
}

/** La charge d'une fonction transverse pour une initiative. */
export type LigneTransverse = { readonly code: string; readonly pourcentage: number; readonly surcharge: boolean; readonly euros: number; readonly jh: number }
/** Une ligne affichée de la charge transverse : une fonction, ou un groupe de fonctions (`codes`). */
export type GroupeTransverse = { readonly codes: readonly string[]; readonly pourcentage: number; readonly surcharge: boolean; readonly euros: number; readonly jh: number }

/** Fonctions toujours montrées seules ; les autres se regroupent tant qu'elles sont aux valeurs de l'exercice. */
export const TRANSVERSES_SEPAREES: readonly string[] = ['architecture', 'securite']

/**
 * RG-BUD-22 : lignes affichées de la charge transverse. Architecture et sécurité, et toute fonction surchargée pour l'initiative, ont
 * leur ligne ; les autres fonctions (aux valeurs de l'exercice) sont regroupées en une seule, placée où apparaît la première.
 */
export const grouperTransverses = (lignes: readonly LigneTransverse[]): GroupeTransverse[] => {
  const seule = (l: LigneTransverse): boolean => l.surcharge || TRANSVERSES_SEPAREES.includes(l.code)
  const groupees = lignes.filter((l) => !seule(l))
  const sortie: GroupeTransverse[] = []
  let place = false
  for (const l of lignes) {
    if (seule(l)) sortie.push({ codes: [l.code], pourcentage: l.pourcentage, surcharge: l.surcharge, euros: l.euros, jh: l.jh })
    else if (!place) {
      place = true
      sortie.push({ codes: groupees.map((g) => g.code), pourcentage: somme(groupees.map((g) => g.pourcentage)), surcharge: false, euros: somme(groupees.map((g) => g.euros)), jh: somme(groupees.map((g) => g.jh)) })
    }
  }
  return sortie
}

// --- Cohérence avec les portes ---

/** RG-BUD-15 : `qualifiee` suppose la porte A atteinte, `engagee` la porte B atteinte ; une porte « non passée » (projet lancé sans revue franchie) compte comme atteinte (B5). Jamais bloquant. */
export const statutBudgetCoherent = (i: Pick<InitiativeMontants, 'statutBudget' | 'validation' | 'revues'>): boolean => {
  if (i.statutBudget === 'qualifiee') return porteAtteinteRevues(i, 'a')
  if (i.statutBudget === 'engagee') return porteAtteinteRevues(i, 'b')
  return true
}

/** RG-BUD-19 : dans la campagne = au moins une sous-enveloppe (une initiative chiffrée entre d'office, plus de statut à poser sur la fiche). */
export const dansLaCampagne = (i: Pick<InitiativeMontants, 'sousEnveloppes'>): boolean => i.sousEnveloppes.length > 0

/** Statut budget lu partout : une initiative chiffrée sans statut posé est « non retenue » (à classer dans l'arbitrage) ; une initiative non chiffrée n'en a pas. */
export const statutBudgetEffectif = (i: Pick<InitiativeMontants, 'statutBudget' | 'sousEnveloppes'>): StatutBudget | null => i.statutBudget ?? (dansLaCampagne(i) ? 'non_retenue' : null)

// --- Assemblage ---

type ContexteTrimestres = Pick<ContexteMontants, 'trimestres' | 'tj' | 'joursProductifsTrimestre' | 'transverses' | 'tjTransverse'>

/** Montants de chaque trimestre de l'exercice : build, run, charge interne et charge des fonctions transverses. */
const montantsParTrimestre = (
  i: InitiativeMontants, ctx: ContexteTrimestres, calculable: boolean, debutDuRun: Trimestre | null, dansExercice: ReadonlyMap<string, number>, chargeInterneEuros: number,
): TrimestreMontants[] =>
  ctx.trimestres.map((t) => {
    const build = dansExercice.get(t) ?? 0
    const runT = calculable ? runParTrimestre(i.run, debutDuRun, t) : 0
    const charge = chargeInterne(build, chargeInterneEuros, ctx.tj, ctx.joursProductifsTrimestre)
    return {
      trimestre: t,
      build,
      run: runT,
      total: build + runT,
      chargeInterneEuros: charge.euros,
      chargeInterneJh: charge.jh,
      chargeInterneEtp: charge.etp,
      transverses: ctx.transverses.map((f) => {
        const c = chargeTransverse(build, f, i.transversesPct, ctx.tjTransverse, ctx.joursProductifsTrimestre)
        return { code: f.code, jh: c.jh, etp: c.etp }
      }),
    }
  })

/** Alertes de l'initiative : chiffrée sans trimestre, statut budget incohérent, fonctions transverses inconnues. */
const alertesMontants = (i: InitiativeMontants, chiffree: boolean, debut: Trimestre | null, inconnues: readonly string[]): AlerteMontants[] => {
  const alertes: AlerteMontants[] = []
  if (chiffree && debut === null) alertes.push({ code: 'sans_trimestre' })
  if (i.statutBudget !== null && !statutBudgetCoherent(i)) alertes.push({ code: 'statut_budget_incoherent', statut: i.statutBudget })
  for (const fonction of inconnues) alertes.push({ code: 'transverse_inconnue', fonction })
  return alertes
}

/** F14 (V14-3) : une revue du reste à faire fige le passé et répartit le reste à parts égales ; l'étalement est ignoré, rien ne s'étale plus (V14-11). */
const phasageDe = (
  i: InitiativeMontants, ctx: ContexteMontants, debut: Trimestre, duree: number, alloue: number, demande: number, etalement: number | null, revue: NonNullable<InitiativeMontants['resteAFaire']> | null,
): ReturnType<typeof phasage> =>
  revue !== null ? phasageRevu(alloue, debut, duree, revue) : phasage(alloue, debut, duree, etalement, trimestresPourEtalement(i.etalement, ctx), demande)

/** RG-PAS-04 : dans un exercice ouvert par passage, un run commencé avant l'exercice est dans le run existant (global) : il ne compte plus ici. */
const debutRunDansExercice = (i: InitiativeMontants, debut: Trimestre | null, fin: Trimestre | null, ctx: ContexteMontants): Trimestre | null => {
  const brut = debutRun(i.run, debut, fin)
  const premier = ctx.trimestres[0]
  return ctx.runAnterieurAuGlobal === true && brut !== null && indexDe(brut) < indexDe(premier) ? null : brut
}

/** RG-BUD-16 : assemble les règles en `MontantsInitiative` pour un exercice. Une initiative non chiffrée vaut zéro partout. */
export const montantsInitiative = (i: InitiativeMontants, ctx: ContexteMontants): MontantsInitiative => {
  const taux = ctx.accompagnementExternePct
  const tr = sommePourcentagesTransverses(ctx.transverses, i.transversesPct)
  const chiffree = i.sousEnveloppes.length > 0
  const demande = coutTotalDemande(i, taux, tr)
  const alloue = coutTotalAlloue(i, taux, tr)
  const alloues = sousEnveloppesAllouees(i, taux, tr)
  const debut = debutEffectif(i)
  const duree = dureeReference(i)
  const revue = i.resteAFaire ?? null
  const etalement = revue === null && i.etalement !== null && !etalementPosterieur(i.etalement.exercice, ctx.exercice) ? i.etalement.build : null
  const calculable = chiffree && debut !== null
  const ph = calculable ? phasageDe(i, ctx, debut, duree, alloue, demande, etalement, revue) : []
  const parts = partsExercice(ph, ctx.trimestres, calculable ? alloue : 0)
  const nominal = !calculable ? 0 : revue !== null ? parts.buildExercice : buildNominalExercice(alloue, debut, duree, ctx.trimestres, demande)
  const plafond = !calculable || revue !== null ? 0 : plafondBuildExercice(buildNominalExercice(Math.max(demande, alloue), debut, duree, ctx.trimestres), parts.buildExercice, alloue, parts.partAnterieure)
  const dureeEff = calculable ? dureeEffective(ph, debut, duree) : duree
  const fin = calculable ? finEffectiveBuild(debut, dureeEff) : null
  const debutDuRun = calculable ? debutRunDansExercice(i, debut, fin, ctx) : null
  const run = calculable ? runExercice(i.run, debutDuRun, ctx.trimestres) : 0
  const ratios = ratiosComposition(i, taux, tr)
  const dansExercice = new Map(ph.map((l) => [l.trimestre, l.build]))

  const surcharges = i.transversesPct
  const connues = new Set(ctx.transverses.map((f) => f.code))
  const inconnues = Object.keys(surcharges).filter((c) => !connues.has(c))

  const trimestresExercice = montantsParTrimestre(i, ctx, calculable, debutDuRun, dansExercice, ratios.chargeInterneEuros)
  const alertes = alertesMontants(i, chiffree, debut, inconnues)

  return {
    initiative: i.id,
    chiffree,
    provisoire: estProvisoire(i),
    debutEffectif: debut,
    dureeReference: duree,
    dureeEffective: dureeEff,
    etalee: calculable && estEtalee(parts.buildExercice, nominal),
    finEffective: fin,
    debutRun: debutDuRun,
    coutSaisi: coutSaisi(i.sousEnveloppes),
    accompagnement: { demande: accompagnement(i.sousEnveloppes, taux), alloue: accompagnementAlloue(alloues, taux), nature: 'capex' },
    coutTotalDemande: demande,
    coutTotalAlloue: alloue,
    reduction: demande - alloue,
    sousEnveloppesAllouees: alloues,
    partAnterieure: parts.partAnterieure,
    buildExercice: parts.buildExercice,
    buildNominalExercice: nominal,
    plafondBuildExercice: plafond,
    report: parts.report,
    runExercice: run,
    totalExercice: totalExercice(parts.buildExercice, run),
    compositionExercice: echelle(ratios, parts.buildExercice),
    phasage: ph,
    trimestresExercice,
    statutBudget: statutBudgetEffectif(i),
    dansLaCampagne: dansLaCampagne(i),
    reliquatEngage: calculable && estReliquatEngage(i.statutBudget, debut, ctx.trimestres),
    alertes,
  }
}

/**
 * RG-PAS-08 : une initiative **hors exercice** a un début effectif, une fin effective antérieure au premier trimestre de l'exercice, aucun report
 * et aucun run compté. Elle sort de la grille, du bandeau et des vues Roadmap de cet exercice (elle reste dans `listerMontantsExercice`).
 */
export const horsExercice = (m: Pick<MontantsInitiative, 'debutEffectif' | 'finEffective' | 'report' | 'runExercice' | 'chiffree'>, trimestresExercice: readonly Trimestre[]): boolean => {
  const premier = trimestresExercice[0]
  return m.chiffree && m.debutEffectif !== null && m.finEffective !== null && premier !== undefined && indexDe(m.finEffective) < indexDe(premier) && m.report < 0.5 && Math.abs(m.runExercice) < 0.5
}

// --- Agrégats d'exercice ---

/** Une ligne de campagne : les montants d'une initiative et son portefeuille. */
export type LigneMontants = Pick<
  MontantsInitiative,
  'statutBudget' | 'dansLaCampagne' | 'reliquatEngage' | 'runExercice' | 'totalExercice' | 'compositionExercice'
> & { readonly portefeuille: string | null }

/** RG-BUD-18 : reliquat engagé = `engagee` et début effectif antérieur au premier trimestre de l'exercice (F01 V1-5). */
export const estReliquatEngage = (statut: StatutBudget | null, debut: Trimestre | null, trimestresExercice: readonly Trimestre[]): boolean => {
  const premier = trimestresExercice[0]
  return statut === 'engagee' && debut !== null && premier !== undefined && indexDe(debut) < indexDe(premier)
}

/** RG-BUD-18 : reliquats engagés (montant = `totalExercice`, build **et** run), au total et par portefeuille. */
export const reliquatsEngages = (lignes: readonly LigneMontants[]): { readonly total: number; readonly parPortefeuille: Readonly<Record<string, number>> } => {
  const parPortefeuille: Record<string, number> = {}
  let total = 0
  for (const l of lignes) {
    if (!l.reliquatEngage) continue
    total += l.totalExercice
    if (l.portefeuille !== null) parPortefeuille[l.portefeuille] = (parPortefeuille[l.portefeuille] ?? 0) + l.totalExercice
  }
  return { total, parPortefeuille }
}

/**
 * RG-BUD-20 : run **nouveau** de l'exercice par portefeuille (règle « porté un an ») : Σ du run de l'exercice des initiatives de la
 * campagne, hors non retenues et hors reliquats engagés (leur run est dans les reliquats). Il se défalque de l'enveloppe du
 * portefeuille, jamais du run existant global.
 */
export const runNouveauParPortefeuille = (lignes: readonly LigneMontants[]): Readonly<Record<string, number>> => {
  const sortie: Record<string, number> = {}
  for (const l of lignes) {
    if (l.portefeuille === null || !l.dansLaCampagne || l.statutBudget === 'non_retenue' || l.reliquatEngage) continue
    sortie[l.portefeuille] = (sortie[l.portefeuille] ?? 0) + l.runExercice
  }
  return sortie
}

const agregat = (portefeuille: string | null, lignes: readonly LigneMontants[]): AgregatsCapexOpex => ({
  portefeuille,
  capex: somme(lignes.map((l) => l.compositionExercice.capex)),
  opex: somme(lignes.map((l) => l.compositionExercice.opex)),
  interne: somme(lignes.map((l) => l.compositionExercice.interne)),
  externe: somme(lignes.map((l) => l.compositionExercice.externe)),
  accompagnement: somme(lignes.map((l) => l.compositionExercice.accompagnement)),
  run: somme(lignes.map((l) => l.runExercice)),
})

/**
 * RG-BUD-17 : Σ de la composition **de l'exercice** par nature et source, global (portefeuille nul) puis, si demandé, par portefeuille
 * (ordre alphabétique). Les initiatives hors campagne et les non retenues n'y comptent pas. Axe d'information : aucune enveloppe dédiée.
 */
export const agregatsCapexOpex = (lignes: readonly LigneMontants[], parPortefeuille: boolean): AgregatsCapexOpex[] => {
  const comptees = lignes.filter((l) => l.dansLaCampagne && l.statutBudget !== 'non_retenue')
  const sortie: AgregatsCapexOpex[] = [agregat(null, comptees)]
  if (!parPortefeuille) return sortie
  const codes = [...new Set(comptees.map((l) => l.portefeuille).filter((p): p is string => p !== null))].sort(comparerCodes)
  for (const code of codes) sortie.push(agregat(code, comptees.filter((l) => l.portefeuille === code)))
  return sortie
}

/** RG-BUD-23 : Σ % transverses à ajouter au coût de l'initiative (0 si la case « en plus » est décochée). */
export const transversesEnPlusPct = (
  i: Pick<InitiativeMontants, 'transversesPct'> & { readonly transversesEnPlus?: true | undefined },
  ctx: Pick<ContexteMontants, 'transverses'>,
): number => (i.transversesEnPlus === true ? sommePourcentagesTransverses(ctx.transverses, i.transversesPct) : 0)
