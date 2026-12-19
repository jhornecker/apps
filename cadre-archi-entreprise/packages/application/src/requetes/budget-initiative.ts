import {
  agregatsCapexOpex, tjmInterne, type OrigineTjm, tableauSousEnveloppes, type TableauSousEnveloppes, bornesDuPhasage, buildParTrimestre, chargeDeLExercice, grouperTransverses, trimestresDuPhasage, chargeInterne, compositionAllouee, chargeTransverse, comparerIds, contexteMontants, coutTotalAlloue, err, ExerciceId, montantsInitiative, ok, trimestresDeLExercice, pourcentageTransverse, ratiosComposition,
  type AgregatsCapexOpex, type BornesTrimestres, type GroupeTransverse, type TrimestrePhasage, type CodeParametre, type IniId, type CompositionMontants, type Exercice, type ExerciceCalcul, type Initiative, type MontantsInitiative, type Result, type TrimestreMontants,
  transversesEnPlusPct, supplementTransverses, facteurAlloue,
} from '@cadre/domaine'
import { libelleValeur } from '../chat/modele/libelles-modele.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { capaciteActive, exigerBudget } from '../extensions.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { exerciceCalcul } from './tjm-exercice.ts'
import { lireAtterrissage, type LectureAtterrissage, type RallongeLue } from './atterrissage.ts'

// Montants d'une initiative sur un exercice (UX-E04-F02) : lectures calculées par le domaine (`montantsInitiative`), jamais stockées.
// Les montants en euros sont arrondis à l'euro **en sortie** seulement ; les j/h et les ETP gardent leurs décimales. Les ETP sont retirés
// quand l'extension Capacité est inactive (F01 V1-8).

export type TrimestreSortie = Omit<TrimestreMontants, 'chargeInterneEtp' | 'transverses'> & {
  readonly chargeInterneEtp?: number
  readonly transverses: readonly { readonly code: string; readonly jh: number; readonly etp?: number }[]
}
export type MontantsInitiativeSortie = Omit<MontantsInitiative, 'trimestresExercice'> & { readonly trimestresExercice: readonly TrimestreSortie[] }

const r = Math.round
const composition = (c: CompositionMontants): CompositionMontants => ({
  interne: r(c.interne), externe: r(c.externe), accompagnement: r(c.accompagnement), capex: r(c.capex), opex: r(c.opex), chargeInterneEuros: r(c.chargeInterneEuros),
})

/** Arrondit les euros et retire les ETP si besoin. */
export const sortieMontants = (m: MontantsInitiative, avecEtp: boolean): MontantsInitiativeSortie => ({
  ...m,
  coutSaisi: r(m.coutSaisi),
  accompagnement: { ...m.accompagnement, demande: r(m.accompagnement.demande), alloue: r(m.accompagnement.alloue) },
  coutTotalDemande: r(m.coutTotalDemande),
  coutTotalAlloue: r(m.coutTotalAlloue),
  reduction: r(m.reduction),
  partAnterieure: r(m.partAnterieure),
  buildExercice: r(m.buildExercice),
  buildNominalExercice: r(m.buildNominalExercice),
  plafondBuildExercice: r(m.plafondBuildExercice),
  report: r(m.report),
  runExercice: r(m.runExercice),
  totalExercice: r(m.totalExercice),
  compositionExercice: composition(m.compositionExercice),
  phasage: m.phasage.map((l) => ({ ...l, build: r(l.build) })),
  trimestresExercice: m.trimestresExercice.map(({ chargeInterneEtp, transverses, ...t }) => ({
    ...t,
    build: r(t.build), run: r(t.run), total: r(t.total), chargeInterneEuros: r(t.chargeInterneEuros),
    ...(avecEtp ? { chargeInterneEtp } : {}),
    transverses: transverses.map(({ etp, ...x }) => (avecEtp ? { ...x, etp } : x)),
  })),
})

export const sortieAgregats = (a: AgregatsCapexOpex): AgregatsCapexOpex => ({
  ...a, capex: r(a.capex), opex: r(a.opex), interne: r(a.interne), externe: r(a.externe), accompagnement: r(a.accompagnement), run: r(a.run),
})

/** Une initiative et ses montants bruts (non arrondis) sur l'exercice. */
export type LigneCalculee = { readonly initiative: Initiative; readonly montants: MontantsInitiative; readonly portefeuille: string | null }

/** Lit un exercice dans l'index (visible seulement si l'extension est active : le garde est appelé avant). */
export const lireExerciceIndex = async (deps: DepsRequete, id: string): Promise<Result<Exercice, ErreurCommande>> => {
  const valide = ExerciceId.safeParse(id)
  if (!valide.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
  const objet = await deps.index.lire(valide.data)
  return objet?.type === 'exercice' ? ok(objet) : err({ code: 'objet_introuvable', id })
}

/** Montants de **toutes** les initiatives visibles sur l'exercice (le périmètre de la campagne se filtre ensuite). */
export const calculerLignes = async (deps: DepsRequete, exercice: Exercice): Promise<readonly LigneCalculee[]> => {
  const lignes: LigneCalculee[] = []
  const calcul = await exerciceCalcul(deps, exercice)
  for (const initiative of await tousVisibles(deps, 'initiative')) {
    lignes.push({ initiative, portefeuille: initiative.portefeuille, montants: montantsInitiative(initiative, contexteMontants(calcul, initiative.portefeuille, initiative.equipe)) })
  }
  return lignes
}

/** Chiffres de l'onglet Budget que `MontantsInitiative` ne porte pas : charge interne et charge transverse sur le **coût total** (pas seulement l'exercice). */
export type ComplementsInitiative = {
  /** TJ du portefeuille de l'initiative et TJ global des fonctions transverses. */
  readonly tj: number
  /** UX-E34 : d'où vient le TJ interne de l'initiative (équipe, portefeuille ou global). */
  readonly tjOrigine: OrigineTjm
  readonly tjTransverse: number
  readonly joursProductifsTrimestre: number
  readonly accompagnementPct: number
  /** Composition du coût total alloué (interne, externe, accompagnement, capex, opex), en euros. */
  readonly composition: { readonly interne: number; readonly externe: number; readonly accompagnement: number; readonly capex: number; readonly opex: number }
  /** Part de l'exercice de chaque sous-enveloppe saisie (même ordre que `sousEnveloppes`) et de l'accompagnement, en euros. */
  readonly partsExercice: { readonly sousEnveloppes: readonly number[]; readonly accompagnement: number }
  /** Charge interne du coût total alloué : sous-enveloppes internes + accompagnement, en euros puis en j/h au TJ du portefeuille. */
  readonly chargeInterne: { readonly euros: number; readonly jh: number }
  /** Une ligne par fonction transverse active : % (surchargé ou celui de l'exercice) × coût total accompagnement compris, en euros et j/h au TJ global. */
  readonly transverses: readonly { readonly code: string; readonly pourcentage: number; readonly surcharge: boolean; readonly euros: number; readonly jh: number }[]
  /** Les mêmes lignes telles qu'affichées : architecture, sécurité et les fonctions surchargées seules, les autres regroupées. */
  readonly transversesAffichees: readonly GroupeTransverse[]
  /** Total des lignes transverses (%, euros, j/h). */
  readonly totalTransverses: { readonly pourcentage: number; readonly euros: number; readonly jh: number }
  /** Phasage affiché : l'exercice puis les quatre trimestres suivants, build et run de chacun, bornes, build par trimestre. */
  readonly phasage: {
    readonly trimestres: readonly TrimestrePhasage[]
    readonly parTrimestre: number
    readonly bornes: { readonly exercice: BornesTrimestres | null; readonly report: BornesTrimestres | null }
  }
  /** Charge interne de l'exercice en j/h, et trimestre le plus chargé (ETP absent sans l'extension Capacité). */
  readonly chargeExercice: { readonly jh: number; readonly pic: { readonly jh: number; readonly etp?: number } }
  /** F20 (RV6) : tableau des sous-enveloppes, par nature et par réalisation, total, années précédentes, exercice, report. */
  readonly tableau: TableauSousEnveloppes
  /** Ce que l'utilisateur peut saisir sur cette initiative : chiffrage, calendrier, run, % transverses ; statut budget. */
  readonly droits: { readonly chiffrer: boolean; readonly statuer: boolean }
  /** UX-E36 : consommé, atterrissage, écart et proposition « Étaler », calculés par le serveur. */
  readonly atterrissage: LectureAtterrissage
}

const r2 = (n: number): number => Math.round(n * 100) / 100
const FINALS_BUDGET: readonly string[] = ['cloturee', 'abandonnee']

const complementsInitiative = (initiative: Initiative, exercice: ExerciceCalcul, m: MontantsInitiative, utilisateur: Utilisateur, avecEtp: boolean, aujourdhui: string, rallonge: RallongeLue | null): ComplementsInitiative => {
  const ctx = contexteMontants(exercice, initiative.portefeuille, initiative.equipe)
  const taux = ctx.accompagnementExternePct
  const tr = transversesEnPlusPct(initiative, ctx)
  const alloue = coutTotalAlloue(initiative, taux, tr)
  const ratios = ratiosComposition(initiative, taux, tr)
  const charge = chargeInterne(alloue, ratios.chargeInterneEuros, ctx.tj, ctx.joursProductifsTrimestre)
  const base = alloue
  const comp = compositionAllouee(initiative, taux, tr)
  const partDeLExercice = alloue > 0 ? m.buildExercice / alloue : 0
  const transverses = ctx.transverses.map((f) => {
    const c = chargeTransverse(base, f, initiative.transversesPct, ctx.tjTransverse, ctx.joursProductifsTrimestre)
    return { code: f.code, pourcentage: pourcentageTransverse(f, initiative.transversesPct), surcharge: initiative.transversesPct[f.code] !== undefined, euros: r(c.euros), jh: r2(c.jh) }
  })
  const phasageAffiche = trimestresDuPhasage(m, initiative.run)
  const chargeEx = chargeDeLExercice(m)
  const final = FINALS_BUDGET.includes(initiative.statut)
  const ouvert = exercice.statut !== 'clos'
  const permis = (action: Action): boolean => PERMISSIONS[action].some((role) => utilisateur.roles.includes(role))
  return {
    tj: ctx.tj,
    tjOrigine: tjmInterne(exercice.tjm, { portefeuille: initiative.portefeuille, equipe: initiative.equipe }).origine,
    tjTransverse: ctx.tjTransverse,
    joursProductifsTrimestre: ctx.joursProductifsTrimestre,
    accompagnementPct: taux,
    composition: { interne: r(comp.interne), externe: r(comp.externe), accompagnement: r(comp.accompagnement), capex: r(comp.capex), opex: r(comp.opex) },
    partsExercice: { sousEnveloppes: m.sousEnveloppesAllouees.map((x) => r(x.montant * partDeLExercice)), accompagnement: r(m.accompagnement.alloue * partDeLExercice) },
    tableau: tableauSousEnveloppes(comp, { anterieur: m.partAnterieure, exercice: m.buildExercice, report: m.report }, supplementTransverses(initiative, taux, tr) * facteurAlloue(initiative, taux, tr)),
    chargeInterne: { euros: r(charge.euros), jh: Math.round(charge.jh * 100) / 100 },
    transverses,
    transversesAffichees: grouperTransverses(transverses).map((g) => ({ ...g, jh: r2(g.jh) })),
    totalTransverses: { pourcentage: transverses.reduce((s, l) => s + l.pourcentage, 0), euros: transverses.reduce((s, l) => s + l.euros, 0), jh: r2(transverses.reduce((s, l) => s + l.jh, 0)) },
    phasage: {
      trimestres: phasageAffiche.map((q) => ({ ...q, build: r(q.build), run: r(q.run) })),
      parTrimestre: r(buildParTrimestre(phasageAffiche)),
      bornes: bornesDuPhasage(m),
    },
    chargeExercice: { jh: r2(chargeEx.jh), pic: { jh: r2(chargeEx.pic.jh), ...(avecEtp ? { etp: r2(chargeEx.pic.etp) } : {}) } },
    // Un exercice clos ne se modifie plus : ni chiffrage ni statut (le serveur refuse aussi les commandes, `etat_incompatible`).
    droits: {
      chiffrer: ouvert && !final && permis('definirSousEnveloppes') && roleSurObjet(initiative, utilisateur),
      statuer: ouvert && !final && permis('definirStatutBudget'),
    },
    atterrissage: lireAtterrissage(initiative, ctx, utilisateur, aujourdhui, rallonge),
  }
}

export type EntreeLireMontantsInitiative = { id: IniId; exercice: ExerciceId }

export type LectureMontantsInitiative = { readonly montants: MontantsInitiativeSortie; readonly empreinte: string; readonly complements: ComplementsInitiative }

/** La lecture d'une initiative déjà chargée (montants arrondis, empreinte, compléments) : une seule fonction pour l'onglet Budget et la fiche d'arbitrage (F07 V7-2). */
export const lectureMontants = (deps: DepsRequete, initiative: Initiative, exercice: ExerciceCalcul, utilisateur: Utilisateur, rallonge: RallongeLue | null = null): LectureMontantsInitiative => {
  const m = montantsInitiative(initiative, contexteMontants(exercice, initiative.portefeuille, initiative.equipe))
  return { montants: sortieMontants(m, capaciteActive(deps)), empreinte: empreinteObjet(initiative), complements: complementsInitiative(initiative, exercice, m, utilisateur, capaciteActive(deps), deps.horloge.aujourdhui(), rallonge) }
}

/** Situation chiffrée d'une initiative sur un exercice : demandé, alloué, antérieure, exercice, report, run, phasage, charge interne et transverse. */
export const lireMontantsInitiative =
  (deps: DepsRequete) =>
  async (entree: EntreeLireMontantsInitiative): Promise<Result<LectureMontantsInitiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireMontantsInitiative', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const exercice = await lireExerciceIndex(deps, entree.exercice)
    if (!exercice.ok) return exercice
    const initiative = await deps.index.lire(entree.id)
    if (initiative?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const decisions = await tousVisibles(deps, 'decision')
    const rallonges = decisions.filter((d) => d.demandeBudgetaire?.motif === 'rallonge' && d.demandeBudgetaire.initiative === initiative.id).toSorted((a, b) => (a.id < b.id ? 1 : -1))
    const derniere = rallonges[0]
    const lue: RallongeLue | null = derniere?.demandeBudgetaire == null ? null : { id: derniere.id, statut: derniere.statut, demande: derniere.demandeBudgetaire }
    return ok(lectureMontants(deps, initiative, await exerciceCalcul(deps, exercice.valeur), acces.valeur, lue))
  }

export type EntreeListerMontantsExercice = { exercice: ExerciceId; portefeuille?: CodeParametre | undefined }

export type LigneMontantsExercice = MontantsInitiativeSortie & {
  readonly id: IniId
  readonly titre: string
  readonly portefeuille: string | null
  readonly priorite: Initiative['priorite']
}

/**
 * Initiatives **dans la campagne** (statut budget non nul et au moins une sous-enveloppe, V2-12), dans l'ordre des ID, avec leurs montants et
 * les agrégats capex / opex de l'exercice. `non_retenue` reste listée mais ne compte dans aucun agrégat. Le tri de la grille est F05.
 */
export const listerMontantsExercice =
  (deps: DepsRequete) =>
  async (entree: EntreeListerMontantsExercice): Promise<Result<{ readonly lignes: readonly LigneMontantsExercice[]; readonly agregats: readonly AgregatsCapexOpex[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'listerMontantsExercice', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const exercice = await lireExerciceIndex(deps, entree.exercice)
    if (!exercice.ok) return exercice
    const calculees = (await calculerLignes(deps, exercice.valeur))
      .filter((l) => l.montants.dansLaCampagne && (entree.portefeuille === undefined || l.portefeuille === entree.portefeuille))
      .toSorted((a, b) => comparerIds(a.initiative.id, b.initiative.id))
    const etp = capaciteActive(deps)
    return ok({
      lignes: calculees.map((l) => ({ ...sortieMontants(l.montants, etp), id: l.initiative.id, titre: l.initiative.titre, portefeuille: l.portefeuille, priorite: l.initiative.priorite })),
      agregats: agregatsCapexOpex(calculees.map((l) => ({ ...l.montants, portefeuille: l.portefeuille })), entree.portefeuille === undefined).map(sortieAgregats),
    })
  }

// --- UX-E33-F01 : les totaux d'une initiative, calculés par le serveur pour l'assistant et les chats externes ---

/** Exercice qui contient la date du jour (trimestre civil de `aujourdhui` parmi les quatre de l'exercice), sinon le plus récent ; `undefined` sans exercice. */
export const exerciceDuJour = (exercices: readonly Exercice[], aujourdhui: string): Exercice | undefined => {
  const [annee, mois] = aujourdhui.split('-').map(Number)
  const trimestre = annee === undefined || mois === undefined ? '' : `${String(annee)}-T${String(Math.ceil(mois / 3))}`
  return exercices.find((e) => (trimestresDeLExercice(e) as readonly string[]).includes(trimestre)) ?? exercices.toSorted((a, b) => b.annee - a.annee)[0]
}

export type EntreeLireTotauxInitiative = { id: IniId; exercice?: ExerciceId | undefined }

/** Les totaux en euros arrondis à l'euro ; `accorde` est nul tant que l'initiative n'est pas arbitrée (retenue dans une campagne ou engagée). */
export type TotauxInitiative = {
  readonly unite: 'EUR'
  readonly initiative: IniId
  readonly exercice: { readonly id: ExerciceId; readonly titre: string }
  readonly periode: { readonly debut: string | null; readonly fin: string | null }
  readonly demande: {
    readonly total: number
    readonly sousEnveloppes: readonly { readonly libelle: string; readonly nature: string; readonly montant: number }[]
    readonly accompagnement: number
  }
  readonly accorde: number | null
  readonly capex: number
  readonly opex: number
  readonly run: { readonly annuel: number; readonly debut: string | null } | null
  readonly exerciceCourant: { readonly build: number; readonly run: number; readonly total: number }
  readonly anneesPrecedentes: number
  readonly consomme: null
  readonly consommeSuivi: false
  readonly statutBudget: { readonly code: string; readonly libelle: string } | null
}

/** RG UX-E33-F01 : « accordé » seulement si l'initiative est arbitrée (retenue dans une campagne ou engagée, hors non retenue) ; sinon rien n'est accordé. */
const estArbitree = (i: Initiative): boolean => i.statutBudget !== null && i.statutBudget !== 'non_retenue' && (i.campagneRetenue !== null || i.statutBudget === 'engagee')

/** Totaux d'une initiative sur un exercice (celui du jour par défaut) : demandé, accordé, capex, opex, run, période. Mêmes droits que `lireMontantsInitiative`. */
export const lireTotauxInitiative =
  (deps: DepsRequete) =>
  async (entree: EntreeLireTotauxInitiative): Promise<Result<TotauxInitiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireTotauxInitiative', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    let exercice: Exercice | undefined
    if (entree.exercice === undefined) exercice = exerciceDuJour(await tousVisibles(deps, 'exercice'), deps.horloge.aujourdhui())
    else {
      const lu = await lireExerciceIndex(deps, entree.exercice)
      if (!lu.ok) return lu
      exercice = lu.valeur
    }
    if (exercice === undefined) return err({ code: 'objet_introuvable', id: 'exercice' })
    const initiative = await deps.index.lire(entree.id)
    if (initiative?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    const ctx = contexteMontants(await exerciceCalcul(deps, exercice), initiative.portefeuille, initiative.equipe)
    const m = montantsInitiative(initiative, ctx)
    const tr = transversesEnPlusPct(initiative, ctx)
    const alloue = coutTotalAlloue(initiative, ctx.accompagnementExternePct, tr)
    const comp = compositionAllouee(initiative, ctx.accompagnementExternePct, tr)
    return ok({
      unite: 'EUR',
      initiative: initiative.id,
      exercice: { id: exercice.id, titre: exercice.titre },
      periode: { debut: m.debutEffectif, fin: m.finEffective },
      demande: {
        total: r(m.coutTotalDemande),
        sousEnveloppes: initiative.sousEnveloppes.map((x) => ({ libelle: x.libelle ?? `${libelleValeur(x.source)}, ${libelleValeur(x.nature)}`, nature: x.nature, montant: r(x.montant) })),
        accompagnement: r(m.accompagnement.demande),
      },
      accorde: estArbitree(initiative) ? r(alloue) : null,
      capex: r(comp.capex),
      opex: r(comp.opex),
      run: initiative.run === null ? null : { annuel: r(initiative.run.annuel), debut: m.debutRun },
      exerciceCourant: { build: r(m.buildExercice), run: r(m.runExercice), total: r(m.totalExercice) },
      anneesPrecedentes: r(m.partAnterieure),
      consomme: null,
      consommeSuivi: false,
      statutBudget: initiative.statutBudget === null ? null : { code: initiative.statutBudget, libelle: libelleValeur(initiative.statutBudget) },
    })
  }
