import { CampagneId, ExerciceId, type IniId } from './id.ts'
import { trimestresDeExercice, type NatureCampagne, type PeriodeCampagne } from './budget.ts'
import type { MontantsInitiative } from './budget-montants.ts'
import { indexDe, type Trimestre } from './consolidation.ts'
import type { ErreurMetier } from './erreur.ts'
import type { Campagne, Exercice } from './objets/exercice.ts'
import type { Initiative } from './objets/initiative.ts'
import { err, ok, type Result } from './result.ts'

// Campagnes de l'exercice (UX-E04-F11) et retenue par campagne (UX-E04-F12) : fonctions pures. LLD `docs/lld/UX-E04-F11.md`, `UX-E04-F12.md`.
// Une campagne est une ligne de `exercice.campagnes` ; sa période (code neutre) donne sa nature, son début et sa durée.

type DefinitionPeriode = {
  readonly periode: PeriodeCampagne
  readonly nature: NatureCampagne
  /** Rang du premier trimestre dans l'exercice (1 à 4). */
  readonly debut: 1 | 2 | 3 | 4
  readonly duree: 1 | 2 | 4
  /** Suffixe de l'ID (`EXE-2027-T1`). */
  readonly suffixe: string
}

/** RG-CPG-01, RG-CPG-02 : les sept périodes d'un exercice, dans l'ordre d'écriture du fichier. */
export const PERIODES_CAMPAGNE: readonly DefinitionPeriode[] = [
  { periode: 'annuelle', nature: 'annuelle', debut: 1, duree: 4, suffixe: 'A' },
  { periode: 't1', nature: 'periode', debut: 1, duree: 1, suffixe: 'T1' },
  { periode: 's1', nature: 'periode', debut: 1, duree: 2, suffixe: 'S1' },
  { periode: 't2', nature: 'periode', debut: 2, duree: 1, suffixe: 'T2' },
  { periode: 't3', nature: 'periode', debut: 3, duree: 1, suffixe: 'T3' },
  { periode: 's2', nature: 'periode', debut: 3, duree: 2, suffixe: 'S2' },
  { periode: 't4', nature: 'periode', debut: 4, duree: 1, suffixe: 'T4' },
]

const definition = (periode: PeriodeCampagne): DefinitionPeriode => {
  const d = PERIODES_CAMPAGNE.find((x) => x.periode === periode)
  // Table exhaustive sur l'énumération : jamais atteint.
  if (d === undefined) throw new Error(`période inconnue : ${periode}`)
  return d
}

export const naturePeriode = (periode: PeriodeCampagne): NatureCampagne => definition(periode).nature
/** Rangs (1 à 4) des trimestres de l'exercice couverts par la période. */
export const rangsPeriode = (periode: PeriodeCampagne): readonly number[] => {
  const d = definition(periode)
  return Array.from({ length: d.duree }, (_, k) => d.debut + k)
}
export const debutPeriode = (periode: PeriodeCampagne): number => definition(periode).debut
export const dureePeriode = (periode: PeriodeCampagne): number => definition(periode).duree

/** RG-CPG-02 : la période d'une saisie (nature, début, durée) ; `null` si la combinaison n'existe pas (semestre au 2e trimestre, durée 3…). */
export const periodeDepuis = (nature: NatureCampagne, debut: number, duree: number): PeriodeCampagne | null =>
  PERIODES_CAMPAGNE.find((d) => d.nature === nature && d.debut === debut && d.duree === duree)?.periode ?? null

/** `EXE-2027` + `t1` → `EXE-2027-T1`. */
export const idCampagne = (exercice: ExerciceId, periode: PeriodeCampagne): CampagneId => CampagneId.parse(`${exercice}-${definition(periode).suffixe}`)

/** `EXE-2027-T1` → `{ exercice: 'EXE-2027', periode: 't1' }`. */
export const lireCampagneId = (id: CampagneId): { readonly exercice: ExerciceId; readonly periode: PeriodeCampagne } => {
  const suffixe = id.slice(9)
  const d = PERIODES_CAMPAGNE.find((x) => x.suffixe === suffixe)
  if (d === undefined) throw new Error(`campagne invalide : ${id}`)
  return { exercice: ExerciceId.parse(id.slice(0, 8)), periode: d.periode }
}

/** Les trimestres civils couverts par la période (`debutMois` de l'exercice respecté). */
export const trimestresPeriode = (exercice: Pick<Exercice, 'annee' | 'debutMois'>, periode: PeriodeCampagne): Trimestre[] => {
  const tous = trimestresDeExercice(exercice.annee, exercice.debutMois)
  return rangsPeriode(periode).flatMap((r) => (tous[r - 1] === undefined ? [] : [tous[r - 1] as Trimestre]))
}

export const campagneDe = (exercice: Pick<Exercice, 'campagnes'>, periode: PeriodeCampagne): Campagne | undefined => exercice.campagnes.find((c) => c.periode === periode)

/** Annuelle : tous les portefeuilles de l'exercice (calculé) ; période : sa liste. */
export const portefeuillesDeCampagne = (exercice: Pick<Exercice, 'portefeuilles'>, c: Pick<Campagne, 'periode' | 'portefeuilles'>): readonly string[] =>
  c.periode === 'annuelle' ? exercice.portefeuilles.map((p) => p.portefeuille) : c.portefeuilles

const seCroisent = (a: PeriodeCampagne, b: PeriodeCampagne): boolean => rangsPeriode(a).some((r) => rangsPeriode(b).includes(r))

/**
 * RG-CPG-05 : la première campagne de période (autre que `periode`) qui partage un portefeuille sur un trimestre commun, avec ce portefeuille ; `null` sinon.
 * L'annuelle n'entre pas dans ce contrôle.
 */
export const chevauchement = (
  exercice: Pick<Exercice, 'campagnes'>, periode: PeriodeCampagne, portefeuilles: readonly string[],
): { readonly campagne: PeriodeCampagne; readonly portefeuille: string } | null => {
  if (periode === 'annuelle') return null
  for (const c of exercice.campagnes) {
    if (c.periode === 'annuelle' || c.periode === periode || !seCroisent(c.periode, periode)) continue
    const commun = portefeuilles.find((p) => c.portefeuilles.includes(p))
    if (commun !== undefined) return { campagne: c.periode, portefeuille: commun }
  }
  return null
}

/**
 * RG-CPG-03 révisée (F16 Q1, cadence retirée) : portefeuilles pré-cochés à l'ouverture de `periode` : ceux de la **dernière campagne de période de même durée**
 * (ouverte ou clôturée ; la plus tardive par son début, autre que `periode`), moins ceux qui chevaucheraient ; vide pour l'annuelle ou sans campagne de cette durée.
 */
export const portefeuillesProposes = (exercice: Pick<Exercice, 'portefeuilles' | 'campagnes'>, periode: PeriodeCampagne): string[] => {
  if (periode === 'annuelle') return []
  const duree = dureePeriode(periode)
  const derniere = exercice.campagnes
    .filter((c) => c.periode !== 'annuelle' && c.periode !== periode && dureePeriode(c.periode) === duree)
    .toSorted((a, b) => debutPeriode(b.periode) - debutPeriode(a.periode))[0]
  if (derniere === undefined) return []
  const deja = campagneDe(exercice, periode)?.portefeuilles ?? []
  return derniere.portefeuilles.filter((p) => chevauchement(exercice, periode, [p]) === null && !deja.includes(p))
}

/**
 * RG-CPG-09 réécrite (F11 Q1, F16 Q1) : l'annuelle si elle n'existe pas ; chaque période non ouverte d'une durée déjà pratiquée (au moins une campagne de période
 * de cette durée existe) qui a au moins un portefeuille proposé, avec ces portefeuilles. Rien n'est stocké ; aucune cadence.
 */
export type PeriodeAOuvrir = { readonly periode: PeriodeCampagne; readonly portefeuilles: readonly string[] }
export const periodesAOuvrir = (exercice: Pick<Exercice, 'portefeuilles' | 'campagnes'>): PeriodeAOuvrir[] =>
  PERIODES_CAMPAGNE.flatMap((d): PeriodeAOuvrir[] => {
    if (campagneDe(exercice, d.periode) !== undefined) return []
    if (d.periode === 'annuelle') return [{ periode: d.periode, portefeuilles: [] }]
    const proposes = portefeuillesProposes(exercice, d.periode)
    return proposes.length === 0 ? [] : [{ periode: d.periode, portefeuilles: proposes }]
  })

const ordonner = (campagnes: readonly Campagne[]): Campagne[] =>
  campagnes.toSorted((a, b) => PERIODES_CAMPAGNE.findIndex((d) => d.periode === a.periode) - PERIODES_CAMPAGNE.findIndex((d) => d.periode === b.periode))

const sansDoublon = (codes: readonly string[]): string[] => [...new Set(codes)]

type ExerciceCampagnes = Pick<Exercice, 'id' | 'portefeuilles' | 'campagnes'>

/** RG-CPG-03, 04, 05 : ouvre la campagne de la période. Rend l'exercice avec la campagne ajoutée, en cours. */
export const ouvrir = <E extends ExerciceCampagnes>(exercice: E, periode: PeriodeCampagne, portefeuilles: readonly string[]): Result<E, ErreurMetier> => {
  const existante = campagneDe(exercice, periode)
  if (existante !== undefined) {
    return err(periode === 'annuelle' ? { code: 'annuelle_existante', exercice: exercice.id } : { code: 'campagne_existante', campagne: idCampagne(exercice.id, periode) })
  }
  const codes = sansDoublon(portefeuilles)
  if (periode === 'annuelle' && codes.length > 0) return err({ code: 'validation', chemin: 'portefeuilles', detail: 'portefeuilles_annuelle' })
  if (periode !== 'annuelle' && codes.length === 0) return err({ code: 'validation', chemin: 'portefeuilles', detail: 'portefeuilles_requis' })
  const conflit = chevauchement(exercice, periode, codes)
  if (conflit !== null) return err({ code: 'chevauchement_campagne', campagne: idCampagne(exercice.id, conflit.campagne), portefeuille: conflit.portefeuille })
  return ok({ ...exercice, campagnes: ordonner([...exercice.campagnes, { periode, portefeuilles: codes, etat: 'en_cours', cloture: null }]) })
}

const introuvable = (exercice: ExerciceCampagnes, periode: PeriodeCampagne): ErreurMetier => ({ code: 'objet_introuvable', id: idCampagne(exercice.id, periode) })

/** V11-9 : ajoute des portefeuilles à une campagne de période en cours ; les codes déjà présents sont ignorés. */
export const ajouterPortefeuilles = <E extends ExerciceCampagnes>(exercice: E, periode: PeriodeCampagne, portefeuilles: readonly string[]): Result<E, ErreurMetier> => {
  const c = campagneDe(exercice, periode)
  if (c === undefined) return err(introuvable(exercice, periode))
  if (periode === 'annuelle') return err({ code: 'validation', chemin: 'campagne', detail: 'campagne_annuelle' })
  if (c.etat !== 'en_cours') return err({ code: 'etat_incompatible', id: idCampagne(exercice.id, periode), statut: c.etat })
  const nouveaux = sansDoublon(portefeuilles).filter((p) => !c.portefeuilles.includes(p))
  if (nouveaux.length === 0) return ok(exercice)
  const conflit = chevauchement(exercice, periode, nouveaux)
  if (conflit !== null) return err({ code: 'chevauchement_campagne', campagne: idCampagne(exercice.id, conflit.campagne), portefeuille: conflit.portefeuille })
  return ok({ ...exercice, campagnes: exercice.campagnes.map((x) => (x.periode === periode ? { ...x, portefeuilles: [...x.portefeuilles, ...nouveaux] } : x)) })
}

/** V11-10 (Q3) : annule l'ouverture d'une campagne en cours tant qu'aucune initiative n'y est retenue. */
export const annuler = <E extends ExerciceCampagnes>(exercice: E, periode: PeriodeCampagne, retenues: number): Result<E, ErreurMetier> => {
  const c = campagneDe(exercice, periode)
  if (c === undefined) return err(introuvable(exercice, periode))
  if (c.etat !== 'en_cours') return err({ code: 'etat_incompatible', id: idCampagne(exercice.id, periode), statut: c.etat })
  if (retenues > 0) return err({ code: 'campagne_non_vide', campagne: idCampagne(exercice.id, periode), retenues })
  return ok({ ...exercice, campagnes: exercice.campagnes.filter((x) => x.periode !== periode) })
}

/** Changer de période change l'identifiant de la campagne : refusé tant qu'une initiative y est retenue ou si la période visée existe déjà. */
const refusChangementDePeriode = (exercice: ExerciceCampagnes, ancienne: PeriodeCampagne, nouvelle: PeriodeCampagne, retenues: Readonly<Record<string, number>>): ErreurMetier | null => {
  const totalRetenues = Object.values(retenues).reduce((s, n) => s + n, 0)
  if (totalRetenues > 0) return { code: 'campagne_non_vide', campagne: idCampagne(exercice.id, ancienne), retenues: totalRetenues }
  if (campagneDe(exercice, nouvelle) === undefined) return null
  return nouvelle === 'annuelle' ? { code: 'annuelle_existante', exercice: exercice.id } : { code: 'campagne_existante', campagne: idCampagne(exercice.id, nouvelle) }
}

/** Même période : retirer un portefeuille qui porte une retenue est refusé ; sans changement de portefeuille, l'exercice reste tel quel (`'inchange'`). */
const refusSansChangerDePeriode = (
  exercice: ExerciceCampagnes, c: Campagne, ancienne: PeriodeCampagne, codes: readonly string[], retenues: Readonly<Record<string, number>>,
): ErreurMetier | 'inchange' | null => {
  const avant = portefeuillesDeCampagne(exercice, c)
  const retires = avant.filter((p) => !(ancienne === 'annuelle' ? avant : codes).includes(p))
  const bloquees = retires.reduce((s, p) => s + (retenues[p] ?? 0), 0)
  if (bloquees > 0) return { code: 'campagne_non_vide', campagne: idCampagne(exercice.id, ancienne), retenues: bloquees }
  return ancienne === 'annuelle' || (codes.length === c.portefeuilles.length && codes.every((p) => c.portefeuilles.includes(p))) ? 'inchange' : null
}

/**
 * LLD `exercice-budgetaire.md` § 2.1 : modifie la nature, la période et les portefeuilles d'une campagne en cours (le stylo de la liste des campagnes).
 * `retenues` : nombre d'initiatives retenues dans la campagne, par portefeuille (clé `''` : sans portefeuille). Changer de période change l'identifiant
 * de la campagne : refusé tant qu'une initiative y est retenue. Retirer un portefeuille qui porte une retenue est refusé. Sans changement : l'exercice tel quel.
 */
export const modifierReglagesCampagne = <E extends ExerciceCampagnes>(
  exercice: E, ancienne: PeriodeCampagne, nouvelle: PeriodeCampagne, portefeuilles: readonly string[], retenues: Readonly<Record<string, number>>,
): Result<E, ErreurMetier> => {
  const c = campagneDe(exercice, ancienne)
  if (c === undefined) return err(introuvable(exercice, ancienne))
  if (c.etat !== 'en_cours') return err({ code: 'etat_incompatible', id: idCampagne(exercice.id, ancienne), statut: c.etat })
  const codes = nouvelle === 'annuelle' ? [] : sansDoublon(portefeuilles)
  if (nouvelle === 'annuelle' && portefeuilles.length > 0) return err({ code: 'validation', chemin: 'portefeuilles', detail: 'portefeuilles_annuelle' })
  if (nouvelle !== 'annuelle' && codes.length === 0) return err({ code: 'validation', chemin: 'portefeuilles', detail: 'portefeuilles_requis' })
  const refus = nouvelle === ancienne
    ? refusSansChangerDePeriode(exercice, c, ancienne, codes, retenues)
    : refusChangementDePeriode(exercice, ancienne, nouvelle, retenues)
  if (refus !== null) return refus === 'inchange' ? ok(exercice) : err(refus)
  const sansElle = { ...exercice, campagnes: exercice.campagnes.filter((x) => x.periode !== ancienne) }
  const conflit = chevauchement(sansElle, nouvelle, codes)
  if (conflit !== null) return err({ code: 'chevauchement_campagne', campagne: idCampagne(exercice.id, conflit.campagne), portefeuille: conflit.portefeuille })
  return ok({ ...exercice, campagnes: ordonner([...sansElle.campagnes, { ...c, periode: nouvelle, portefeuilles: codes }]) })
}

/** V11-10 (Q3) : rouvre une campagne clôturée. Le motif (facultatif) va dans la note d'écriture. */
export const rouvrir = <E extends ExerciceCampagnes>(exercice: E, periode: PeriodeCampagne): Result<E, ErreurMetier> => {
  const c = campagneDe(exercice, periode)
  if (c === undefined) return err(introuvable(exercice, periode))
  if (c.etat !== 'cloturee') return err({ code: 'etat_incompatible', id: idCampagne(exercice.id, periode), statut: c.etat })
  return ok({ ...exercice, campagnes: exercice.campagnes.map((x) => (x.periode === periode ? { ...x, etat: 'en_cours' as const, cloture: null } : x)) })
}

// --- Retenue par campagne et projection (UX-E04-F12) ---

const FINALS: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

/** RG-RET-01 : projetée = dans la campagne (RG-BUD-19) et pas « non retenue ». C'est l'ancienne « retenue » (`estRetenue`, F08 RG-CAD-01). */
export const estProjetee = (m: Pick<MontantsInitiative, 'dansLaCampagne' | 'statutBudget'>): boolean => m.dansLaCampagne && m.statutBudget !== 'non_retenue'

/** RG-RET-02 : retenue dans cette campagne. */
export const estRetenueDans = (i: Pick<Initiative, 'campagneRetenue'>, campagne: CampagneId): boolean => i.campagneRetenue === campagne
/** Retenue dans une campagne de cet exercice (une retenue d'un autre exercice ne compte pas). */
export const estRetenueSurExercice = (i: Pick<Initiative, 'campagneRetenue'>, exercice: ExerciceId): boolean =>
  i.campagneRetenue !== null && lireCampagneId(i.campagneRetenue).exercice === exercice

/**
 * LA définition d'une initiative « non retenue » sur un exercice (Roadmap, arbitrage, bandeau, Flash la lisent) : ni retenue sur l'exercice ni projetée
 * (donc aussi sans budget : hors campagne) et non abandonnée.
 */
export const estNonRetenueSurExercice = (i: Pick<Initiative, 'campagneRetenue' | 'statut'>, m: Pick<MontantsInitiative, 'dansLaCampagne' | 'statutBudget'>, exercice: ExerciceId): boolean =>
  i.statut !== 'abandonnee' && !estRetenueSurExercice(i, exercice) && !estProjetee(m)

/** Build de l'exercice qui tombe dans les trimestres de la période (somme des trimestres de l'exercice). */
export const buildPeriode = (m: Pick<MontantsInitiative, 'trimestresExercice'>, periode: PeriodeCampagne): number =>
  rangsPeriode(periode).reduce((s, r) => s + (m.trimestresExercice[r - 1]?.build ?? 0), 0)

/**
 * V12-5 (F12 Q6) : la campagne où retenir. Une campagne de période est gardée telle quelle. Depuis l'annuelle : la campagne de période en cours du portefeuille
 * où tombe le build (par début croissant), à défaut la première en cours du portefeuille, sans campagne de période l'annuelle (F11 Q2).
 */
export const campagneDeRetenue = (
  exercice: Pick<Exercice, 'id' | 'campagnes'>, portefeuille: string | null, m: Pick<MontantsInitiative, 'trimestresExercice'>, demandee: PeriodeCampagne,
): CampagneId => {
  if (demandee !== 'annuelle') return idCampagne(exercice.id, demandee)
  const candidates = ordonner(exercice.campagnes)
    .filter((c) => c.periode !== 'annuelle' && c.etat === 'en_cours' && portefeuille !== null && c.portefeuilles.includes(portefeuille))
    .toSorted((a, b) => debutPeriode(a.periode) - debutPeriode(b.periode))
  const choisie = candidates.find((c) => buildPeriode(m, c.periode) > 0) ?? candidates[0]
  return idCampagne(exercice.id, choisie?.periode ?? 'annuelle')
}

/**
 * RG-RET-02, RG-RET-07, V12-3 : la campagne demandée existe et est en cours ; une campagne de période contient le portefeuille de l'initiative ;
 * l'initiative est dans la campagne au sens de RG-BUD-19 et n'est pas finale.
 */
export const controlerRetenue = (
  exercice: Pick<Exercice, 'id' | 'campagnes'>, periode: PeriodeCampagne,
  i: Pick<Initiative, 'id' | 'statut' | 'portefeuille'>, m: Pick<MontantsInitiative, 'dansLaCampagne'>,
): Result<null, ErreurMetier> => {
  const c = campagneDe(exercice, periode)
  const id = idCampagne(exercice.id, periode)
  if (c === undefined) return err({ code: 'objet_introuvable', id })
  if (c.etat !== 'en_cours') return err({ code: 'etat_incompatible', id, statut: c.etat })
  if (FINALS.has(i.statut)) return err({ code: 'etat_incompatible', id: i.id, statut: i.statut })
  if (!m.dansLaCampagne) return err({ code: 'etat_incompatible', id: i.id, statut: 'hors_campagne' })
  if (periode !== 'annuelle' && (i.portefeuille === null || !c.portefeuilles.includes(i.portefeuille))) return err({ code: 'campagne_incompatible', campagne: id, initiative: i.id })
  return ok(null)
}

/**
 * RG-RET-03 : retenir rattache à la campagne et projette (`non_retenue` → `entrant_roadmap`), dans la même écriture.
 * RG-RET-05 : déjà retenue dans une campagne du même exercice, l'initiative est rendue telle quelle (même référence : aucune écriture) ; changer de
 * campagne, c'est retirer puis retenir. Une retenue d'un exercice antérieur est remplacée (un seul champ).
 */
export const retenir = <I extends Pick<Initiative, 'campagneRetenue' | 'statutBudget'>>(i: I, campagne: CampagneId): I =>
  i.campagneRetenue !== null && estRetenueSurExercice(i, lireCampagneId(campagne).exercice)
    ? i
    : { ...i, campagneRetenue: campagne, statutBudget: i.statutBudget === 'non_retenue' || i.statutBudget === null ? 'entrant_roadmap' : i.statutBudget }

/** Une initiative vue par les périmètres de campagne (F12). */
export type LigneRetenue = {
  readonly initiative: IniId
  readonly titre: string
  readonly statut: string
  readonly portefeuille: string | null
  readonly campagneRetenue: CampagneId | null
  readonly montants: Pick<MontantsInitiative, 'chiffree' | 'dansLaCampagne' | 'statutBudget' | 'trimestresExercice' | 'debutEffectif' | 'buildExercice'>
}

export type PerimetrePeriode = {
  /** (a) Retenues dans une autre campagne, qui consomment sur la période : « engagées dans une campagne précédente », sans case. */
  readonly engageesAvant: readonly LigneRetenue[]
  /** (b) Retenues dans cette campagne. */
  readonly retenues: readonly LigneRetenue[]
  /** (c) Projetées non retenues dont le début tombe au plus tard au dernier trimestre de la campagne ; jamais cochées d'office. */
  readonly aArbitrerDabord: readonly LigneRetenue[]
  /** (d) Les autres non retenues. */
  readonly autres: readonly LigneRetenue[]
}

const vivante = (l: Pick<LigneRetenue, 'statut'>): boolean => !FINALS.has(l.statut)

/**
 * RG-RET-08 : périmètre d'une campagne de période, sur les initiatives de ses portefeuilles qui sont dans la campagne (RG-BUD-19). `trimestres` : ceux de la
 * période (`trimestresPeriode`). Branché par la grille de F17.
 */
export const perimetreCampagnePeriode = (
  exercice: Pick<Exercice, 'id' | 'campagnes'>, periode: PeriodeCampagne, trimestres: readonly Trimestre[], lignes: readonly LigneRetenue[],
): PerimetrePeriode => {
  const c = campagneDe(exercice, periode)
  const id = idCampagne(exercice.id, periode)
  const dernier = trimestres.at(-1)
  const siennes = lignes.filter((l) => vivante(l) && l.montants.dansLaCampagne && l.portefeuille !== null && (c?.portefeuilles.includes(l.portefeuille) ?? false))
  const engageesAvant: LigneRetenue[] = []
  const retenues: LigneRetenue[] = []
  const aArbitrerDabord: LigneRetenue[] = []
  const autres: LigneRetenue[] = []
  for (const l of siennes) {
    if (l.campagneRetenue === id) retenues.push(l)
    else if (l.campagneRetenue !== null && buildPeriode(l.montants, periode) > 0) engageesAvant.push(l)
    else if (l.campagneRetenue === null && estProjetee(l.montants) && l.montants.debutEffectif !== null && dernier !== undefined && indexDe(l.montants.debutEffectif) <= indexDe(dernier)) aArbitrerDabord.push(l)
    else autres.push(l)
  }
  return { engageesAvant, retenues, aArbitrerDabord, autres }
}

/** RG-RET-09 : périmètre de l'annuelle : retenues (dans une campagne de l'exercice) ou projetées ; ni l'un ni l'autre. */
export const perimetreAnnuelle = (exercice: Pick<Exercice, 'id'>, lignes: readonly LigneRetenue[]): { readonly retenuesOuProjetees: readonly LigneRetenue[]; readonly autres: readonly LigneRetenue[] } => {
  const dans = lignes.filter((l) => vivante(l) && l.montants.dansLaCampagne)
  const compte = (l: LigneRetenue): boolean => estRetenueSurExercice(l, exercice.id) || estProjetee(l.montants)
  return { retenuesOuProjetees: dans.filter(compte), autres: dans.filter((l) => !compte(l)) }
}

/**
 * V12-9 (F12 Q4, RG-RET-10) : initiatives vivantes sans coût chiffré (aucune sous-enveloppe), sur les portefeuilles donnés (`null` : l'annuelle, toutes).
 * Une initiative chiffrée sans statut budget compte comme chiffrée.
 */
export const sansBudget = (lignes: readonly LigneRetenue[], portefeuilles: readonly string[] | null): { readonly id: IniId; readonly titre: string }[] =>
  lignes
    .filter((l) => vivante(l) && !l.montants.chiffree && (portefeuilles === null || (l.portefeuille !== null && portefeuilles.includes(l.portefeuille))))
    .map((l) => ({ id: l.initiative, titre: l.titre }))

/**
 * C1 (test d'usabilité du 15 déc.) : initiatives vivantes chiffrées mais hors campagne, faute de statut budget (pas encore instruites : RG-BUD-19). Elles ne sont ni
 * « sans budget » ni dans une grille : on les liste avec la raison au lieu de les laisser disparaître.
 */
export type HorsCampagne = { readonly id: IniId; readonly titre: string; readonly raison: 'pas_encore_instruite' }
export const chiffreesHorsCampagne = (lignes: readonly LigneRetenue[], portefeuilles: readonly string[] | null): HorsCampagne[] =>
  lignes
    .filter((l) => vivante(l) && l.montants.chiffree && !l.montants.dansLaCampagne && (portefeuilles === null || (l.portefeuille !== null && portefeuilles.includes(l.portefeuille))))
    .map((l) => ({ id: l.initiative, titre: l.titre, raison: 'pas_encore_instruite' as const }))

/** V12-7 (F12 Q2) : engagées à proposer à l'ouverture de l'annuelle : vivantes, dans la campagne, du build sur l'exercice, retenues dans aucune campagne de l'exercice. */
export const candidatesReprise = (exercice: Pick<Exercice, 'id'>, lignes: readonly LigneRetenue[]): LigneRetenue[] =>
  lignes.filter((l) => vivante(l) && l.montants.dansLaCampagne && l.montants.statutBudget === 'engagee' && l.montants.buildExercice > 0 && !estRetenueSurExercice(l, exercice.id))
