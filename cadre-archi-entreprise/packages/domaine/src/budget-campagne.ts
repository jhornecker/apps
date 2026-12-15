import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { ExerciceId, type IniId } from './id.ts'
import { AnneeExercice, Etp, MontantEuros, MontantSigne } from './budget.ts'
import type { SyntheseExercice } from './budget-exercice.ts'
import { SANS_CAPACITE, type CapaciteParTrimestre } from './capacite-staffee.ts'
import type { MontantsInitiative } from './budget-montants.ts'
import { Trimestre } from './consolidation.ts'
import { estProjetee } from './budget-campagnes.ts'
import type { Exercice } from './objets/exercice.ts'
import type { Priorite } from './priorisation.ts'

// Cadre commun des vues de la campagne (UX-E04-F08) : synthèse du bandeau (totaux, enveloppes, capacité), RG-CAD-01 à 06.
// Fonctions pures, montants en euros **non arrondis** (l'arrondi est fait en sortie de requête, jamais ici).

/** Capacité d'un trimestre : charge interne en ETP des initiatives datées, puis avec les « à placer », contre la capacité saisie. */
export const CapaciteTrimestreCampagne = z.strictObject({
  trimestre: Trimestre,
  /** Retenues datées et reliquats. */
  etpDatees: Etp,
  /** Plus les « à placer » (à leur date souhaitée). */
  etpTous: Etp,
  /** Nul : capacité non renseignée. */
  capaciteEtp: Etp.nullable(),
  /** `etpDatees > capaciteEtp` ; sur la ligne globale, aussi dès qu'un portefeuille dépasse (pas de compensation, V8-7). */
  depasse: z.boolean(),
  /** Ligne globale seulement ; vide par portefeuille. */
  portefeuillesEnDepassement: z.array(CodeParametre),
})
export type CapaciteTrimestreCampagne = z.infer<typeof CapaciteTrimestreCampagne>

export const LigneEnveloppeCampagne = z.strictObject({
  /** Nul : les initiatives sans portefeuille. */
  portefeuille: CodeParametre.nullable(),
  enveloppe: MontantEuros.nullable(),
  surReserve: z.boolean(),
  /** Nulle : ni enveloppe ni réserve calculable (enveloppe globale non saisie). */
  reference: MontantSigne.nullable(),
  total: MontantEuros,
  ferme: MontantEuros,
  provisoire: MontantEuros,
  report: MontantEuros,
  ecart: MontantSigne.nullable(),
  /** Nul si l'extension Capacité est inactive (V8-8). */
  capacite: z.array(CapaciteTrimestreCampagne).length(4).nullable(),
})
export type LigneEnveloppeCampagne = z.infer<typeof LigneEnveloppeCampagne>

export const AlerteCampagne = z.enum(['enveloppes_superieures_au_disponible'])
export type AlerteCampagne = z.infer<typeof AlerteCampagne>

export const SyntheseCampagne = z.strictObject({
  exercice: ExerciceId,
  annee: AnneeExercice,
  trimestres: z.array(Trimestre).length(4),
  /** Nulle tant que l'enveloppe globale n'est pas saisie : le disponible et les écarts le sont alors aussi. */
  enveloppe: MontantEuros.nullable(),
  fraisStructure: MontantEuros,
  runExistant: MontantEuros,
  reliquats: MontantEuros,
  disponible: MontantSigne.nullable(),
  ferme: MontantEuros,
  avecAPlacer: MontantEuros,
  provisoire: MontantEuros,
  ecart: MontantSigne.nullable(),
  ecartFerme: MontantSigne.nullable(),
  report: MontantEuros,
  sommeEnveloppes: MontantEuros,
  reserve: MontantSigne.nullable(),
  portefeuilles: z.array(LigneEnveloppeCampagne),
  capacite: z.array(CapaciteTrimestreCampagne).length(4).nullable(),
  alertes: z.array(AlerteCampagne),
})
export type SyntheseCampagne = z.infer<typeof SyntheseCampagne>

// --- Entrée commune des règles de la campagne ---

/**
 * Une initiative vue par la campagne : ses montants (F02, non arrondis) et ce que la grille lit en plus. Construite par l'application ;
 * `dependances` est ramenée à des initiatives (un lot renvoie à la sienne).
 */
export type LigneCampagne = {
  readonly initiative: IniId
  readonly titre: string
  /** Statut de cycle de vie de l'initiative (une initiative close ou abandonnée ne compte pas au plafond de P1). */
  readonly statut: string
  readonly portefeuille: string | null
  readonly priorite: Priorite
  readonly dependances: readonly string[]
  /** Lots ni `livre` ni `abandonne`. */
  readonly lotsActifs: number
  /** TJM interne résolu de l'initiative (portefeuille et équipe, RG-TJM-03), posé avec ses montants : l'en-tête de portefeuille convertit chaque ligne à son TJM. */
  readonly tjInterne: number
  readonly montants: MontantsInitiative
}

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)

/** Datée : un trimestre de démarrage arbitré (le calcul d'une initiative non datée porte sur le trimestre souhaité, « provisoire »). */
export const estDatee = (m: Pick<MontantsInitiative, 'provisoire' | 'debutEffectif'>): boolean => !m.provisoire && m.debutEffectif !== null


export type PerimetreCampagne = {
  readonly retenues: readonly LigneCampagne[]
  readonly reliquats: readonly LigneCampagne[]
  readonly nouvelles: readonly LigneCampagne[]
  readonly datees: readonly LigneCampagne[]
}

/** RG-CAD-01 : retenues (au sens de F08, c.-à-d. **projetées** : F12 V12-1), reliquats (engagées avant l'exercice), nouvelles (hors reliquats) et datées (nouvelles non provisoires). */
export const perimetre = (lignes: readonly LigneCampagne[]): PerimetreCampagne => {
  const retenues = lignes.filter((l) => estProjetee(l.montants))
  const nouvelles = retenues.filter((l) => !l.montants.reliquatEngage)
  return { retenues, reliquats: retenues.filter((l) => l.montants.reliquatEngage), nouvelles, datees: nouvelles.filter((l) => estDatee(l.montants)) }
}

const total = (lignes: readonly LigneCampagne[]): number => somme(lignes.map((l) => l.montants.totalExercice))
const report = (lignes: readonly LigneCampagne[]): number => somme(lignes.map((l) => l.montants.report))
const ecartDe = (reference: number | null, montant: number): number | null => (reference === null ? null : reference - montant)

type Totaux = Pick<SyntheseCampagne, 'enveloppe' | 'fraisStructure' | 'runExistant' | 'reliquats' | 'disponible' | 'ferme' | 'avecAPlacer' | 'provisoire' | 'ecart' | 'ecartFerme' | 'report'>

/**
 * RG-CAD-02 : l'enveloppe, les frais, le run existant, les reliquats et le disponible sont **repris** de F01 (`detailDisponible`), jamais recalculés.
 * `ferme` = total de l'exercice des datées ; `avecAPlacer` = celui des nouvelles ; `provisoire` = leur différence ; `ecart = disponible − avecAPlacer`.
 */
export const totauxCampagne = (lignes: readonly LigneCampagne[], synthese: Pick<SyntheseExercice, 'detail'>): Totaux => {
  const p = perimetre(lignes)
  const ferme = total(p.datees)
  const avecAPlacer = total(p.nouvelles)
  const { detail } = synthese
  return {
    enveloppe: detail.enveloppe,
    fraisStructure: detail.fraisStructure,
    runExistant: detail.runExistant,
    reliquats: detail.reliquatsEngages,
    disponible: detail.disponible,
    ferme,
    avecAPlacer,
    provisoire: avecAPlacer - ferme,
    ecart: ecartDe(detail.disponible, avecAPlacer),
    ecartFerme: ecartDe(detail.disponible, ferme),
    report: report(p.retenues),
  }
}

/** RG-CAD-03 : la somme des enveloppes et la réserve sont celles de F01 ; alerte quand les enveloppes dépassent le disponible. */
export const reserveEtAlerte = (synthese: Pick<SyntheseExercice, 'detail' | 'sommeEnveloppes' | 'reserve'>): { readonly sommeEnveloppes: number; readonly reserve: number | null; readonly alertes: AlerteCampagne[] } => ({
  sommeEnveloppes: synthese.sommeEnveloppes,
  reserve: synthese.reserve,
  alertes: synthese.detail.disponible !== null && synthese.sommeEnveloppes > synthese.detail.disponible ? ['enveloppes_superieures_au_disponible'] : [],
})

/** Une ligne d'enveloppe sans la capacité (RG-CAD-04). */
export type LigneEnveloppeSansCapacite = Omit<LigneEnveloppeCampagne, 'capacite'>

/**
 * RG-CAD-04 : une ligne par portefeuille de l'exercice, dans son ordre (enveloppe, sinon réserve : F01) ; `total` = nouvelles du portefeuille,
 * `ferme` = datées, `report` = retenues reliquats compris, `ecart = référence − total`. Une ligne `portefeuille: null` seulement s'il existe des
 * retenues sans portefeuille (référence : la réserve). Invariant : Σ total = `avecAPlacer`.
 */
export const lignesEnveloppes = (lignes: readonly LigneCampagne[], synthese: Pick<SyntheseExercice, 'portefeuilles' | 'reserve'>): LigneEnveloppeSansCapacite[] => {
  const p = perimetre(lignes)
  const ligne = (code: string | null, enveloppe: number | null, surReserve: boolean, reference: number | null): LigneEnveloppeSansCapacite => {
    const deCode = (l: LigneCampagne): boolean => l.portefeuille === code
    const totalDuPortefeuille = total(p.nouvelles.filter(deCode))
    const ferme = total(p.datees.filter(deCode))
    return { portefeuille: code, enveloppe, surReserve, reference, total: totalDuPortefeuille, ferme, provisoire: totalDuPortefeuille - ferme, report: report(p.retenues.filter(deCode)), ecart: ecartDe(reference, totalDuPortefeuille) }
  }
  const sortie = synthese.portefeuilles.map((x) => ligne(x.portefeuille, x.enveloppe, x.surReserve, x.reference))
  if (p.retenues.some((l) => l.portefeuille === null)) sortie.push(ligne(null, null, true, synthese.reserve))
  return sortie
}

/** Charge interne (ETP) d'une initiative sur le trimestre `k` de l'exercice (F02, RG-BUD-13 : interne et accompagnement, au TJ du portefeuille). */
const etpDuTrimestre = (l: LigneCampagne, k: number): number => l.montants.trimestresExercice[k]?.chargeInterneEtp ?? 0

/**
 * RG-CAD-05 : capacité d'un portefeuille, par trimestre. `etpDatees` : retenues datées ou reliquats ; `etpTous` : toutes les retenues ;
 * `depasse` : `etpDatees > capaciteEtp` (jamais sans capacité connue). La capacité est celle des équipes du trimestre (LLD exercice-budgetaire § 2.2).
 */
export const capaciteParPortefeuille = (lignes: readonly LigneCampagne[], capacites: CapaciteParTrimestre, code: string, trimestres: readonly Trimestre[]): CapaciteTrimestreCampagne[] => {
  const retenues = perimetre(lignes).retenues.filter((l) => l.portefeuille === code)
  return trimestres.map((trimestre, k) => {
    const capaciteEtp = capacites(code, trimestre)
    const etpDatees = somme(retenues.filter((l) => l.montants.reliquatEngage || estDatee(l.montants)).map((l) => etpDuTrimestre(l, k)))
    return { trimestre, etpDatees, etpTous: somme(retenues.map((l) => etpDuTrimestre(l, k))), capaciteEtp, depasse: capaciteEtp !== null && etpDatees > capaciteEtp, portefeuillesEnDepassement: [] }
  })
}

/**
 * RG-CAD-06 : capacité globale, par trimestre : somme des portefeuilles contre la capacité totale ; `portefeuillesEnDepassement` nomme ceux
 * qui dépassent. **Aucune compensation** (V8-7) : `depasse` dès que le total ou un portefeuille dépasse.
 */
export const capaciteGlobale = (parPortefeuille: ReadonlyMap<string, readonly CapaciteTrimestreCampagne[]>, capacites: CapaciteParTrimestre, trimestres: readonly Trimestre[]): CapaciteTrimestreCampagne[] => {
  return trimestres.map((trimestre, k) => {
    const capaciteEtp = capacites(null, trimestre)
    const colonnes = [...parPortefeuille.entries()].map(([code, c]) => ({ code, c: c[k] }))
    const etpDatees = somme(colonnes.map((x) => x.c?.etpDatees ?? 0))
    const portefeuillesEnDepassement = colonnes.filter((x) => x.c?.depasse === true).map((x) => x.code)
    return { trimestre, etpDatees, etpTous: somme(colonnes.map((x) => x.c?.etpTous ?? 0)), capaciteEtp, depasse: (capaciteEtp !== null && etpDatees > capaciteEtp) || portefeuillesEnDepassement.length > 0, portefeuillesEnDepassement }
  })
}

/** RG-CAD-01 à 06 assemblées : la synthèse du bandeau. Montants et ETP **non arrondis**. */
export const syntheseCampagne = (exercice: Pick<Exercice, 'id' | 'annee' | 'portefeuilles'>, synthese: SyntheseExercice, lignes: readonly LigneCampagne[], capacites: CapaciteParTrimestre = SANS_CAPACITE): SyntheseCampagne => {
  const trimestres = [...synthese.trimestres]
  const parPortefeuille = new Map(synthese.portefeuilles.map((x) => [x.portefeuille, capaciteParPortefeuille(lignes, capacites, x.portefeuille, trimestres)] as const))
  const reserve = reserveEtAlerte(synthese)
  return {
    exercice: exercice.id,
    annee: exercice.annee,
    trimestres,
    ...totauxCampagne(lignes, synthese),
    sommeEnveloppes: reserve.sommeEnveloppes,
    reserve: reserve.reserve,
    portefeuilles: lignesEnveloppes(lignes, synthese).map((l) => ({ ...l, capacite: l.portefeuille === null ? null : (parPortefeuille.get(l.portefeuille) ?? null) })),
    capacite: capaciteGlobale(parPortefeuille, capacites, trimestres),
    alertes: reserve.alertes,
  }
}
