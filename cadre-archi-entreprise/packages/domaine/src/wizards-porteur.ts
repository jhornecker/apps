import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { coutSaisi } from './budget-montants.ts'
import { budgetDuLot, lotBudgete } from './budget-lots.ts'
import type { SousEnveloppe } from './budget.ts'
import { reponsesDeduites } from './completude.ts'
import { dureeDesLots } from './lots.ts'
import { placementsDeInitiative, type InitiativeDatee } from './lots-dates.ts'
import { QUESTIONS_QUALIFICATION, type Initiative, type QuestionQualification } from './objets/initiative.ts'
import { ajouterJours, indexDe, trimestreDe, type DateIso, type Trimestre } from './temps.ts'

// Règles pures des wizards du porteur (UX-E40, LLD `docs/lld/wizards-porteur-serveur.md`, W1). Rien n'est stocké au-delà de `LotInitiative.budget`.

// --- Build de l'initiative (RG-PB-03, RG-PB-04 ; O4) -------------------------------------------------------------------------------

type LotPrevisible = { readonly id: string; readonly titre?: string | undefined; readonly statut: string; readonly budget?: number | null | undefined; readonly dureeTrimestres?: number | null | undefined; readonly demarrage?: Trimestre | null | undefined }
type PorteuseDeBuild = { readonly lots: readonly LotPrevisible[]; readonly sousEnveloppes: readonly SousEnveloppe[] }

export const ORIGINES_BUILD = ['lots', 'saisi'] as const
export type OrigineBuild = (typeof ORIGINES_BUILD)[number]
/** Build servi : somme des budgets des lots actifs quand tous en ont un, sinon le build saisi (somme des sous-enveloppes ; nul si non chiffrée). */
export type BuildServi = { readonly montant: number | null; readonly origine: OrigineBuild; readonly lotsSansBudget: number }

export const lotsActifs = <L extends { readonly statut: string }>(lots: readonly L[]): readonly L[] => lots.filter((l) => l.statut !== 'abandonne')

export const buildDeInitiative = (i: PorteuseDeBuild): BuildServi => {
  const actifs = lotsActifs(i.lots)
  const sansBudget = actifs.filter((l) => !lotBudgete(i.sousEnveloppes, l)).length
  if (actifs.length > 0 && sansBudget === 0) return { montant: actifs.reduce((s, l) => s + budgetDuLot(i.sousEnveloppes, l).total, 0), origine: 'lots', lotsSansBudget: 0 }
  return { montant: i.sousEnveloppes.length === 0 ? null : coutSaisi(i.sousEnveloppes), origine: 'saisi', lotsSansBudget: actifs.length === 0 ? 0 : sansBudget }
}

/**
 * Sous-enveloppes après un changement de lots (RG-PB-04) : quand le build vient des lots, une initiative sans sous-enveloppe reçoit une ligne
 * `capex, interne` du montant ; une initiative à une seule sous-enveloppe sans rallonge la voit alignée ; plusieurs sous-enveloppes ne sont pas
 * touchées (le contrôle `controleSousEnveloppes` signale l'écart jusqu'à ce que le porteur les ajuste). Rend la même liste quand rien ne change.
 */
export const alignerBuildSurLots = (i: PorteuseDeBuild): readonly SousEnveloppe[] => {
  const build = buildDeInitiative(i)
  if (build.origine !== 'lots' || build.montant === null) return i.sousEnveloppes
  if (i.sousEnveloppes.length === 0) return build.montant === 0 ? i.sousEnveloppes : [{ libelle: null, montant: build.montant, nature: 'capex', source: 'interne' }]
  const seule = i.sousEnveloppes[0]
  if (i.sousEnveloppes.length === 1 && seule !== undefined && seule.rallonge === undefined && seule.montant !== build.montant) return [{ ...seule, montant: build.montant }]
  return i.sousEnveloppes
}

/** RG-PB-05 bis (tranché C3) : les sous-enveloppes couvrent le build seul ; le run annuel s'affiche à côté, hors total. Jamais bloquant. */
export type ControleSousEnveloppes = { readonly total: number; readonly build: number; readonly ecart: number; readonly coherent: boolean }
export const controleSousEnveloppes = (i: PorteuseDeBuild): ControleSousEnveloppes | null => {
  const build = buildDeInitiative(i)
  if (build.montant === null || i.sousEnveloppes.length === 0) return null
  const total = coutSaisi(i.sousEnveloppes)
  return { total, build: build.montant, ecart: total - build.montant, coherent: total === build.montant }
}

// --- Prévisions par trimestre (RG-PB-05) -------------------------------------------------------------------------------------------

export type PhasageLot = { readonly lot: string; readonly titre: string | null; readonly montant: number }
export type PrevisionTrimestre = {
  readonly trimestre: Trimestre
  readonly propose: number
  readonly phasage: readonly PhasageLot[]
  /** Prévision saisie (modulation) ; nulle tant que le porteur n'a rien modulé. */
  readonly modulee: number | null
  /** Écart entre la prévision saisie et la proposition ; nul sans modulation. */
  readonly ecart: number | null
}

type InitiativePrevisible = PorteuseDeBuild & {
  readonly id: string
  readonly statut: string
  readonly demarrage?: Trimestre | null | undefined
  readonly dureeTrimestres?: number | null | undefined
  readonly lots: readonly LotPrevisible[]
}

/** Répartit `montant` en `n` parts entières, le reste sur la dernière. */
const repartir = (montant: number, n: number): readonly number[] => {
  const part = Math.floor(montant / n)
  return Array.from({ length: n }, (_, k) => (k === n - 1 ? montant - part * (n - 1) : part))
}

/**
 * Prévisions proposées : chaque lot budgété verse `budget ÷ durée` sur ses trimestres ; le reste du build (lots sans budget, O4) et le build d'une
 * initiative sans lot se répartissent à parts égales sur la période de l'initiative. Total = build, à l'euro. Jamais écrites sans geste.
 * Vide tant que le build ou le démarrage manque.
 */
export const proposerPrevisions = (i: InitiativePrevisible, modulation: readonly { readonly trimestre: Trimestre; readonly montant: number }[] = []): readonly PrevisionTrimestre[] => {
  const build = buildDeInitiative(i).montant
  if (build === null) return []
  const datee: InitiativeDatee = { id: i.id as InitiativeDatee['id'], statut: i.statut, demarrage: i.demarrage ?? null, dureeTrimestres: i.dureeTrimestres ?? null, lots: i.lots.map((l) => ({ id: l.id as InitiativeDatee['lots'][number]['id'], statut: l.statut, dureeTrimestres: l.dureeTrimestres ?? null, demarrage: l.demarrage ?? null })) }
  const placements = placementsDeInitiative(datee)
  const actifs = lotsActifs(i.lots)
  const parTrimestre = new Map<number, { montant: number; phasage: PhasageLot[] }>()
  const verser = (k: number, montant: number, lot: PhasageLot | null): void => {
    const cellule = parTrimestre.get(k) ?? { montant: 0, phasage: [] }
    cellule.montant += montant
    if (lot !== null) cellule.phasage.push(lot)
    parTrimestre.set(k, cellule)
  }
  let budgetesPlaces = 0
  for (const l of actifs) {
    const p = placements[l.id]
    if (!lotBudgete(i.sousEnveloppes, l) || p === undefined) continue
    const budgetLot = budgetDuLot(i.sousEnveloppes, l).total
    budgetesPlaces += budgetLot
    repartir(budgetLot, p.duree).forEach((m, n) => verser(indexDe(p.debut) + n, m, { lot: l.id, titre: l.titre ?? null, montant: m }))
  }
  const reste = build - budgetesPlaces
  const debut = i.demarrage ?? null
  const duree = i.dureeTrimestres ?? dureeDesLots(i.lots.map((l) => ({ statut: l.statut as 'planifie', dureeTrimestres: l.dureeTrimestres ?? null }))) ?? 1
  if (reste !== 0) {
    if (debut === null && parTrimestre.size === 0) return []
    const depart = debut !== null ? indexDe(debut) : Math.min(...parTrimestre.keys())
    repartir(reste, duree).forEach((m, n) => verser(depart + n, m, null))
  }
  return [...parTrimestre.keys()].toSorted((a, b) => a - b).map((k) => {
    const trimestre = trimestreDe(k)
    const cellule = parTrimestre.get(k)
    const propose = cellule?.montant ?? 0
    const modulee = modulation.find((m) => m.trimestre === trimestre)?.montant ?? null
    return { trimestre, propose, phasage: cellule?.phasage ?? [], modulee, ecart: modulee === null ? null : modulee - propose }
  })
}

// --- Qualification : une seule source (S2) -----------------------------------------------------------------------------------------

export type BilanQualification = {
  readonly repondues: number
  readonly total: number
  readonly manquantes: readonly QuestionQualification[]
  /** Questions répondues par un champ de la fiche (sponsor, nature), non remplacées par une réponse. */
  readonly deduites: readonly QuestionQualification[]
}

/**
 * « n sur 10 » : une réponse validée compte ; une réponse déduite (sponsor, nature) ne compte que si le champ de la fiche est renseigné.
 * Une seule définition, servie à la tuile, au bandeau, à « À compléter » et au wizard.
 */
export const etatQualification = (i: Pick<Initiative, 'qualification' | 'sponsor' | 'categorie'>): BilanQualification => {
  const deduitesBrutes = reponsesDeduites(i)
  const deduites = QUESTIONS_QUALIFICATION.filter((q) => (q === 'sponsor' && deduitesBrutes.sponsor !== undefined && deduitesBrutes.sponsor.trim() !== '') || (q === 'nature' && deduitesBrutes.nature !== undefined && deduitesBrutes.nature !== ''))
  const repondue = (q: QuestionQualification): boolean => (i.qualification[q].valide && i.qualification[q].reponse !== null) || deduites.includes(q)
  const manquantes = QUESTIONS_QUALIFICATION.filter((q) => !repondue(q))
  return { repondues: QUESTIONS_QUALIFICATION.length - manquantes.length, total: QUESTIONS_QUALIFICATION.length, manquantes, deduites }
}

// --- Date limite d'inscription d'une séance (§ 2.9) --------------------------------------------------------------------------------

export const DELAI_INSCRIPTION_JOURS_DEFAUT = 7
/** Date limite : celle de la séance si elle en porte une, sinon sa date moins le délai du type d'instance. */
export const limiteInscriptionSeance = (seance: { readonly date: DateIso; readonly limiteInscription?: DateIso | null | undefined }, delaiJours: number = DELAI_INSCRIPTION_JOURS_DEFAUT): DateIso =>
  seance.limiteInscription ?? ajouterJours(seance.date, -delaiJours)
/** Les inscriptions sont closes le lendemain de la date limite ; elles restent permises, marquées « hors délai » (jamais bloquant). */
export const inscriptionsCloses = (aujourdhui: DateIso, limite: DateIso): boolean => aujourdhui > limite

// --- Signaux de cohérence de la charge (jamais bloquants, § 2.3) -------------------------------------------------------------------

export const CODES_COHERENCE_CHARGE = ['lot_sans_budget', 'charge_sans_equipe', 'lot_hors_calendrier'] as const
export type CodeCoherenceCharge = (typeof CODES_COHERENCE_CHARGE)[number]
export const GESTES_COHERENCE_CHARGE = ['caler_lots', 'affecter_equipe', 'revoir_chiffrage'] as const
export type SignalCoherenceCharge = { readonly code: CodeCoherenceCharge; readonly lots: readonly string[]; readonly geste: (typeof GESTES_COHERENCE_CHARGE)[number]; readonly nombre: number }

export const coherenceCharge = (i: InitiativePrevisible & { readonly equipe: string | null; readonly lots: readonly (LotPrevisible & { readonly equipe: string | null })[] }): readonly SignalCoherenceCharge[] => {
  const actifs = lotsActifs(i.lots)
  const signaux: SignalCoherenceCharge[] = []
  const sansBudget = actifs.filter((l) => !lotBudgete(i.sousEnveloppes, l))
  if (actifs.length > 0 && sansBudget.length > 0) signaux.push({ code: 'lot_sans_budget', lots: sansBudget.map((l) => l.id), geste: 'revoir_chiffrage', nombre: sansBudget.length })
  const sansEquipe = actifs.filter((l) => l.equipe === null && i.equipe === null)
  if (sansEquipe.length > 0 || (actifs.length === 0 && i.equipe === null)) signaux.push({ code: 'charge_sans_equipe', lots: sansEquipe.map((l) => l.id), geste: 'affecter_equipe', nombre: Math.max(sansEquipe.length, 1) })
  if (i.demarrage !== null && i.demarrage !== undefined && actifs.length > 0) {
    const placements = placementsDeInitiative({ id: i.id as InitiativeDatee['id'], statut: i.statut, demarrage: i.demarrage, dureeTrimestres: i.dureeTrimestres ?? null, lots: i.lots.map((l) => ({ id: l.id as InitiativeDatee['lots'][number]['id'], statut: l.statut, dureeTrimestres: l.dureeTrimestres ?? null, demarrage: l.demarrage ?? null })) })
    const debut = indexDe(i.demarrage)
    const fin = debut + (i.dureeTrimestres ?? dureeDesLots(i.lots.map((l) => ({ statut: l.statut as 'planifie', dureeTrimestres: l.dureeTrimestres ?? null }))) ?? 1)
    const dehors = actifs.filter((l) => {
      const p = placements[l.id]
      return p !== undefined && (indexDe(p.debut) < debut || indexDe(p.debut) + p.duree > fin)
    })
    if (dehors.length > 0) signaux.push({ code: 'lot_hors_calendrier', lots: dehors.map((l) => l.id), geste: 'caler_lots', nombre: dehors.length })
  }
  return signaux
}

// --- Directions proposées au champ sponsor (RG-PB-08) ------------------------------------------------------------------------------

export const Direction = z.strictObject({ code: CodeParametre, libelle: z.string().trim().min(1).max(120), active: z.boolean().default(true) })
export type Direction = z.infer<typeof Direction>
export const ParametrageDirections = z.strictObject({
  directions: z.array(Direction).max(60).default([]),
}).superRefine((p, ctx) => {
  p.directions.forEach((d, k) => {
    if (p.directions.findIndex((x) => x.code === d.code) !== k) ctx.addIssue({ code: 'custom', path: ['directions', k, 'code'], message: 'code_en_double' })
  })
})
export type ParametrageDirections = z.infer<typeof ParametrageDirections>
export const PARAMETRAGE_DIRECTIONS_PAR_DEFAUT: ParametrageDirections = { directions: [] }

/** Un sponsor hors de la liste active est accepté et signalé (`sponsor_hors_liste`, info) : les initiatives existantes ne cassent pas. */
export const sponsorHorsListe = (sponsor: string | null, directions: readonly Direction[]): boolean => {
  if (sponsor === null || sponsor.trim() === '' || directions.length === 0) return false
  const cle = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').trim().toLocaleLowerCase('fr')
  return !directions.some((d) => d.active && cle(d.libelle) === cle(sponsor))
}

// --- Création : étapes, trimestres proposés, taille (UX-E40, LLD § 4.8) -------------------------------------------------------------

export const ETAPES_CREATION = ['quoi', 'que_fait_on', 'pourquoi', 'combien', 'recapitulatif'] as const
export type EtapeCreation = (typeof ETAPES_CREATION)[number]

/** T-shirt ↔ taille WSJF : une seule taille (1, 2, 3, 5, 8 = XS à XL). */
export const TAILLES_TSHIRT = { 1: 'XS', 2: 'S', 3: 'M', 5: 'L', 8: 'XL' } as const

/** Les 4 axes de la valeur, tous requis pour une étape « Pourquoi » complète (RG-PB-01). */
export const NB_AXES_VALEUR = 4

const jourUtc = (d: DateIso): number => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
const JOUR_MS = 86_400_000

/**
 * Trimestres que le wizard propose pour démarrer : seulement à venir ; le trimestre courant n'est proposé que s'il lui reste plus de la moitié de ses jours.
 * `n` trimestres au plus (8 par défaut).
 */
export const trimestresProposes = (aujourdhui: DateIso, n = 8): readonly Trimestre[] => {
  const courant = trimestreDe(Number(aujourdhui.slice(0, 4)) * 4 + Math.floor((Number(aujourdhui.slice(5, 7)) - 1) / 3))
  const k = indexDe(courant)
  const debut = Date.UTC(Math.floor(k / 4), (k % 4) * 3, 1)
  const fin = Date.UTC(Math.floor((k + 1) / 4), ((k + 1) % 4) * 3, 1)
  const restants = (fin - jourUtc(aujourdhui)) / JOUR_MS
  const total = (fin - debut) / JOUR_MS
  const premier = restants > total / 2 ? k : k + 1
  return Array.from({ length: n }, (_, j) => trimestreDe(premier + j))
}

export type BrouillonCreation = {
  readonly titre: string
  readonly sponsor: string | null
  readonly categorie: Initiative['categorie'] | null
  readonly enjeux: number
  readonly applications: number
  readonly notes: number
  readonly taille: number | null
  readonly demarrage: Trimestre | null
  readonly duree: number | null
  readonly reponses: Readonly<Record<string, string>>
}

export type EtapeCreationVue = { readonly code: EtapeCreation; readonly complete: boolean; readonly manque: readonly string[] }

/** Qualification du brouillon : une réponse tirée d'une autre étape ne compte que si son champ est renseigné (`se_remplit_<étape>` sinon). */
export type QuestionManquante = { readonly question: QuestionQualification; readonly origine: 'saisie' | 'se_remplit_quoi' | 'se_remplit_pourquoi' }
export const qualificationDuBrouillon = (b: BrouillonCreation): { readonly repondues: number; readonly total: number; readonly manquantes: readonly QuestionManquante[] } => {
  const tirees: Readonly<Partial<Record<QuestionQualification, { ok: boolean; origine: 'se_remplit_quoi' | 'se_remplit_pourquoi' }>>> = {
    sponsor: { ok: (b.sponsor ?? '').trim() !== '', origine: 'se_remplit_quoi' },
    nature: { ok: b.categorie !== null, origine: 'se_remplit_quoi' },
    integrations: { ok: b.applications > 0, origine: 'se_remplit_quoi' },
    enjeu: { ok: b.enjeux > 0, origine: 'se_remplit_pourquoi' },
  }
  const manquantes = QUESTIONS_QUALIFICATION.flatMap((q): QuestionManquante[] => {
    const t = tirees[q]
    if (t !== undefined) return t.ok ? [] : [{ question: q, origine: t.origine }]
    return (b.reponses[q] ?? '').trim() === '' ? [{ question: q, origine: 'saisie' }] : []
  })
  return { repondues: QUESTIONS_QUALIFICATION.length - manquantes.length, total: QUESTIONS_QUALIFICATION.length, manquantes }
}

/** Les cinq étapes dans l'ordre décidé (C1) avec ce qui manque à chacune ; le récapitulatif n'est jamais « complet » (c'est l'action de créer). */
export const etapesCreation = (b: BrouillonCreation): readonly EtapeCreationVue[] => {
  const q = qualificationDuBrouillon(b)
  const manque = {
    quoi: b.titre.trim() === '' ? ['titre'] : [],
    que_fait_on: q.manquantes.filter((m) => m.origine === 'saisie').map((m) => m.question),
    pourquoi: [...(b.enjeux === 0 ? ['enjeux'] : []), ...(b.notes < NB_AXES_VALEUR ? ['valeur'] : [])],
    combien: [...(b.taille === null ? ['taille'] : []), ...(b.demarrage === null ? ['demarrage'] : []), ...(b.duree === null ? ['duree'] : [])],
    recapitulatif: [],
  } satisfies Record<EtapeCreation, readonly string[]>
  return ETAPES_CREATION.map((code) => ({ code, complete: code !== 'recapitulatif' && manque[code].length === 0, manque: manque[code] }))
}
