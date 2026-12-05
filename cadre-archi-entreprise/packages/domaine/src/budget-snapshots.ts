import { z } from 'zod'
import { ClicheId, ExerciceId, IniId, ObjetId, type DecisionId } from './id.ts'
import { EtalementExercice, MontantEuros, MontantSigne, RunInitiative, SousEnveloppe, StatutBudget } from './budget.ts'
import { dansLaCampagne, type MontantsInitiative } from './budget-montants.ts'
import { CodeParametre } from './codes.ts'
import { Personne } from './objets/commun.ts'
import type { Exercice, ParametresPortefeuilleExercice } from './objets/exercice.ts'
import type { Initiative } from './objets/initiative.ts'
import { comparerIds } from './ordre-ids.ts'
import { Priorite, Rang } from './priorisation.ts'
import type { DateIso } from './temps.ts'

// Snapshots de la campagne budgétaire (UX-E04-F04). Un snapshot est un `Cliche` (cliches.ts) dont la section `budget` est renseignée.
// Schémas ici ; les règles RG-SNP-01 à 12 suivent. Aucun import de valeur depuis `objets/` autre que `commun` : pas de cycle avec `objets/decision.ts`.

export const NatureCliche = z.enum(['manuel', 'ouverture_exercice', 'cloture_exercice', 'avant_restauration'])
export type NatureCliche = z.infer<typeof NatureCliche>

/** Au-delà de ce nombre de jours, une photo à restaurer est signalée « ancienne » (V4-9). */
export const AGE_ALERTE_JOURS = 7

export const InitiativeSnapshot = z.strictObject({
  id: IniId,
  titre: z.string().trim().min(1).max(300),
  portefeuille: CodeParametre.nullable(),
  priorite: Priorite,
  rang: Rang.nullable(),
  statutBudget: StatutBudget.nullable(),
  sousEnveloppes: z.array(SousEnveloppe).max(20),
  coutTotalAlloue: MontantEuros.nullable(),
  run: RunInitiative.nullable(),
  etalement: EtalementExercice.nullable(),
  /** Montants calculés à l'instant de la photo (F02, arrondis à l'euro) : pour comparer sans recalcul, jamais restaurés. */
  calcule: z.strictObject({ coutTotalDemande: MontantEuros, coutTotalAlloue: MontantEuros, buildExercice: MontantEuros, runExercice: MontantSigne }),
})
export type InitiativeSnapshot = z.infer<typeof InitiativeSnapshot>

export const BudgetCliche = z.strictObject({
  exercice: ExerciceId,
  enveloppe: MontantEuros.nullable(),
  fraisStructure: MontantEuros.nullable(),
  runExistant: MontantEuros.nullable(),
  portefeuilles: z.array(z.strictObject({ portefeuille: CodeParametre, enveloppe: MontantEuros.nullable() })).max(100),
  initiatives: z.array(InitiativeSnapshot).max(5000),
  /** Σ du build de l'exercice des initiatives de la photo, hors `non_retenue` (ligne « Total build 2027 de la campagne »). */
  buildExercice: MontantEuros,
})
export type BudgetCliche = z.infer<typeof BudgetCliche>

export const ChampEcartInitiative = z.enum(['priorite', 'statutBudget', 'coutTotalDemande', 'coutTotalAlloue', 'buildExercice', 'runAnnuel'])
export type ChampEcartInitiative = z.infer<typeof ChampEcartInitiative>

const ValeurEcart = z.union([z.number(), z.string(), z.null()])
export const EcartBudget = z.discriminatedUnion('portee', [
  z.strictObject({ portee: z.literal('exercice'), champ: z.enum(['enveloppe', 'fraisStructure', 'runExistant']), avant: MontantEuros.nullable(), apres: MontantEuros.nullable() }),
  z.strictObject({ portee: z.literal('portefeuille'), portefeuille: CodeParametre, champ: z.literal('enveloppe'), avant: MontantEuros.nullable(), apres: MontantEuros.nullable() }),
  z.strictObject({ portee: z.literal('initiative'), initiative: IniId, titre: z.string().max(300), champ: ChampEcartInitiative, avant: ValeurEcart, apres: ValeurEcart }),
])
export type EcartBudget = z.infer<typeof EcartBudget>

const InitiativeCitee = z.strictObject({ id: IniId, titre: z.string().max(300) })
export const ComparaisonBudget = z.strictObject({
  ecarts: z.array(EcartBudget).max(30_000),
  /** Dans l'état « après », absentes de l'état « avant » : « créée après la photo », laissées en l'état par une restauration. */
  apresLaPhoto: z.array(InitiativeCitee).max(5000),
  /** Dans la photo, plus dans la campagne aujourd'hui (statut budget effacé, chiffrage vidé, supprimée). */
  sortiesDeLaCampagne: z.array(InitiativeCitee).max(5000),
  synthese: z.strictObject({
    enveloppesModifiees: z.number().int().min(0),
    initiativesModifiees: z.number().int().min(0),
    buildExerciceAvant: MontantEuros,
    buildExerciceApres: MontantEuros,
  }),
})
export type ComparaisonBudget = z.infer<typeof ComparaisonBudget>

/** Porté par la décision d'arbitrage budgétaire : le différentiel est copié, la décision se lit sans le cliché. */
export const ArbitrageBudgetaire = z.strictObject({
  exercice: ExerciceId,
  snapshot: ClicheId,
  /** Snapshot de référence (RG-SNP-08) ; nul : premier arbitrage de l'exercice, différentiel vide. */
  depuis: ClicheId.nullable(),
  comparaison: ComparaisonBudget,
})
export type ArbitrageBudgetaire = z.infer<typeof ArbitrageBudgetaire>

export const AlerteRestauration = z.discriminatedUnion('code', [
  z.strictObject({ code: z.literal('photo_ancienne'), jours: z.number().int().min(0) }),
  z.strictObject({ code: z.literal('modifie_par_d_autres'), nombre: z.number().int().min(1), auteurs: z.array(Personne).max(20), objets: z.array(ObjetId).max(20) }),
])
export type AlerteRestauration = z.infer<typeof AlerteRestauration>

// --- Règles (RG-SNP-01 à 12) : fonctions pures, déterministes ---
// Les types ci-dessous décrivent structurellement ce que les règles lisent d'un cliché, d'une décision et d'une ligne d'historique :
// ce module n'importe ni `cliches.ts`, ni `objets/decision.ts`, ni `historique.ts` (pas de cycle ; ils importent ce module).

/** Ce que les règles lisent d'un `Cliche`. */
export type ClicheLu = {
  readonly id: ClicheId
  readonly date: DateIso
  readonly horodatage: string | null
  readonly motif: string
  readonly nature: NatureCliche
  readonly officiel: boolean
  readonly budget: BudgetCliche | null
}
/** Ce que les règles lisent d'une `LigneHistorique`. */
export type LigneLue = { readonly instant: string; readonly auteur: string; readonly objet: string; readonly typeObjet: 'initiative' | 'exercice'; readonly champ: string }
/** Ce que les règles lisent d'une `Decision`. */
export type DecisionLue = { readonly id: DecisionId; readonly titre: string; readonly typeDecision: string; readonly statut: string; readonly arbitrageBudgetaire: ArbitrageBudgetaire | null }

const r = Math.round

/** Initiative et montants calculés (F02) tels que la photo les lit. */
export type LigneAPhotographier = {
  readonly initiative: Pick<Initiative, 'id' | 'titre' | 'portefeuille' | 'priorite' | 'rang' | 'statutBudget' | 'sousEnveloppes' | 'coutTotalAlloue' | 'run' | 'etalement'>
  readonly montants: Pick<MontantsInitiative, 'dansLaCampagne' | 'coutTotalDemande' | 'coutTotalAlloue' | 'buildExercice' | 'runExercice'>
}

/**
 * RG-SNP-01 : photo de la campagne. Garde les initiatives `dansLaCampagne` (RG-BUD-19), copie les champs de V4-6 et les montants
 * calculés arrondis à l'euro ; `buildExercice` = Σ hors `non_retenue` ; initiatives triées par ID, portefeuilles par code. Sert à la
 * prise **et** à l'état courant.
 */
export const photographierBudget = (
  exercice: Pick<Exercice, 'id' | 'enveloppe' | 'fraisStructure' | 'runExistant' | 'portefeuilles'>,
  lignes: readonly LigneAPhotographier[],
): BudgetCliche => {
  const initiatives: InitiativeSnapshot[] = lignes
    .filter((l) => l.montants.dansLaCampagne)
    .map(({ initiative: i, montants: m }) => ({
      id: i.id,
      titre: i.titre,
      portefeuille: i.portefeuille,
      priorite: i.priorite,
      rang: i.rang,
      statutBudget: i.statutBudget,
      sousEnveloppes: i.sousEnveloppes.map((s) => ({ ...s })),
      coutTotalAlloue: i.coutTotalAlloue,
      run: i.run === null ? null : { ...i.run },
      etalement: i.etalement === null ? null : { ...i.etalement },
      calcule: { coutTotalDemande: r(m.coutTotalDemande), coutTotalAlloue: r(m.coutTotalAlloue), buildExercice: r(m.buildExercice), runExercice: r(m.runExercice) },
    }))
    .toSorted((a, b) => comparerIds(a.id, b.id))
  return {
    exercice: exercice.id,
    enveloppe: exercice.enveloppe,
    fraisStructure: exercice.fraisStructure,
    runExistant: exercice.runExistant,
    portefeuilles: exercice.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, enveloppe: p.enveloppe })).toSorted((a, b) => (a.portefeuille < b.portefeuille ? -1 : a.portefeuille > b.portefeuille ? 1 : 0)),
    initiatives,
    buildExercice: initiatives.filter((i) => i.statutBudget !== 'non_retenue').reduce((s, i) => s + i.calcule.buildExercice, 0),
  }
}

const CHAMPS_ECART_INITIATIVE = ['priorite', 'statutBudget', 'coutTotalDemande', 'coutTotalAlloue', 'buildExercice', 'runAnnuel'] as const

const valeurEcart = (i: InitiativeSnapshot, champ: (typeof CHAMPS_ECART_INITIATIVE)[number]): string | number | null => {
  switch (champ) {
    case 'priorite': return i.priorite
    case 'statutBudget': return i.statutBudget
    case 'coutTotalDemande': return i.calcule.coutTotalDemande
    case 'coutTotalAlloue': return i.calcule.coutTotalAlloue
    case 'buildExercice': return i.calcule.buildExercice
    case 'runAnnuel': return i.run?.annuel ?? null
  }
}

/**
 * RG-SNP-02 : écarts de l'état `avant` à l'état `apres` : exercice (3 champs), portefeuilles (union des codes, `null` si absent d'un
 * côté), initiatives présentes des deux côtés (6 champs sur `calcule` et `run.annuel`) ; `apresLaPhoto`, `sortiesDeLaCampagne` ;
 * synthèse. Ordre : exercice, portefeuilles par code, initiatives par ID puis ordre des champs. Démarrage et durée n'y figurent pas.
 */
export const comparerBudget = (avant: BudgetCliche, apres: BudgetCliche): ComparaisonBudget => {
  const ecarts: EcartBudget[] = []
  for (const champ of ['enveloppe', 'fraisStructure', 'runExistant'] as const) {
    if (avant[champ] !== apres[champ]) ecarts.push({ portee: 'exercice', champ, avant: avant[champ], apres: apres[champ] })
  }
  const pa = new Map(avant.portefeuilles.map((p) => [p.portefeuille, p.enveloppe] as const))
  const pb = new Map(apres.portefeuilles.map((p) => [p.portefeuille, p.enveloppe] as const))
  for (const code of [...new Set([...pa.keys(), ...pb.keys()])].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
    const a = pa.get(code) ?? null
    const b = pb.get(code) ?? null
    if (a !== b) ecarts.push({ portee: 'portefeuille', portefeuille: code, champ: 'enveloppe', avant: a, apres: b })
  }
  const ia = new Map(avant.initiatives.map((i) => [i.id, i] as const))
  const ib = new Map(apres.initiatives.map((i) => [i.id, i] as const))
  const communes = [...ia.keys()].filter((id) => ib.has(id)).toSorted(comparerIds)
  for (const id of communes) {
    const a = ia.get(id)
    const b = ib.get(id)
    if (a === undefined || b === undefined) continue
    for (const champ of CHAMPS_ECART_INITIATIVE) {
      const va = valeurEcart(a, champ)
      const vb = valeurEcart(b, champ)
      if (va !== vb) ecarts.push({ portee: 'initiative', initiative: id, titre: b.titre, champ, avant: va, apres: vb })
    }
  }
  const citees = (source: BudgetCliche, autre: ReadonlyMap<string, InitiativeSnapshot>) =>
    source.initiatives.filter((i) => !autre.has(i.id)).map((i) => ({ id: i.id, titre: i.titre })).toSorted((a, b) => comparerIds(a.id, b.id))
  return {
    ecarts,
    apresLaPhoto: citees(apres, ia),
    sortiesDeLaCampagne: citees(avant, ib),
    synthese: {
      enveloppesModifiees: ecarts.filter((e) => e.portee !== 'initiative').length,
      initiativesModifiees: new Set(ecarts.flatMap((e) => (e.portee === 'initiative' ? [e.initiative] : []))).size,
      buildExerciceAvant: avant.buildExercice,
      buildExerciceApres: apres.buildExercice,
    },
  }
}

/** RG-SNP-03 : restaurable = `budget` non nul **et** non officiel (V4-1, V4-3). */
export const estRestaurable = (cliche: Pick<ClicheLu, 'budget' | 'officiel'>): boolean => cliche.budget !== null && !cliche.officiel

// --- RG-SNP-04 : plan de restauration ---

/** Initiative courante telle que le plan la lit. */
export type InitiativeCourante = Pick<Initiative, 'id' | 'titre' | 'statut' | 'priorite' | 'rang' | 'statutBudget' | 'sousEnveloppes' | 'coutTotalAlloue' | 'run' | 'etalement'>

export type ChampsRestaures = {
  readonly priorite?: InitiativeSnapshot['priorite']
  readonly statutBudget?: InitiativeSnapshot['statutBudget']
  readonly sousEnveloppes?: InitiativeSnapshot['sousEnveloppes']
  readonly coutTotalAlloue?: InitiativeSnapshot['coutTotalAlloue']
  readonly run?: InitiativeSnapshot['run']
  readonly etalement?: InitiativeSnapshot['etalement']
}

export type PlanRestauration = {
  /** Exercice restauré (enveloppes seulement), `null` s'il ne change pas. */
  readonly exercice: {
    readonly enveloppe: number | null
    readonly fraisStructure: number | null
    readonly runExistant: number | null
    readonly portefeuilles: readonly ParametresPortefeuilleExercice[]
  } | null
  /** Initiatives à écrire, avec les seuls champs qui changent ; triées par ID. */
  readonly initiatives: readonly { readonly id: IniId; readonly champs: ChampsRestaures }[]
  readonly ignorees: readonly { readonly id: IniId; readonly raison: 'introuvable' | 'etat_final' }[]
  /** P1 classées dont la priorité est conservée (RG-PRI, A4-4). */
  readonly prioritesConservees: readonly IniId[]
  /** Initiatives de la campagne absentes de la photo : laissées en l'état. */
  readonly apresLaPhoto: readonly { readonly id: IniId; readonly titre: string }[]
}

const FINALS: readonly string[] = ['cloturee', 'abandonnee']
const meme = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * RG-SNP-04 : ce que remet une restauration (V4-7). Exercice : `enveloppe`, `fraisStructure`, `runExistant` et `enveloppe` des
 * portefeuilles présents dans la photo (un portefeuille ajouté depuis est laissé en l'état) ; initiatives de la photo : `priorite`
 * (sauf P1 classée), `statutBudget`, `sousEnveloppes`, `coutTotalAlloue`, `run`, `etalement`. Jamais `rang`, `demarrage`,
 * `dureeTrimestres`, lots ni `transversesPct`. Une initiative introuvable ou finale est ignorée ; une initiative inchangée n'est pas rendue.
 */
export const planRestauration = (
  budget: BudgetCliche,
  exercice: Pick<Exercice, 'enveloppe' | 'fraisStructure' | 'runExistant' | 'portefeuilles'>,
  initiatives: readonly InitiativeCourante[],
): PlanRestauration => {
  const parId = new Map(initiatives.map((i) => [i.id, i] as const))
  const portefeuilles: ParametresPortefeuilleExercice[] = exercice.portefeuilles.map((p) => {
    const photo = budget.portefeuilles.find((x) => x.portefeuille === p.portefeuille)
    return photo === undefined ? p : { ...p, enveloppe: photo.enveloppe }
  })
  for (const photo of budget.portefeuilles) {
    if (!portefeuilles.some((p) => p.portefeuille === photo.portefeuille)) portefeuilles.push({ portefeuille: photo.portefeuille, enveloppe: photo.enveloppe, tj: null, capaciteEtp: null })
  }
  const exerciceChange =
    budget.enveloppe !== exercice.enveloppe || budget.fraisStructure !== exercice.fraisStructure || budget.runExistant !== exercice.runExistant || !meme(portefeuilles, exercice.portefeuilles)

  const aEcrire: { id: IniId; champs: ChampsRestaures }[] = []
  const ignorees: { id: IniId; raison: 'introuvable' | 'etat_final' }[] = []
  const conservees: IniId[] = []
  for (const photo of budget.initiatives.toSorted((a, b) => comparerIds(a.id, b.id))) {
    const courante = parId.get(photo.id)
    if (courante === undefined) {
      ignorees.push({ id: photo.id, raison: 'introuvable' })
      continue
    }
    if (FINALS.includes(courante.statut)) {
      ignorees.push({ id: photo.id, raison: 'etat_final' })
      continue
    }
    const champs: { -readonly [K in keyof ChampsRestaures]: ChampsRestaures[K] } = {}
    if (courante.priorite === 'p1' && courante.rang !== null && photo.priorite !== 'p1') conservees.push(photo.id)
    else if (courante.priorite !== photo.priorite) champs.priorite = photo.priorite
    if (courante.statutBudget !== photo.statutBudget) champs.statutBudget = photo.statutBudget
    if (!meme(courante.sousEnveloppes, photo.sousEnveloppes)) champs.sousEnveloppes = photo.sousEnveloppes
    if (courante.coutTotalAlloue !== photo.coutTotalAlloue) champs.coutTotalAlloue = photo.coutTotalAlloue
    if (!meme(courante.run, photo.run)) champs.run = photo.run
    if (!meme(courante.etalement, photo.etalement)) champs.etalement = photo.etalement
    if (Object.keys(champs).length > 0) aEcrire.push({ id: photo.id, champs })
  }
  const dansPhoto = new Set(budget.initiatives.map((i) => i.id))
  return {
    exercice: exerciceChange
      ? { enveloppe: budget.enveloppe, fraisStructure: budget.fraisStructure, runExistant: budget.runExistant, portefeuilles }
      : null,
    initiatives: aEcrire,
    ignorees,
    prioritesConservees: conservees,
    apresLaPhoto: initiatives
      .filter((i) => dansLaCampagne(i) && !dansPhoto.has(i.id))
      .map((i) => ({ id: i.id, titre: i.titre }))
      .toSorted((a, b) => comparerIds(a.id, b.id)),
  }
}

// --- RG-SNP-05 et RG-SNP-12 : alertes avant restauration ---

const JOUR_MS = 86_400_000
const dateMs = (d: string): number => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))

/** RG-SNP-12 : jours entiers entre la `date` du cliché et aujourd'hui (≥ 0). */
export const ageJours = (cliche: Pick<ClicheLu, 'date'>, aujourdhui: DateIso): number => Math.max(0, Math.round((dateMs(aujourdhui) - dateMs(cliche.date)) / JOUR_MS))

const CHAMPS_COUVERTS = {
  initiative: ['priorite', 'statutBudget', 'sousEnveloppes', 'coutTotalAlloue', 'run', 'etalement'],
  exercice: ['enveloppe', 'fraisStructure', 'runExistant'],
} as const

/** Instant à partir duquel une ligne d'historique est « postérieure » à la photo. */
export const instantPhoto = (c: Pick<ClicheLu, 'date' | 'horodatage'>): string => c.horodatage ?? `${c.date}T23:59:59.999Z`

/**
 * RG-SNP-05 : alertes d'une restauration, jamais bloquantes. `photo_ancienne` si l'âge dépasse `AGE_ALERTE_JOURS` ;
 * `modifie_par_d_autres` si des lignes d'historique postérieures à la photo, sur un champ qu'elle couvre (enveloppes de l'exercice et
 * des portefeuilles, priorité, statut budget, sous-enveloppes, coût alloué, run, étalement), ont un autre auteur que `utilisateur`.
 */
export const alertesRestauration = (
  cliche: Pick<ClicheLu, 'date' | 'horodatage'>,
  aujourdhui: DateIso,
  lignesDepuis: readonly LigneLue[],
  utilisateur: string,
): AlerteRestauration[] => {
  const alertes: AlerteRestauration[] = []
  const jours = ageJours(cliche, aujourdhui)
  if (jours > AGE_ALERTE_JOURS) alertes.push({ code: 'photo_ancienne', jours })
  const seuil = instantPhoto(cliche)
  const autres = lignesDepuis.filter(
    (l) => l.instant > seuil && l.auteur !== utilisateur && (CHAMPS_COUVERTS[l.typeObjet] as readonly string[]).includes(l.champ),
  )
  if (autres.length > 0) {
    const tri = (xs: Iterable<string>): string[] => [...new Set(xs)].toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    alertes.push({
      code: 'modifie_par_d_autres',
      nombre: autres.length,
      auteurs: tri(autres.map((l) => l.auteur)).slice(0, 20),
      objets: tri(autres.map((l) => l.objet)).slice(0, 20).flatMap((o) => { const id = ObjetId.safeParse(o); return id.success ? [id.data] : [] }),
    })
  }
  return alertes
}

/** RG-SNP-06 : attributs du snapshot automatique pris avant une restauration (V4-8) ; le motif est celui du snapshot restauré. */
export const snapshotAvantRestauration = (restaure: Pick<ClicheLu, 'id' | 'motif'>): { readonly nature: 'avant_restauration'; readonly officiel: false; readonly restaure: ClicheId; readonly motif: string } => ({
  nature: 'avant_restauration',
  officiel: false,
  restaure: restaure.id,
  motif: restaure.motif,
})

/** Cliché portant un contenu budget (un snapshot de campagne). */
export type ClicheBudget<C extends ClicheLu = ClicheLu> = C & { readonly budget: BudgetCliche }
export const estSnapshot = <C extends ClicheLu>(c: C): c is ClicheBudget<C> => c.budget !== null

/** Snapshots déjà actés : snapshot → décision qui l'acte. */
export type SnapshotsActes = ReadonlyMap<ClicheId, { readonly decision: DecisionId; readonly titre: string }>

/** RG-SNP-07 : actable = `budget` non nul, nature `manuel`, pas encore acté (A4-2). */
export const estActable = (cliche: Pick<ClicheLu, 'id' | 'budget' | 'nature'>, actes: SnapshotsActes): boolean =>
  cliche.budget !== null && cliche.nature === 'manuel' && !actes.has(cliche.id)

/** Clé d'ordre chronologique : l'horodatage, à défaut la date. */
const cleChrono = (c: Pick<ClicheLu, 'horodatage' | 'date'>): string => c.horodatage ?? c.date
const comparerChrono = (x: Pick<ClicheLu, 'horodatage' | 'date' | 'id'>, y: Pick<ClicheLu, 'horodatage' | 'date' | 'id'>): number => {
  const a = cleChrono(x)
  const b = cleChrono(y)
  if (a !== b) return a < b ? -1 : 1
  return x.id < y.id ? -1 : x.id > y.id ? 1 : 0
}

/**
 * RG-SNP-08 : parmi les snapshots du **même exercice** pris **avant** la cible (horodatage, puis date, puis ID), le plus récent qui est
 * acté ou officiel ; à défaut le plus ancien de l'exercice s'il diffère de la cible ; sinon `null`.
 */
export const referenceActe = <C extends ClicheLu>(snapshots: readonly ClicheBudget<C>[], cible: ClicheBudget<C>, actes: SnapshotsActes): ClicheBudget<C> | null => {
  const exercice = snapshots.filter((s) => s.budget.exercice === cible.budget.exercice).toSorted(comparerChrono)
  const avant = exercice.filter((s) => s.id !== cible.id && comparerChrono(s, cible) < 0)
  const reference = avant.findLast((s) => s.officiel || actes.has(s.id))
  if (reference !== undefined) return reference
  const plusAncien = exercice[0]
  return plusAncien !== undefined && plusAncien.id !== cible.id ? plusAncien : null
}

/** RG-SNP-09 : ce que porte la décision d'arbitrage : le différentiel depuis la référence (vide sans référence). */
export const arbitrageBudgetaire = (cible: ClicheBudget, reference: ClicheBudget | null): ArbitrageBudgetaire => ({
  exercice: cible.budget.exercice,
  snapshot: cible.id,
  depuis: reference?.id ?? null,
  comparaison:
    reference === null
      ? { ecarts: [], apresLaPhoto: [], sortiesDeLaCampagne: [], synthese: { enveloppesModifiees: 0, initiativesModifiees: 0, buildExerciceAvant: cible.budget.buildExercice, buildExerciceApres: cible.budget.buildExercice } }
      : comparerBudget(reference.budget, cible.budget),
})

/** RG-SNP-10 : snapshots actés, déduits des décisions `arbitrage_budgetaire` non rejetées (V4-2). */
export const snapshotsActes = (decisions: readonly DecisionLue[]): SnapshotsActes => {
  const actes = new Map<ClicheId, { decision: DecisionId; titre: string }>()
  for (const d of decisions.toSorted((a, b) => comparerIds(a.id, b.id))) {
    if (d.typeDecision !== 'arbitrage_budgetaire' || d.statut === 'rejetee' || d.arbitrageBudgetaire === null) continue
    if (!actes.has(d.arbitrageBudgetaire.snapshot)) actes.set(d.arbitrageBudgetaire.snapshot, { decision: d.id, titre: d.titre })
  }
  return actes
}

/** RG-SNP-11 : du plus récent au plus ancien (horodatage, à défaut date), puis ID décroissant. */
export const ordreSnapshots = <T extends Pick<ClicheLu, 'horodatage' | 'date' | 'id'>>(cliches: readonly T[]): T[] => cliches.toSorted((x, y) => comparerChrono(y, x))

/** RG-SNP-11 : dernier snapshot de l'exercice (premier de l'ordre), `null` s'il n'y en a pas. */
export const dernierSnapshot = <C extends ClicheLu>(cliches: readonly C[], exercice: ExerciceId): ClicheBudget<C> | null =>
  ordreSnapshots(cliches.filter((c): c is ClicheBudget<C> => estSnapshot(c))).find((c) => c.budget.exercice === exercice) ?? null
