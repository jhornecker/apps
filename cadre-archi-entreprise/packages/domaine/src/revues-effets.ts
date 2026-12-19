import type { DecisionId, OptionId, RevueIniId } from './id.ts'
import { ajustementAEcrire, controlerAjustement } from './budget-arbitrage-gestes.ts'
import { coutTotalDemande, transversesEnPlusPct, type ContexteMontants } from './budget-montants.ts'
import type { ErreurMetier } from './erreur.ts'
import type { PersonneDesignee } from './objets/commun.ts'
import type { Initiative } from './objets/initiative.ts'
import { err, ok, type Result } from './result.ts'
import { issueDuType, type IssueDePorte, type IssueRevue } from './parametrage-validation.ts'
import type { InstantaneRevue, LigneVolet, RevueEngagement } from './revues-engagement.ts'
import { ATTENDUS_DERIVES, attendusDeriveRevue, statutEffectifAttendu, type ContexteAttendus } from './revues-attendus.ts'
import { maturiteChiffrageRevues, natureRevue, retranchable, revueFranchie, revueTranchee } from './revues-lecture.ts'
import { refusRevue } from './revues-regles.ts'
import { voletBudget, type SyntheseRevue } from './revues-volet.ts'
import type { DateIso } from './temps.ts'
import { validationApresPorte, type ValidationInitiative } from './validation.ts'

// Effet d'une revue tranchée (UX-E21, LLD § 2.4) : `appliquerIssueRevue` (il a remplacé `appliquerIssuePorte`). Tout est écrit par le code à l'acceptation de la décision, dans la
// même écriture de l'initiative : cycle de validation, budget (par la règle d'ajustement existante, `budget-arbitrage-gestes.ts`), durée, instantané figé. Fonction pure.

/** Ce que l'acceptation apporte : la décision, l'issue, la date, le budget de l'issue du lien `franchit` et ce que l'instantané garde. */
export type EffetRevue = {
  readonly decision: DecisionId
  readonly issue: IssueRevue
  readonly date: DateIso
  /** Montant accordé (écart) ou, pour « suspendu », budget total du projet à la mise en pause. Absent : la demande en totalité. */
  readonly montant?: number | null
  readonly dureeTrimestres?: number | null
  readonly optionRetenue?: OptionId | 'aucune' | null
  readonly decideur?: PersonneDesignee | null
  /**
   * Réouverture (UX-E35 § 2.4) : la décision qui rend remplace celle qui avait tranché la revue. Seule cette décision peut trancher de nouveau une revue tranchée ;
   * l'issue et l'instantané d'avant sont versés dans `reouvertures`, avec qui a rouvert, quand et pourquoi.
   */
  readonly remplace?: { readonly decision: DecisionId; readonly le: DateIso; readonly par: string; readonly motif: string } | null
}

export type ContexteEffetRevue = {
  /** Contexte de montants de l'exercice ; `null` sans l'extension Budget (seule la durée est écrite). */
  readonly budget: ContexteMontants | null
  readonly attendus: ContexteAttendus
  /** Attendus du paramétrage du type de la revue, pour l'instantané (les attendus dérivés et déclarés y sont toujours ajoutés). */
  readonly attendusParametres?: readonly string[]
}

export type EcritureRevue = { readonly coutTotalAlloue: number | null; readonly dureeTrimestres: number | null }
export type ResultatEffetRevue<T> = { readonly initiative: T; readonly revue: RevueEngagement; readonly ecrit: EcritureRevue }

/** Texte posé par le code dans le motif d'abandon d'une initiative dont la revue intermédiaire prononce l'arrêt (ID seulement, jamais de saisie libre). */
export const motifAbandonRevue = (revue: RevueIniId): string => `Arrêtée en revue ${revue}`

const DUREE_MIN = 1
const DUREE_MAX = 40
const ECRIVANTES: readonly IssueRevue[] = ['go', 'go_reserves', 'go_partiel', 'confirme', 'reduit']

const impossible = (revue: string, detail: string): ErreurMetier => refusRevue('ajustement_impossible', revue, detail)

/**
 * Cycle de validation après l'issue (§ 2.4) : portes A et B comme `validationApresPorte` (« validé en partie » avance comme un go) ; confirmé et réduit reprennent une initiative
 * suspendue ; refusé ne change rien ; suspendu met en pause un projet lancé ; arrêté abandonne.
 */
export const validationApresRevue = (courante: ValidationInitiative, type: RevueEngagement['type'], issue: IssueRevue): ValidationInitiative => {
  if (type === 'a' || type === 'b') return validationApresPorte(courante, type, (issue === 'go_partiel' ? 'go' : issue) as IssueDePorte)
  if (courante === 'livree' || courante === 'abandonnee') return courante
  if (issue === 'confirme' || issue === 'reduit') return courante === 'suspendue' ? 'en_realisation' : courante
  if (issue === 'suspendu') return 'suspendue'
  return issue === 'arrete' ? 'abandonnee' : courante
}

/**
 * RG-AJU-01 dès la préparation (`preparerRevue`, `modifierRevue`, `proposerDecisionRevue`, aperçu du volet) : le budget après (budget courant + écart) est contrôlé par
 * `controlerAjustement`, avec son refus (`ajustement_impossible`) ; un montant égal au coût alloué courant n'écrit rien et ne refuse pas (T3). `null` : permis.
 */
export const refusBudgetRevue = (i: Initiative, contexte: ContexteMontants | null, revue: string, ecartMontant: number | null): ErreurMetier | null => {
  if (contexte === null || ecartMontant === null) return null
  const refus = controlerAjustement(i, contexte, (syntheseCourante(i, contexte).montant ?? 0) + ecartMontant)
  return refus === null || refus === 'aucun_changement' ? null : impossible(revue, refus)
}

/**
 * L'état courant du budget du projet : ce qu'une revue ou un arbitrage a **réellement alloué** (0 sinon, nul sans l'extension Budget) et la durée.
 * UX-E32 Q2 : avant, « déjà validé » retombait sur le coût demandé, et une demande reprise du chiffrage s'affichait « + 0 ».
 */
export const syntheseCourante = (i: Initiative, contexte: ContexteMontants | null): SyntheseRevue => ({
  montant: contexte === null ? null : (i.coutTotalAlloue ?? dejaLanceeSansAlloue(i, contexte)),
  dureeTrimestres: i.dureeTrimestres,
})

/** Une porte B déjà franchie avant que le budget alloué soit écrit (écart nul) : on retombe sur le coût demandé. Sinon, rien n'est accordé : 0 (Q2), même pour un projet déjà lancé dont la porte B se prépare. */
const dejaLanceeSansAlloue = (i: Initiative, contexte: ContexteMontants): number =>
  i.revues.some((r) => r.type === 'b' && revueFranchie(r)) ? Math.round(coutTotalDemande(i, contexte.accompagnementExternePct, transversesEnPlusPct(i, contexte))) : 0

/** Instantané figé d'une revue tranchée (D20) : tous les attendus (dérivés compris), le volet, le périmètre, la maturité après effet, l'avis, la décision. */
export const instantane = (avant: Initiative, apres: Initiative, revue: RevueEngagement, effet: EffetRevue, contexte: ContexteEffetRevue, synthese: SyntheseRevue): InstantaneRevue => {
  const derives = attendusDeriveRevue(avant, revue, contexte.attendus)
  const codes = [...new Set([...(contexte.attendusParametres ?? []), ...ATTENDUS_DERIVES[revue.type], ...revue.attendus.map((a) => a.code)])]
  return {
    figeLe: effet.date,
    attendus: codes.map((code) => {
      const a = statutEffectifAttendu(avant, revue, code, derives)
      return { code, statut: a.statut, auto: a.auto, force: a.force }
    }),
    volet: voletBudget(revue, synthese, { issue: effet.issue, montant: effet.montant ?? null, dureeTrimestres: effet.dureeTrimestres ?? null }),
    perimetre: revue.perimetre,
    maturite: maturiteChiffrageRevues(apres),
    avis: revue.avisArchi !== null && revue.avis !== null ? { decision: revue.avisArchi, avis: revue.avis } : null,
    decision: effet.decision,
    decideur: effet.decideur ?? null,
    optionRetenue: effet.optionRetenue ?? null,
    nature: natureRevue(revue),
  }
}

/**
 * Budget et durée de référence de la revue (« avant ») : le budget courant ; pour une revue rouverte (UX-E35 Q2), le budget d'avant la décision remplacée, figé dans son
 * instantané, car la nouvelle décision **remplace** l'ancienne (elle ne s'y ajoute pas). Nul quand l'instantané d'avant n'a pas de volet budgétaire.
 */
const avantRetranche = (revue: RevueEngagement, retranche: boolean): LigneVolet | null => (retranche ? (revue.instantane?.volet?.avant ?? null) : null)

/** Budget et durée à écrire pour l'issue (§ 2.4) : écart accordé ajouté au budget de référence, budget total d'une suspension, ou rien ; une revue rouverte sans écart accordé revient au budget d'avant. */
const aEcrire = (i: Initiative, revue: RevueEngagement, effet: EffetRevue, contexte: ContexteMontants | null, retranche: boolean): Result<EcritureRevue, ErreurMetier> => {
  const ecart: LigneVolet = revue.budgetPropose?.ecart ?? { montant: null, dureeTrimestres: null }
  const avant = avantRetranche(revue, retranche)
  const courant = avant ?? syntheseCourante(i, contexte)
  let montant: number | null = null
  let duree: number | null = null
  if (ECRIVANTES.includes(effet.issue)) {
    const accorde = effet.montant ?? ecart.montant
    const dureeAccordee = effet.dureeTrimestres ?? ecart.dureeTrimestres
    if (contexte !== null && accorde !== null) montant = (courant.montant ?? 0) + accorde
    else if (contexte !== null && avant !== null) montant = avant.montant
    const dureeBase = avant === null ? (i.dureeTrimestres ?? revue.budgetPropose?.avantVu.dureeTrimestres ?? 0) : (avant.dureeTrimestres ?? 0)
    if (dureeAccordee !== null) duree = dureeBase + dureeAccordee
    else if (avant !== null) duree = avant.dureeTrimestres
  } else if (avant !== null && effet.issue !== 'suspendu') {
    if (contexte !== null) montant = avant.montant
    duree = avant.dureeTrimestres
  } else if (effet.issue === 'suspendu') {
    if (contexte !== null && effet.montant != null) montant = effet.montant
    if (effet.dureeTrimestres != null) duree = effet.dureeTrimestres
  }
  if (duree !== null && (duree < DUREE_MIN || duree > DUREE_MAX)) return err(impossible(revue.id, 'duree_hors_bornes'))
  return ok({ coutTotalAlloue: montant, dureeTrimestres: duree })
}

/**
 * Applique l'issue acceptée d'une revue à l'initiative (§ 2.4) : revue non tranchée, issue du type, revue intermédiaire sur un projet en réalisation ou suspendu ; cycle de
 * validation ; budget par `ajustementAEcrire` (un montant égal au coût alloué courant n'écrit rien, T3 ; tout autre refus de `controlerAjustement` rend `ajustement_impossible`
 * avec son détail) ; durée dans `dureeTrimestres` ; suspension : retrait de la campagne retenue ; arrêt : abandon (motif composé par le code) ; instantané figé.
 * Les attendus et le budget vu sont lus **avant** l'effet, la maturité **après**. Pure : rend l'initiative modifiée, la revue tranchée et ce qui a été écrit (`ecrit` : nul pour le coût quand rien n'est écrit, T3).
 */
export const appliquerIssueRevue = <T extends Initiative>(initiative: T, revueId: RevueIniId, effet: EffetRevue, contexte: ContexteEffetRevue): Result<ResultatEffetRevue<T>, ErreurMetier> => {
  const revue = initiative.revues.find((r) => r.id === revueId)
  if (revue === undefined) return err({ code: 'objet_introuvable', id: revueId })
  const retranche = revueTranchee(revue) && retranchable(revue, effet.remplace?.decision ?? null)
  if (revueTranchee(revue) && !retranche) return err(refusRevue('revue_tranchee', revue.id))
  if (!issueDuType(revue.type, effet.issue)) return err(refusRevue('issue_hors_type', revue.id, effet.issue))
  if (revue.type === 'intermediaire' && initiative.validation !== 'en_realisation' && initiative.validation !== 'suspendue') return err(refusRevue('revue_intermediaire_hors_realisation', revue.id))
  const ecrit = aEcrire(initiative, revue, effet, contexte.budget, retranche)
  if (!ecrit.ok) return ecrit
  let modifiee: Initiative = { ...initiative, validation: validationApresRevue(initiative.validation, revue.type, effet.issue) }
  let ecritFinal: EcritureRevue = { coutTotalAlloue: null, dureeTrimestres: ecrit.valeur.dureeTrimestres }
  if (ecrit.valeur.coutTotalAlloue !== null && contexte.budget !== null) {
    const refus = controlerAjustement(modifiee, contexte.budget, ecrit.valeur.coutTotalAlloue)
    if (refus !== null && refus !== 'aucun_changement') return err(impossible(revue.id, refus))
    if (refus === null) {
      modifiee = { ...modifiee, ...ajustementAEcrire(modifiee, contexte.budget, ecrit.valeur.coutTotalAlloue) }
      ecritFinal = { ...ecritFinal, coutTotalAlloue: Math.round(ecrit.valeur.coutTotalAlloue) }
    }
  }
  if (ecrit.valeur.dureeTrimestres !== null) modifiee = { ...modifiee, dureeTrimestres: ecrit.valeur.dureeTrimestres }
  if (effet.issue === 'suspendu') modifiee = { ...modifiee, campagneRetenue: null }
  if (effet.issue === 'arrete' && modifiee.statut !== 'abandonnee' && modifiee.statut !== 'cloturee') {
    modifiee = { ...modifiee, statut: 'abandonnee', motifAbandon: motifAbandonRevue(revue.id), dateAbandon: effet.date, statutAvantAbandon: initiative.statut as Exclude<Initiative['statut'], 'abandonnee' | 'cloturee'> }
  }
  // Re-tranchage : l'issue et l'instantané d'avant sont versés dans l'historique (jamais retirés), l'issue est remplacée.
  const reouvertures = retranche && effet.remplace != null && revue.issue !== null && revue.decision !== null
    ? [...revue.reouvertures, { le: effet.remplace.le, par: effet.remplace.par, motif: effet.remplace.motif, ancienne: revue.decision, issue: revue.issue, instantane: revue.instantane }]
    : revue.reouvertures
  const tranchee: RevueEngagement = { ...revue, issue: effet.issue, decision: effet.decision, trancheeLe: effet.date, reouvertures }
  const revues = modifiee.revues.map((r) => (r.id === revue.id ? tranchee : r))
  const apres = { ...modifiee, revues }
  const figee: RevueEngagement = { ...tranchee, instantane: instantane(initiative, apres, revue, effet, contexte, avantRetranche(revue, retranche) ?? syntheseCourante(initiative, contexte.budget)) }
  return ok({ initiative: { ...apres, revues: revues.map((r) => (r.id === revue.id ? figee : r)) } as T, revue: figee, ecrit: ecritFinal })
}
