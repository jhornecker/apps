import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { ExerciceId, IniId } from './id.ts'
import { MontantEuros, MontantSigne, StatutBudget, Tj } from './budget.ts'
import { tjDuPortefeuille } from './budget-exercice.ts'
import { estProjetee } from './budget-campagnes.ts'
import { CapaciteTrimestreCampagne, estDatee, type LigneCampagne, type LigneEnveloppeCampagne, type SyntheseCampagne } from './budget-campagne.ts'
import { indexDe, trimestreDe, Trimestre } from './consolidation.ts'
import type { Exercice } from './objets/exercice.ts'
import { comparerIds } from './ordre-ids.ts'
import { etatsPlafond, Priorite, type InitiativeClassable, type ParametragePlafond } from './priorisation.ts'
import { DureeTrimestres } from './temps.ts'

// Grille d'arbitrage de la campagne (UX-E04-F05) : critères, lignes, blocs, alertes, RG-ARB-01 à 14.
// Fonctions pures et déterministes, montants en euros non arrondis (l'arrondi est fait en sortie de requête).

export const OrdreGrille = z.enum(['construction', 'arbitrage'])
export type OrdreGrille = z.infer<typeof OrdreGrille>
export const AffichageGrille = z.enum(['classique', 'portefeuille'])
export type AffichageGrille = z.infer<typeof AffichageGrille>
/** Filtre de priorité : P3 tient lieu de « non triée » ; « non retenue » est un statut budget, pas une priorité (V5-5). */
export const FiltrePriorite = z.enum(['p1', 'p2', 'p3', 'non_retenue'])
export type FiltrePriorite = z.infer<typeof FiltrePriorite>
export const FiltrePlanification = z.enum(['datees', 'a_placer'])
export type FiltrePlanification = z.infer<typeof FiltrePlanification>
export const ColonneTriGrille = z.enum(['initiative', 'titre', 'portefeuille', 'priorite', 'demarrage', 'duree', 'build', 'total', 'coutTotal', 'report'])
export type ColonneTriGrille = z.infer<typeof ColonneTriGrille>
export const TriGrille = z.strictObject({ colonne: ColonneTriGrille, sens: z.enum(['asc', 'desc']) })
export type TriGrille = z.infer<typeof TriGrille>

export const CriteresGrille = z.strictObject({
  affichage: AffichageGrille.default('classique'),
  ordre: OrdreGrille.default('construction'),
  tri: TriGrille.nullable().default(null),
  portefeuille: CodeParametre.nullable().default(null),
  /** Vide : toutes. */
  priorites: z.array(FiltrePriorite).max(4).default([]),
  planification: FiltrePlanification.nullable().default(null),
})
export type CriteresGrille = z.infer<typeof CriteresGrille>

export const AlerteLigne = z.enum(['p1_non_qualifiee', 'datee_sans_p1', 'dependance_non_tenue', 'lots_sur_non_retenue'])
export type AlerteLigne = z.infer<typeof AlerteLigne>
export const NatureReference = z.enum(['disponible', 'enveloppe', 'reserve'])
export type NatureReference = z.infer<typeof NatureReference>

export const LigneGrille = z.strictObject({
  initiative: IniId,
  titre: z.string(),
  portefeuille: CodeParametre.nullable(),
  /** Empreinte de l'initiative (contrôle de concurrence des écritures). */
  empreinte: z.string(),
  reliquat: z.boolean(),
  retenue: z.boolean(),
  priorite: Priorite,
  rang: z.number().int().positive().nullable(),
  statutBudget: StatutBudget,
  datee: z.boolean(),
  demarrage: Trimestre.nullable(),
  /** Début effectif d'une initiative non datée (trimestre souhaité). */
  souhaite: Trimestre.nullable(),
  dureeReference: DureeTrimestres,
  dureeEffective: DureeTrimestres,
  etalee: z.boolean(),
  buildExercice: MontantEuros,
  buildNominal: MontantEuros,
  /** Plus grand build saisissable sur l'exercice (RG-ETA-02). */
  plafondBuild: MontantEuros,
  runExercice: MontantSigne,
  totalExercice: MontantSigne,
  /** Nul : hors cumul (reliquat, non retenue). */
  cumul: MontantSigne.nullable(),
  coutTotalDemande: MontantEuros,
  coutTotalAlloue: MontantEuros,
  /** RG-AJU-08 : écart `alloué − demandé`, **signé** (négatif : baisse), nul sans écart. */
  ajustement: z.strictObject({ montant: MontantSigne, pct: z.number().int() }).nullable(),
  partAnterieure: MontantEuros,
  report: MontantEuros,
  dependancesNonTenues: z.array(IniId),
  alertes: z.array(AlerteLigne),
  modifieeDepuisSnapshot: z.boolean(),
  /** Annotation d'arbitrage de l'initiative (F07), texte brut, nulle sans note : la grille la montre en infobulle (✎). */
  annotation: z.string().nullable(),
  /** `prioriteSiRetenue` : la priorité serait modifiable une fois la ligne retenue (vrai aussi pour une retenue modifiable) ; `priorite` reste faux pour une non retenue. */
  modifiable: z.strictObject({
    priorite: z.boolean(), prioriteSiRetenue: z.boolean(), planification: z.boolean(), statut: z.boolean(),
    /** F06 : saisie du build (étaler) et ajustement du coût total (L6). */
    etalement: z.boolean(), ajustement: z.boolean(),
  }),
})
export type LigneGrille = z.infer<typeof LigneGrille>

export const Flottaison = z.strictObject({ avant: IniId, cumul: MontantSigne, provisoire: z.boolean() })
export type Flottaison = z.infer<typeof Flottaison>

/** Charge de l'exercice d'un portefeuille (reliquats compris) : interne, externe, accompagnement, run. */
export const ChargePortefeuille = z.strictObject({
  interneEuros: MontantEuros,
  interneJh: z.number(),
  externeEuros: MontantEuros,
  accompagnementEuros: MontantEuros,
  accompagnementJh: z.number(),
  run: MontantSigne,
  tj: Tj,
})
export type ChargePortefeuille = z.infer<typeof ChargePortefeuille>

/** Les deux lignes d'en-tête d'un portefeuille en affichage par portefeuille. */
export const EntetePortefeuille = z.strictObject({
  portefeuille: CodeParametre,
  enveloppe: MontantEuros.nullable(),
  surReserve: z.boolean(),
  reference: MontantSigne.nullable(),
  total: MontantEuros,
  ecart: MontantSigne.nullable(),
  report: MontantEuros,
  provisoire: MontantEuros,
  charge: ChargePortefeuille,
  /** Nul si l'extension Capacité est inactive (V5-11). */
  capacite: z.array(CapaciteTrimestreCampagne).length(4).nullable(),
})
export type EntetePortefeuille = z.infer<typeof EntetePortefeuille>

export const BlocGrille = z.strictObject({
  /** Nul : affichage classique, ou les initiatives sans portefeuille. */
  portefeuille: CodeParametre.nullable(),
  reference: z.strictObject({ nature: NatureReference, montant: MontantSigne.nullable() }),
  /** Affichage par portefeuille seulement. */
  entete: EntetePortefeuille.nullable(),
  lignes: z.array(LigneGrille),
  flottaison: Flottaison.nullable(),
})
export type BlocGrille = z.infer<typeof BlocGrille>

export const AlertesGrille = z.strictObject({
  /** P1 retenues hors reliquats. */
  p1: z.number().int(),
  /** Dépassés seulement. */
  plafonds: z.array(z.strictObject({ portefeuille: CodeParametre, p1: z.number().int(), plafond: z.number().int() })),
  p1NonQualifiees: z.array(IniId),
  dateesSansP1: z.array(IniId),
  dependancesNonTenues: z.array(IniId),
  aPlacerPriorisees: z.array(IniId),
  lotsSurNonRetenue: z.array(IniId),
})
export type AlertesGrille = z.infer<typeof AlertesGrille>

export const GrilleArbitrage = z.strictObject({
  exercice: ExerciceId,
  trimestres: z.array(Trimestre).length(4),
  criteres: CriteresGrille,
  blocs: z.array(BlocGrille),
  alertes: AlertesGrille,
  compteurs: z.strictObject({ affichees: z.number().int(), total: z.number().int() }),
  options: z.strictObject({ portefeuilles: z.array(CodeParametre), demarrages: z.array(Trimestre), durees: z.array(DureeTrimestres) }),
  droits: z.strictObject({ arbitrer: z.boolean(), statuer: z.boolean() }),
})
export type GrilleArbitrage = z.infer<typeof GrilleArbitrage>

// --- Règles de la grille (RG-ARB-01 à 14) ---

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)
const EPSILON = 1e-6

/** Durées proposées dans la liste de la colonne Durée (prototype), en trimestres. */
export const DUREES_PROPOSEES: readonly number[] = [1, 2, 3, 4, 5, 6, 8]

/** Les huit trimestres depuis le premier de l'exercice : les démarrages proposés. */
export const demarragesProposes = (trimestres: readonly Trimestre[]): Trimestre[] => {
  const premier = trimestres[0]
  return premier === undefined ? [] : Array.from({ length: 8 }, (_, k) => trimestreDe(indexDe(premier) + k))
}

const estReliquat = (l: LigneCampagne): boolean => l.montants.reliquatEngage
const estNonRetenue = (l: LigneCampagne): boolean => !estProjetee(l.montants)
const estATraiter = (l: LigneCampagne): boolean => estProjetee(l.montants) && !estReliquat(l)

/** RG-ARB-01 : périmètre de la grille, les initiatives de la campagne (les non retenues y figurent). */
export const lignesDeLaGrille = (lignes: readonly LigneCampagne[]): LigneCampagne[] => lignes.filter((l) => l.montants.dansLaCampagne)

/** RG-ARB-02 : rang d'affichage de la priorité ; une non retenue vaut 3, quelle que soit sa priorité. */
export const rangPriorite = (l: Pick<LigneCampagne, 'priorite' | 'montants'>): number => (estProjetee(l.montants) ? ['p1', 'p2', 'p3'].indexOf(l.priorite) : 3)

const debutDe = (l: LigneCampagne): number | null => (l.montants.debutEffectif === null ? null : indexDe(l.montants.debutEffectif))
/** Croissant, le nul en dernier. */
const nulEnDernier = (a: number | null, b: number | null): number => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a - b)
const texte = (x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0)

const dateeAvant = (a: LigneCampagne, b: LigneCampagne): number => Number(!estDatee(a.montants)) - Number(!estDatee(b.montants))
/** Reliquats d'abord, non retenues en dernier. */
const groupe = (l: LigneCampagne): number => (estNonRetenue(l) ? 2 : estReliquat(l) ? 0 : 1)

/** Ordre global de RG-ARB-03, sans le rang : un ordre total (ID en dernier départage), donc transitif. */
const comparerGlobal = (ordre: OrdreGrille) => (a: LigneCampagne, b: LigneCampagne): number => {
  const g = groupe(a) - groupe(b)
  if (g !== 0) return g
  if (groupe(a) === 0) return nulEnDernier(debutDe(a), debutDe(b)) || comparerIds(a.initiative, b.initiative)
  const dates = dateeAvant(a, b)
  const debut = nulEnDernier(debutDe(a), debutDe(b))
  if (ordre === 'arbitrage') return rangPriorite(a) - rangPriorite(b) || dates || debut || comparerIds(a.initiative, b.initiative)
  // Construction : datées par début, non datées par priorité puis début.
  if (dates !== 0) return dates
  return (estDatee(a.montants) ? 0 : rangPriorite(a) - rangPriorite(b)) || debut || comparerIds(a.initiative, b.initiative)
}

/**
 * Les P1 retenues (hors reliquat) d'un même portefeuille se classent par `rang`. Les positions qu'elles occupent restent celles de l'ordre global,
 * seule l'affectation suit le rang (croissant, nul en dernier, ex æquo dans l'ordre global). Construction : le rang joue entre P1 datées, et entre
 * P1 non datées, jamais d'une datée à une non datée (les datées restent avant). Arbitrage : entre toutes les P1 du portefeuille.
 */
const redistribuerRangP1 = (triees: LigneCampagne[], ordre: OrdreGrille): LigneCampagne[] => {
  const cles = new Map<string, number[]>()
  triees.forEach((l, k) => {
    if (l.priorite !== 'p1' || groupe(l) !== 1 || l.portefeuille === null) return
    const cle = `${l.portefeuille}|${ordre === 'construction' && estDatee(l.montants) ? 'd' : 'n'}`
    cles.set(cle, [...(cles.get(cle) ?? []), k])
  })
  const sortie = [...triees]
  for (const positions of cles.values()) {
    const classees = positions.map((k) => triees[k]).filter((l): l is LigneCampagne => l !== undefined).sort((a, b) => nulEnDernier(a.rang, b.rang))
    positions.forEach((k, i) => { const l = classees[i]; if (l !== undefined) sortie[k] = l })
  }
  return sortie
}

/**
 * RG-ARB-03 : ordre de la grille. **Construction** : reliquats, puis datées par début croissant, puis non datées par priorité puis début ;
 * **arbitrage** : reliquats, puis priorité, puis datées avant non datées, puis début. Dans les deux : non retenues en dernier, ID en dernier départage.
 * Le rang des P1 d'un même portefeuille n'entre pas dans un comparateur (il le rendrait non transitif) : il redistribue les positions des P1 du portefeuille
 * (voir `redistribuerRangP1`). Le résultat ne dépend pas de l'ordre d'entrée.
 */
export const ordonner = (lignes: readonly LigneCampagne[], ordre: OrdreGrille): LigneCampagne[] =>
  redistribuerRangP1(lignes.toSorted(comparerGlobal(ordre)), ordre)

const valeurDeColonne = (l: LigneCampagne, colonne: ColonneTriGrille): number | string | null => {
  const m = l.montants
  switch (colonne) {
    case 'initiative': return Number(/(\d+)$/.exec(l.initiative)?.[1] ?? 0)
    case 'titre': return l.titre.toLocaleLowerCase('fr')
    case 'portefeuille': return l.portefeuille
    case 'priorite': return rangPriorite(l)
    case 'demarrage': return debutDe(l)
    case 'duree': return m.dureeEffective
    case 'build': return m.buildExercice
    case 'total': return m.totalExercice
    case 'coutTotal': return m.coutTotalAlloue
    case 'report': return m.report
  }
}

/**
 * RG-ARB-04 : tri de colonne (remplace RG-ARB-03). Les valeurs nulles (démarrage, portefeuille) sont en dernier dans les deux sens ; départage par ID ;
 * les reliquats se mêlent aux autres lignes, les non retenues restent en dernier.
 */
export const trierParColonne = (lignes: readonly LigneCampagne[], tri: TriGrille): LigneCampagne[] =>
  lignes.toSorted((a, b) => {
    const ga = estNonRetenue(a) ? 1 : 0
    const gb = estNonRetenue(b) ? 1 : 0
    if (ga !== gb) return ga - gb
    const x = valeurDeColonne(a, tri.colonne)
    const y = valeurDeColonne(b, tri.colonne)
    let d = 0
    if (x === null || y === null) d = x === y ? 0 : x === null ? 1 : -1
    else d = (typeof x === 'string' && typeof y === 'string' ? texte(x, y) : Number(x) - Number(y)) * (tri.sens === 'asc' ? 1 : -1)
    return d || comparerIds(a.initiative, b.initiative)
  })

/**
 * RG-ARB-05 : filtres (cumulés). `p1`, `p2`, `p3` gardent les retenues de cette priorité, `non_retenue` les non retenues ; `datees` : datée ou reliquat ;
 * `a_placer` : non datée, retenue, hors reliquat.
 */
export const filtrer = (lignes: readonly LigneCampagne[], c: Pick<CriteresGrille, 'portefeuille' | 'priorites' | 'planification'>): LigneCampagne[] =>
  lignes.filter((l) => {
    if (c.portefeuille !== null && l.portefeuille !== c.portefeuille) return false
    if (c.priorites.length > 0 && !(estNonRetenue(l) ? c.priorites.includes('non_retenue') : c.priorites.includes(l.priorite))) return false
    if (c.planification === 'datees' && !(estDatee(l.montants) || estReliquat(l))) return false
    if (c.planification === 'a_placer' && !(!estDatee(l.montants) && estATraiter(l))) return false
    return true
  })

export type LigneCumulee = { readonly ligne: LigneCampagne; readonly cumul: number | null }

/** RG-ARB-06 : cumul, dans l'ordre et après filtres, du total de l'exercice des retenues hors reliquats ; nul pour un reliquat ou une non retenue. */
export const cumuler = (lignes: readonly LigneCampagne[]): LigneCumulee[] => {
  let cumul = 0
  return lignes.map((ligne) => {
    if (!estATraiter(ligne)) return { ligne, cumul: null }
    cumul += ligne.montants.totalExercice
    return { ligne, cumul }
  })
}

type ReferenceBloc = { readonly nature: NatureReference; readonly montant: number | null }

/**
 * RG-ARB-07 : référence du bloc. Classique sans filtre de portefeuille : le disponible de l'exercice. Sinon (bloc de portefeuille, ou classique
 * filtré) : l'enveloppe du portefeuille, ou la réserve non affectée sans enveloppe (V5-3 : le cumul est brut, run compris).
 */
export const referenceDuBloc = (synthese: Pick<SyntheseCampagne, 'disponible' | 'reserve' | 'portefeuilles'>, affichage: AffichageGrille, portefeuille: string | null): ReferenceBloc => {
  if (affichage === 'classique' && portefeuille === null) return { nature: 'disponible', montant: synthese.disponible }
  const l = synthese.portefeuilles.find((x) => x.portefeuille === portefeuille)
  if (l !== undefined && l.enveloppe !== null) return { nature: 'enveloppe', montant: l.enveloppe }
  return { nature: 'reserve', montant: synthese.reserve }
}

/** RG-ARB-08 : la première ligne dont le cumul dépasse strictement la référence ; nulle si aucune. Une seule par bloc. */
export const flottaison = (lignes: readonly LigneCumulee[], reference: number | null): Flottaison | null => {
  if (reference === null) return null
  const x = lignes.find((l) => l.cumul !== null && l.cumul - reference > EPSILON)
  return x === undefined || x.cumul === null ? null : { avant: x.ligne.initiative, cumul: x.cumul, provisoire: !estDatee(x.ligne.montants) }
}

/** RG-ARB-14 : charge de l'exercice d'un portefeuille (reliquats compris) : interne, externe, accompagnement, run, convertis en j/h au TJ du portefeuille. */
export const chargePortefeuille = (lignes: readonly LigneCampagne[], exercice: Pick<Exercice, 'portefeuilles' | 'tjInterne'>, code: string): ChargePortefeuille => {
  const retenues = lignes.filter((l) => l.portefeuille === code && estProjetee(l.montants))
  const tj = tjDuPortefeuille(exercice, code)
  const interneEuros = somme(retenues.map((l) => l.montants.compositionExercice.interne))
  const accompagnementEuros = somme(retenues.map((l) => l.montants.compositionExercice.accompagnement))
  return {
    interneEuros, interneJh: interneEuros / tj, externeEuros: somme(retenues.map((l) => l.montants.compositionExercice.externe)),
    accompagnementEuros, accompagnementJh: accompagnementEuros / tj, run: somme(retenues.map((l) => l.montants.runExercice)), tj,
  }
}

/** RG-ARB-14 : les deux lignes d'en-tête d'un portefeuille. Calculé sur toutes les lignes du portefeuille, jamais sur le filtre ; nul si le portefeuille n'est pas dans la synthèse. */
export const entetePortefeuille = (lignes: readonly LigneCampagne[], synthese: Pick<SyntheseCampagne, 'portefeuilles'>, exercice: Pick<Exercice, 'portefeuilles' | 'tjInterne'>, code: string): EntetePortefeuille | null => {
  const l: LigneEnveloppeCampagne | undefined = synthese.portefeuilles.find((x) => x.portefeuille === code)
  if (l === undefined) return null
  return {
    portefeuille: code, enveloppe: l.enveloppe, surReserve: l.surReserve, reference: l.reference, total: l.total, ecart: l.ecart, report: l.report, provisoire: l.provisoire,
    charge: chargePortefeuille(lignes, exercice, code), capacite: l.capacite,
  }
}

export type BlocCalcule = {
  readonly portefeuille: string | null
  readonly reference: ReferenceBloc
  readonly entete: EntetePortefeuille | null
  readonly lignes: readonly LigneCumulee[]
  readonly flottaison: Flottaison | null
}

/**
 * RG-ARB-09 : blocs de la grille. Classique : un bloc. Par portefeuille : un bloc par portefeuille de l'exercice ayant au moins une ligne après filtres, dans
 * l'ordre de l'exercice, puis un bloc `null` pour les initiatives sans portefeuille. Chaque bloc : ordre (RG-ARB-03 ou 04), cumul, référence, flottaison.
 */
export const blocs = (lignes: readonly LigneCampagne[], criteres: CriteresGrille, synthese: SyntheseCampagne, exercice: Pick<Exercice, 'portefeuilles' | 'tjInterne'>): BlocCalcule[] => {
  const base = lignesDeLaGrille(lignes)
  const ordonnees = (ls: readonly LigneCampagne[]): LigneCampagne[] => (criteres.tri === null ? ordonner(ls, criteres.ordre) : trierParColonne(ls, criteres.tri))
  const filtrees = filtrer(base, criteres)
  const construire = (portefeuille: string | null, ls: readonly LigneCampagne[], affichage: AffichageGrille, filtre: string | null): BlocCalcule => {
    const cumulees = cumuler(ordonnees(ls))
    const reference = referenceDuBloc(synthese, affichage, filtre)
    return {
      portefeuille, reference, lignes: cumulees, flottaison: flottaison(cumulees, reference.montant),
      entete: affichage === 'portefeuille' && portefeuille !== null ? entetePortefeuille(base, synthese, exercice, portefeuille) : null,
    }
  }
  if (criteres.affichage === 'classique') return [construire(null, filtrees, 'classique', criteres.portefeuille)]
  const codes = synthese.portefeuilles.map((x) => x.portefeuille).filter((c): c is string => c !== null)
  for (const l of filtrees) if (l.portefeuille !== null && !codes.includes(l.portefeuille)) codes.push(l.portefeuille)
  const sortie = codes.map((c) => ({ c, ls: filtrees.filter((l) => l.portefeuille === c) })).filter((x) => x.ls.length > 0).map((x) => construire(x.c, x.ls, 'portefeuille', x.c))
  const sans = filtrees.filter((l) => l.portefeuille === null)
  if (sans.length > 0) sortie.push(construire(null, sans, 'portefeuille', null))
  return sortie
}

/** RG-ARB-10 : P1 non qualifiée, une P1 retenue (hors reliquat) restée « entrant roadmap ». */
export const alerteP1NonQualifiee = (l: LigneCampagne): boolean => l.priorite === 'p1' && l.montants.statutBudget === 'entrant_roadmap' && estATraiter(l)

/** RG-ARB-11 : datée sans être P1. */
export const alerteDateeSansP1 = (l: LigneCampagne): boolean => estDatee(l.montants) && l.priorite !== 'p1' && estATraiter(l)

/** Ce que la règle de dépendance lit d'une initiative cible : datée ou non, reliquat, trimestre de fin. */
export type CibleDependanceCampagne = { readonly datee: boolean; readonly reliquat: boolean; readonly fin: Trimestre | null }

/** Cible issue d'une ligne de la campagne : sa fin effective (phasage compris). */
export const cibleDeLigne = (l: LigneCampagne): CibleDependanceCampagne => ({ datee: estDatee(l.montants), reliquat: estReliquat(l), fin: l.montants.finEffective })

/** Cible hors campagne : datée par son démarrage, fin = démarrage + durée − 1 (durée de référence : un trimestre si nulle). */
export const cibleHorsCampagne = (i: { readonly demarrage: Trimestre | null; readonly dureeTrimestres: number | null }): CibleDependanceCampagne => ({
  datee: i.demarrage !== null, reliquat: false, fin: i.demarrage === null ? null : trimestreDe(indexDe(i.demarrage) + (i.dureeTrimestres ?? 1) - 1),
})

/**
 * RG-ARB-12 : dépendances non tenues sur les dates de la campagne. Vide si l'initiative n'est pas datée (ou pas retenue hors reliquat). Une dépendance est non
 * tenue si sa cible est inconnue, non datée (hors reliquat), sans fin, ou si l'initiative démarre avant (ou pendant) le dernier trimestre de la cible.
 */
export const dependancesCampagneNonTenues = (l: LigneCampagne, cibles: ReadonlyMap<string, CibleDependanceCampagne>): IniId[] => {
  const debut = debutDe(l)
  if (!estDatee(l.montants) || debut === null || !estATraiter(l)) return []
  const nonTenues = [...new Set(l.dependances)].filter((x) => {
    const c = cibles.get(x)
    if (c === undefined || (!c.datee && !c.reliquat) || c.fin === null) return true
    return debut <= indexDe(c.fin)
  })
  return nonTenues.flatMap((x) => { const id = IniId.safeParse(x); return id.success ? [id.data] : [] }).sort(comparerIds)
}

/** Alertes de la ligne, dans un ordre fixe. */
export const alertesDeLigne = (l: LigneCampagne, nonTenues: readonly IniId[]): AlerteLigne[] => {
  const a: AlerteLigne[] = []
  if (alerteP1NonQualifiee(l)) a.push('p1_non_qualifiee')
  if (alerteDateeSansP1(l)) a.push('datee_sans_p1')
  if (nonTenues.length > 0) a.push('dependance_non_tenue')
  if (estNonRetenue(l) && l.lotsActifs > 0) a.push('lots_sur_non_retenue')
  return a
}

const classable = (l: LigneCampagne): InitiativeClassable => ({ id: l.initiative, portefeuille: l.portefeuille, statut: l.statut, priorite: l.priorite, rang: l.rang })

/**
 * RG-ARB-13 : alertes du bandeau d'outils, sur **toutes** les lignes de la campagne (jamais sur le filtre). `p1` : P1 retenues hors reliquats ; `plafonds` :
 * portefeuilles dont le plafond de P1 (L4-E05) est dépassé ; `aPlacerPriorisees` : non datées P1 ou P2.
 */
export const alertesGrille = (lignes: readonly LigneCampagne[], plafond: ParametragePlafond, cibles: ReadonlyMap<string, CibleDependanceCampagne>): AlertesGrille => {
  const base = lignesDeLaGrille(lignes)
  const ids = (ls: readonly LigneCampagne[]): IniId[] => ls.map((l) => l.initiative).sort(comparerIds)
  const aTraiter = base.filter(estATraiter)
  return {
    p1: aTraiter.filter((l) => l.priorite === 'p1').length,
    plafonds: etatsPlafond(base.filter((l) => estProjetee(l.montants)).map(classable), plafond).filter((e) => e.depasse).map((e) => ({ portefeuille: e.portefeuille, p1: e.nombre, plafond: e.plafond })),
    p1NonQualifiees: ids(base.filter(alerteP1NonQualifiee)),
    dateesSansP1: ids(base.filter(alerteDateeSansP1)),
    dependancesNonTenues: ids(base.filter((l) => dependancesCampagneNonTenues(l, cibles).length > 0)),
    aPlacerPriorisees: ids(aTraiter.filter((l) => !estDatee(l.montants) && (l.priorite === 'p1' || l.priorite === 'p2'))),
    lotsSurNonRetenue: ids(base.filter((l) => estNonRetenue(l) && l.lotsActifs > 0)),
  }
}

/** RG-AJU-08 : ajustement affiché (« −200 K€ · −20 % », « +200 K€ · +20 % »), **signé** ; nul si l'écart est de 0,5 € ou moins, ou sans coût demandé. `m.reduction` vaut `demandé − alloué`. */
export const ajustementAffiche = (m: Pick<LigneCampagne['montants'], 'reduction' | 'coutTotalDemande'>): { readonly montant: number; readonly pct: number } | null => {
  if (Math.abs(m.reduction) <= 0.5 || m.coutTotalDemande <= 0) return null
  const ecart = -m.reduction
  return { montant: Math.round(ecart), pct: Math.round((ecart / m.coutTotalDemande) * 100) }
}
