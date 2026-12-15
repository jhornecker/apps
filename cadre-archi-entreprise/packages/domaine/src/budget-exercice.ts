import { z } from 'zod'
import { ecartMontantBudget } from './budget-synthese.ts'
import { capaciteMoyenne, SANS_CAPACITE, type CapaciteParTrimestre } from './capacite-staffee.ts'
import { CodeParametre } from './codes.ts'
import { Trimestre } from './consolidation.ts'
import { trimestresDeExercice, type AnneeExercice } from './budget.ts'
import { FonctionTransverse, type Exercice, type ParametresPortefeuilleExercice } from './objets/exercice.ts'
import type { ContexteMontants } from './budget-montants.ts'
import { TjmResolu, tjmInterne, resoudreTjm, type TjmDesNiveaux } from './tjm.ts'

// Règles de l'exercice budgétaire (UX-E04-F01, RG-EXE-00 à 10) : disponible, réserve, enveloppes par portefeuille, TJ, capacités,
// alertes. Fonctions pures. Montants en euros, non arrondis. « Cadre alerte, ne bloque jamais ».
//
// Décision du porteur (V1-4) : le run existant est **global** ; le run nouveau d'un portefeuille est calculé (F02 RG-BUD-20) et se
// défalque de l'enveloppe du portefeuille, jamais du run existant.

type SurExercice = Pick<Exercice, 'annee' | 'debutMois' | 'enveloppe' | 'fraisStructure' | 'runExistant' | 'joursProductifsEtpAn' | 'accompagnementExternePct' | 'transverses'> & {
  /** Seule l'enveloppe totale des portefeuilles sert ici : les lignes CAPEX / OPEX (UX-E04-F21) n'entrent pas dans ces règles. */
  readonly portefeuilles: readonly Pick<ParametresPortefeuilleExercice, 'portefeuille' | 'enveloppe'>[]
  readonly id: Exercice['id']
  readonly reprise?: Exercice['reprise']
  /** TJM des trois niveaux : le Paramétrage courant, ou la photo de l'exercice (RG-TJM-04). */
  readonly tjm: TjmDesNiveaux
}

/**
 * Exercice prêt au calcul (UX-E34) : l'exercice et les TJM qui s'appliquent à lui (`tjmDeLExercice`). Construit par l'application
 * (`exerciceCalcul`) ; remplace tout `Pick<Exercice, 'tjInterne' | 'portefeuilles'>` d'avant.
 */
export type ExerciceCalcul = Exercice & { readonly tjm: TjmDesNiveaux }

export const DetailDisponible = z.strictObject({
  enveloppe: z.number().nullable(),
  fraisStructure: z.number(),
  runExistant: z.number(),
  reliquatsEngages: z.number(),
  disponible: z.number().nullable(),
})
export type DetailDisponible = z.infer<typeof DetailDisponible>

export const LignePortefeuilleExercice = z.strictObject({
  portefeuille: CodeParametre,
  enveloppe: z.number().nullable(),
  surReserve: z.boolean(),
  /** Enveloppe, ou réserve si le portefeuille n'a pas d'enveloppe. */
  reference: z.number().nullable(),
  /** Run nouveau de l'exercice porté par les initiatives du portefeuille (calculé, F02 RG-BUD-20). */
  runNouveau: z.number(),
  /** `reference − runNouveau`. */
  referenceApresRun: z.number().nullable(),
  /** TJ interne résolu au niveau du portefeuille (RG-TJM-03). */
  tjEffectif: z.number(),
  /** Les deux TJM résolus du portefeuille, avec leur origine ; l'externe est nul tant que le global n'est pas saisi. */
  tjm: z.strictObject({ interne: TjmResolu, externe: TjmResolu.nullable() }),
  capaciteEtp: z.number().nullable(),
  reliquatsEngages: z.number(),
})
export type LignePortefeuilleExercice = z.infer<typeof LignePortefeuilleExercice>

export const AlerteExercice = z.discriminatedUnion('code', [
  z.strictObject({ code: z.literal('enveloppes_depassent_disponible'), somme: z.number(), disponible: z.number() }),
  z.strictObject({ code: z.literal('portefeuille_inconnu'), portefeuille: CodeParametre }),
  z.strictObject({ code: z.literal('portefeuille_sans_parametres'), portefeuille: CodeParametre }),
  z.strictObject({ code: z.literal('disponible_negatif'), disponible: z.number() }),
])
export type AlerteExercice = z.infer<typeof AlerteExercice>

export const SyntheseExercice = z.strictObject({
  detail: DetailDisponible,
  sommeEnveloppes: z.number(),
  reserve: z.number().nullable(),
  portefeuilles: z.array(LignePortefeuilleExercice),
  transversesActives: z.array(FonctionTransverse),
  joursProductifsTrimestre: z.number(),
  trimestres: z.tuple([Trimestre, Trimestre, Trimestre, Trimestre]),
  alertes: z.array(AlerteExercice),
})
export type SyntheseExercice = z.infer<typeof SyntheseExercice>

/** Entrées calculées par l'application (à partir des montants de F02). */
export type EntreeSynthese = {
  readonly reliquatsEngages: number
  readonly reliquatsParPortefeuille: Readonly<Record<string, number>>
  readonly runNouveauParPortefeuille: Readonly<Record<string, number>>
  /** Codes du paramétrage des portefeuilles. */
  readonly codesConnus: readonly string[]
  /** RG-EXE-07 révisée (LLD exercice-budgetaire § 2.2) : capacité staffée par les équipes, par trimestre ; absente = inconnue. */
  readonly capacites?: CapaciteParTrimestre | undefined
}

const quatre = (t: readonly [Trimestre, Trimestre, Trimestre, Trimestre]): [Trimestre, Trimestre, Trimestre, Trimestre] => [t[0], t[1], t[2], t[3]]
const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)

/** RG-EXE-00 : `EXE-` + année sur quatre chiffres. */
export const idExercice = (annee: AnneeExercice): string => `EXE-${String(annee).padStart(4, '0')}`
export const exerciceCoherent = (e: Pick<SurExercice, 'id' | 'annee'>): boolean => e.id === idExercice(e.annee)

/** RG-EXE-01 : les quatre trimestres civils de l'exercice. */
export const trimestresDeLExercice = (e: Pick<SurExercice, 'annee' | 'debutMois'>): readonly [Trimestre, Trimestre, Trimestre, Trimestre] => trimestresDeExercice(e.annee, e.debutMois)

/** RG-EXE-02 : `disponible = enveloppe − frais − run existant (global) − reliquats` ; enveloppe nulle : disponible nul. */
export const detailDisponible = (e: Pick<SurExercice, 'enveloppe' | 'fraisStructure' | 'runExistant'>, reliquatsEngages: number): DetailDisponible => {
  const frais = e.fraisStructure ?? 0
  const run = e.runExistant ?? 0
  return {
    enveloppe: e.enveloppe,
    fraisStructure: frais,
    runExistant: run,
    reliquatsEngages,
    disponible: e.enveloppe === null ? null : e.enveloppe - frais - run - reliquatsEngages,
  }
}

/** RG-EXE-03 : Σ des enveloppes de portefeuille saisies. */
export const sommeEnveloppesPortefeuilles = (e: Pick<SurExercice, 'portefeuilles'>): number => somme(e.portefeuilles.map((p) => p.enveloppe ?? 0))

/** RG-EXE-03 : réserve = disponible − Σ enveloppes (peut être négative) ; nulle si le disponible l'est. */
export const reserveNonAffectee = (disponible: number | null, e: Pick<SurExercice, 'portefeuilles'>): number | null =>
  disponible === null ? null : disponible - sommeEnveloppesPortefeuilles(e)

/** RG-EXE-04 : l'enveloppe du portefeuille, sinon la réserve (jamais ignoré). */
export const referencePortefeuille = (e: Pick<SurExercice, 'portefeuilles'>, code: string, reserve: number | null): { readonly reference: number | null; readonly surReserve: boolean } => {
  const enveloppe = e.portefeuilles.find((p) => p.portefeuille === code)?.enveloppe ?? null
  return enveloppe === null ? { reference: reserve, surReserve: true } : { reference: enveloppe, surReserve: false }
}

/** RG-EXE-05 (UX-E34) : TJ interne du portefeuille, sinon le global ; l'équipe n'intervient pas à ce niveau. */
export const tjDuPortefeuille = (e: Pick<SurExercice, 'tjm'>, code: string): number => tjmInterne(e.tjm, { portefeuille: code }).valeur

/** RG-EXE-06 : jours productifs d'un trimestre = jours par ETP et par an ÷ 4. */
export const joursProductifsTrimestre = (e: Pick<SurExercice, 'joursProductifsEtpAn'>): number => e.joursProductifsEtpAn / 4

/** RG-EXE-08 : fonctions transverses actives, dans l'ordre du fichier. */
export const transversesActives = (e: Pick<SurExercice, 'transverses'>): FonctionTransverse[] => e.transverses.filter((t) => t.active)

/** RG-EXE-09 : alertes de l'exercice, jamais bloquantes. */
export const alertesExercice = (e: Pick<SurExercice, 'portefeuilles'>, disponible: number | null, codesConnus: readonly string[]): AlerteExercice[] => {
  const alertes: AlerteExercice[] = []
  const somEnv = sommeEnveloppesPortefeuilles(e)
  if (disponible !== null && somEnv > disponible) alertes.push({ code: 'enveloppes_depassent_disponible', somme: somEnv, disponible })
  for (const p of e.portefeuilles) if (!codesConnus.includes(p.portefeuille)) alertes.push({ code: 'portefeuille_inconnu', portefeuille: p.portefeuille })
  for (const c of codesConnus) if (!e.portefeuilles.some((p) => p.portefeuille === c)) alertes.push({ code: 'portefeuille_sans_parametres', portefeuille: c })
  if (disponible !== null && disponible < 0) alertes.push({ code: 'disponible_negatif', disponible })
  return alertes
}

/** Seuil à partir duquel la consommation d'une enveloppe passe en « attention » (part du demandé dans la référence). */
export const SEUIL_ATTENTION_CONSOMMATION = 0.95

export const NiveauConsommation = z.enum(['ok', 'attention', 'depasse'])
export type NiveauConsommation = z.infer<typeof NiveauConsommation>
export const ConsommationEnveloppe = z.strictObject({ niveau: NiveauConsommation, pourcent: z.number().int(), ecart: z.number() })
export type ConsommationEnveloppe = z.infer<typeof ConsommationEnveloppe>

/**
 * RG-EXE-11 : consommation de la référence d'un portefeuille (son enveloppe, ou la réserve sans enveloppe) par le demandé :
 * `depasse` au-delà de 100 %, `attention` dès 95 %, `ok` sinon ; l'écart est ce qui dépasse la référence. Nulle sans référence ou à référence nulle.
 */
export const consommationEnveloppe = (demande: number, reference: number | null): ConsommationEnveloppe | null => {
  if (reference === null || reference <= 0) return null
  const part = demande / reference
  return { niveau: part > 1 ? 'depasse' : part >= SEUIL_ATTENTION_CONSOMMATION ? 'attention' : 'ok', pourcent: Math.round(part * 100), ecart: ecartMontantBudget(demande, reference).depassement }
}

/** RG-EXE-10 : assemble les règles en synthèse. Les portefeuilles : ceux du paramétrage, puis ceux seulement présents dans l'exercice. */
export const syntheseExercice = (e: SurExercice, entree: EntreeSynthese): SyntheseExercice => {
  const detail = detailDisponible(e, entree.reliquatsEngages)
  const reserve = reserveNonAffectee(detail.disponible, e)
  const codes = [...entree.codesConnus, ...e.portefeuilles.map((p) => p.portefeuille).filter((c) => !entree.codesConnus.includes(c))]
  const portefeuilles = codes.map((code): LignePortefeuilleExercice => {
    const { reference, surReserve } = referencePortefeuille(e, code, reserve)
    const runNouveau = entree.runNouveauParPortefeuille[code] ?? 0
    return {
      portefeuille: code,
      enveloppe: e.portefeuilles.find((p) => p.portefeuille === code)?.enveloppe ?? null,
      surReserve,
      reference,
      runNouveau,
      referenceApresRun: reference === null ? null : reference - runNouveau,
      tjEffectif: tjDuPortefeuille(e, code),
      tjm: { interne: tjmInterne(e.tjm, { portefeuille: code }), externe: resoudreTjm(e.tjm, { portefeuille: code }, 'externe') },
      // Repère de l'exercice : moyenne des quatre trimestres de la capacité staffée (équipes du Paramétrage), jamais saisie.
      capaciteEtp: capaciteMoyenne(entree.capacites ?? SANS_CAPACITE, code, trimestresDeLExercice(e)),
      reliquatsEngages: entree.reliquatsParPortefeuille[code] ?? 0,
    }
  })
  return {
    detail,
    sommeEnveloppes: sommeEnveloppesPortefeuilles(e),
    reserve,
    portefeuilles,
    transversesActives: transversesActives(e),
    joursProductifsTrimestre: joursProductifsTrimestre(e),
    trimestres: quatre(trimestresDeLExercice(e)),
    alertes: alertesExercice(e, detail.disponible, entree.codesConnus),
  }
}

/**
 * Contexte de calcul des montants d'une initiative : TJ interne résolu pour son portefeuille et son équipe (RG-TJM-01 à 03), TJ interne **global** pour les
 * transverses (RG-BUD-14).
 */
export const contexteMontants = (e: SurExercice, portefeuille: string | null, equipe: string | null): ContexteMontants => ({
  exercice: e.id,
  trimestres: quatre(trimestresDeLExercice(e)),
  accompagnementExternePct: e.accompagnementExternePct,
  tj: tjmInterne(e.tjm, { portefeuille, equipe }).valeur,
  tjTransverse: e.tjm.global.interne,
  joursProductifsTrimestre: joursProductifsTrimestre(e),
  transverses: transversesActives(e),
  ...((e.reprise ?? null) === null ? {} : { runAnterieurAuGlobal: true }),
})
