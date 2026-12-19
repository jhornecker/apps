import { coutTotalDemande, transversesEnPlusPct, type ContexteMontants } from './budget-montants.ts'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import type { LotIniId } from './id.ts'
import type { OptionDecision } from './objets/decision.ts'
import type { Initiative } from './objets/initiative.ts'
import type { IssueRevue, TypeRevue } from './parametrage-validation.ts'
import type { BudgetProposeRevue, DecisionVolet, LigneVolet, RevueEngagement, VoletBudget } from './revues-engagement.ts'
import { lotsCouverts, natureRevue } from './revues-lecture.ts'
import { refusRevue } from './revues-regles.ts'
import { demandeDeLOption } from './revues-options.ts'

// Volet « Validation budgétaire » (UX-E21, LLD § 2.4 et 8.3), le même sur la carte de la revue, la fiche décision et le dossier de porte : une seule fonction,
// `voletBudget`, calcule avant, demande, accordé, après et décision ; le front n'affiche que ce qu'elle rend. Fonctions pures, montants en euros entiers.

/** Budget du projet au moment de la revue (lu dans la synthèse unique) : coût total alloué (nul sans l'extension Budget) et durée. */
export type SyntheseRevue = { readonly montant: number | null; readonly dureeTrimestres: number | null }

/**
 * Ce que le comité choisit (ou ce que l'issue proposée écrirait, en aperçu) : l'issue, et le budget de l'issue. `montant` et `dureeTrimestres` sont le **montant
 * accordé** (écart au budget avant) pour go, go avec réserves, validé en partie, confirmé et réduit (absents : la demande en totalité) ; pour « suspendu », le **budget total**
 * du projet à la mise en pause.
 */
export type ChoixRevue = { readonly issue: IssueRevue | null; readonly montant?: number | null; readonly dureeTrimestres?: number | null }

const ECRIVANTES: readonly IssueRevue[] = ['go', 'go_reserves', 'go_partiel', 'confirme', 'reduit']
const NUL: LigneVolet = { montant: null, dureeTrimestres: null }

const somme = (a: number | null, b: number | null): number | null => (a === null && b === null ? null : (a ?? 0) + (b ?? 0))
const ajouter = (a: LigneVolet, e: LigneVolet): LigneVolet => ({ montant: somme(a.montant, e.montant), dureeTrimestres: somme(a.dureeTrimestres, e.dureeTrimestres) })
const nul = (e: LigneVolet): boolean => (e.montant ?? 0) === 0 && (e.dureeTrimestres ?? 0) === 0
const memeLigne = (a: LigneVolet, b: LigneVolet): boolean => a.montant === b.montant && a.dureeTrimestres === b.dureeTrimestres

const DECISION_PAR_ISSUE: Readonly<Record<IssueRevue, DecisionVolet>> = {
  go: 'valide', go_reserves: 'valide', confirme: 'valide', go_partiel: 'valide_en_partie', reduit: 'valide_en_partie',
  ajourne: 'reporte', no_go: 'refuse', refuse: 'refuse', arrete: 'arrete', suspendu: 'suspendu',
}

/** Libellé neutre de la décision du volet : « Validé », « Validé en partie », « Reporté », « Refusé », « Arrêté », « Suspendu », « En attente » (le mot « KO » n'est jamais affiché, T10). */
export const decisionDuVolet = (issue: IssueRevue | null): DecisionVolet => (issue === null ? 'en_attente' : DECISION_PAR_ISSUE[issue])

/** La demande a-t-elle changé le budget depuis la saisie ? (« le budget a changé depuis la demande », T4) : revue non tranchée dont le budget vu diffère de la synthèse. */
export const budgetAChange = (revue: Pick<RevueEngagement, 'budgetPropose' | 'issue'>, synthese: SyntheseRevue): boolean => {
  const vu = revue.budgetPropose?.avantVu
  return revue.issue === null && vu !== undefined && (vu.montant !== synthese.montant || vu.dureeTrimestres !== synthese.dureeTrimestres)
}

/**
 * Le volet d'une revue B, intermédiaire, ou A avec un budget d'études (Q12) ; `null` pour une revue A sans budget demandé. Une revue tranchée rend son instantané (figé, D20).
 * Avant l'acceptation, `choix` donne l'aperçu : « budget après » est ce que l'issue écrirait, rien n'est écrit ; sans choix, ce que donnerait la demande accordée.
 * Budget après = avant + accordé (la demande sauf montant plus bas) ; le budget de l'issue si suspendu ; avant si ajourné, no-go, refusé ou arrêté.
 * « Accordé » n'est rendu que s'il diffère de la demande (T10). Une demande nulle est `inchange` (« budget inchangé », jamais « + 0 k€ », T9).
 */
export const voletBudget = (revue: RevueEngagement, synthese: SyntheseRevue, choix?: ChoixRevue): VoletBudget | null => {
  if (revue.instantane !== null) return revue.instantane.volet
  if (revue.type === 'a' && revue.budgetPropose === null) return null
  const avant: LigneVolet = { montant: synthese.montant, dureeTrimestres: synthese.dureeTrimestres }
  const ecart: LigneVolet = revue.budgetPropose?.ecart ?? NUL
  const issue = choix?.issue ?? revue.issue
  const base = { avant, demande: { ecart, nature: natureRevue(revue) }, inchange: nul(ecart), decision: decisionDuVolet(issue) }
  if (issue === 'suspendu') return { ...base, accorde: null, apres: { montant: choix?.montant ?? avant.montant, dureeTrimestres: choix?.dureeTrimestres ?? avant.dureeTrimestres } }
  if (issue !== null && !ECRIVANTES.includes(issue)) return { ...base, accorde: null, apres: avant }
  const accordeEcart: LigneVolet = issue === null ? ecart : { montant: choix?.montant ?? ecart.montant, dureeTrimestres: choix?.dureeTrimestres ?? ecart.dureeTrimestres }
  return { ...base, accorde: memeLigne(accordeEcart, ecart) ? null : { ecart: accordeEcart, enTotalite: false }, apres: ajouter(avant, accordeEcart) }
}

/** Un volet par option d'une décision de revue (§ 8.3) : le panneau « Rendre la décision » montre les chiffres de l'option choisie sans que le front calcule. */
export const voletParOption = (revue: RevueEngagement, options: readonly OptionDecision[], synthese: SyntheseRevue, choix?: ChoixRevue): Readonly<Record<string, VoletBudget | null>> =>
  Object.fromEntries(options.map((o) => {
    const demande = demandeDeLOption(revue, o)
    const budgetPropose: BudgetProposeRevue = { avantVu: revue.budgetPropose?.avantVu ?? { montant: synthese.montant, dureeTrimestres: synthese.dureeTrimestres }, ecart: demande.ecart, trace: null }
    return [o.id, voletBudget({ ...revue, perimetre: demande.perimetre, budgetPropose }, synthese, choix)]
  }))

/** Les lots « hors de cette demande » : ni couverts (RG-REV-28) ni dans le périmètre demandé, hors lots abandonnés ; vide pour la portée `initiative`. */
export const lotsHorsDemande = (i: Pick<Initiative, 'validation' | 'revues' | 'lots'>, perimetre: RevueEngagement['perimetre']): readonly LotIniId[] => {
  if (perimetre.portee === 'initiative') return []
  const couverts = lotsCouverts(i)
  if (couverts.tous) return []
  return i.lots.filter((l) => l.statut !== 'abandonne' && !couverts.lots.includes(l.id) && !perimetre.lots.includes(l.id)).map((l) => l.id)
}

/** Les revues tranchées qui ont changé le budget du projet, dans l'ordre : sert à la provenance de « Déjà validé » (« Porte A + Porte B »), vide : « repris de la fiche ». */
export const revuesDuBudget = (i: Pick<Initiative, 'revues'>): readonly RevueEngagement[] =>
  i.revues.filter((r) => r.instantane?.volet != null && !memeLigne(r.instantane.volet.apres, r.instantane.volet.avant))

// --- « Validé en partie » et traduction du choix en issue (§ 8.4, RG-REV-39) ---

export const CHOIX_DECISION = ['valide', 'valide_en_partie', 'refuse', 'suspendu', 'arrete', 'ajourne'] as const
export type ChoixDecision = (typeof CHOIX_DECISION)[number]

const ISSUE_PAR_CHOIX: Readonly<Record<TypeRevue, Partial<Record<ChoixDecision, IssueRevue>>>> = {
  a: { valide: 'go', valide_en_partie: 'go_partiel', refuse: 'no_go', ajourne: 'ajourne' },
  b: { valide: 'go', valide_en_partie: 'go_partiel', refuse: 'no_go', ajourne: 'ajourne' },
  intermediaire: { valide: 'confirme', valide_en_partie: 'reduit', refuse: 'refuse', suspendu: 'suspendu', arrete: 'arrete' },
}

/**
 * Traduit le choix à l'écran en issue (§ 8.4) : Validé → go ou confirmé, Validé en partie → go_partiel ou réduit, Refusé → no_go ou refusé, Suspendu et Arrêté → revue intermédiaire,
 * Ajourner → portes seulement. Case « avec réserves » sous « Validé » : go_reserves (portes). Un choix sans issue pour le type : `choix_hors_type`.
 */
export const issueDepuisChoix = (type: TypeRevue, choix: ChoixDecision, avecReserves = false): Result<IssueRevue, ErreurMetier> => {
  const issue = ISSUE_PAR_CHOIX[type][choix]
  if (issue === undefined) return err(refusRevue('choix_hors_type', undefined, choix))
  if (!avecReserves) return ok(issue)
  return choix === 'valide' && type !== 'intermediaire' ? ok('go_reserves') : err(refusRevue('reserves_hors_porte', undefined, choix))
}

/**
 * RG-REV-39 : « Validé en partie » (go_partiel, réduit) exige un montant accordé **strictement inférieur** à la demande, ou une durée plus courte (`partiel_sans_ecart`) ;
 * « Validé » avec un montant accordé plus bas est refusé (`valide_montant_reduit` : choisir Validé en partie) ; l'accordé ne dépasse jamais la demande
 * (`accorde_superieur_demande`). Une dimension non précisée (nulle) vaut la demande. Les autres issues n'accordent rien : sans objet.
 */
export const refusAccorde = (issue: IssueRevue, demande: LigneVolet, accorde: LigneVolet): ErreurMetier | null => {
  if (!ECRIVANTES.includes(issue)) return null
  const montant = accorde.montant ?? demande.montant
  const duree = accorde.dureeTrimestres ?? demande.dureeTrimestres
  const plusHaut = (a: number | null, d: number | null): boolean => a !== null && d !== null && a > d
  const plusBas = (a: number | null, d: number | null): boolean => a !== null && d !== null && a < d
  if (plusHaut(montant, demande.montant) || plusHaut(duree, demande.dureeTrimestres)) return refusRevue('accorde_superieur_demande')
  const reduit = plusBas(montant, demande.montant) || plusBas(duree, demande.dureeTrimestres)
  if (issue === 'go_partiel' || issue === 'reduit') return reduit ? null : refusRevue('partiel_sans_ecart')
  return reduit ? refusRevue('valide_montant_reduit') : null
}

// --- Demande reprise du chiffrage (UX-E32-F04, LLD assistant-d-abord § 3.3) ---

/** Ce que le serveur propose pour la demande d'une revue : total et écart (montant, durée), et la mention « chiffrage de toute l'initiative, à ajuster » pour des lots. */
export type DemandeProposee = {
  readonly total: LigneVolet
  readonly ecart: LigneVolet
  readonly mention: 'chiffrage_initiative' | 'chiffrage_lots' | null
}

/**
 * La demande préremplie depuis le chiffrage de l'initiative, jamais saisie : porte A, aucune ; porte B, le coût demandé (accompagnement compris) et la taille de
 * l'initiative ; revue intermédiaire, le coût demandé **seulement s'il dépasse** le déjà validé. L'écart = total − déjà validé (`syntheseCourante` : ce qui a été
 * réellement accordé, 0 sinon, Q2). Pour des lots, le chiffrage est celui de toute l'initiative (Q4) : la mention le dit. Nulle sans l'extension Budget ou sans chiffrage.
 * Pure : le résultat n'est qu'une proposition, rien n'existe pour le serveur tant que la demande n'est pas enregistrée (RG-REV-26 inchangée).
 */
export const demandeDepuisChiffrage = (i: Initiative, revue: Pick<RevueEngagement, 'type' | 'perimetre'>, contexte: ContexteMontants | null, valide: SyntheseRevue): DemandeProposee | null => {
  if (revue.type === 'a' || contexte === null) return null
  const montant = Math.round(coutTotalDemande(i, contexte.accompagnementExternePct, transversesEnPlusPct(i, contexte)))
  if (montant <= 0) return null
  const dejaMontant = valide.montant ?? 0
  if (revue.type === 'intermediaire' && montant <= dejaMontant) return null
  const duree = i.dureeTrimestres
  return {
    total: { montant, dureeTrimestres: duree },
    // La durée de l'initiative est déjà celle du chiffrage : l'écart de durée est nul (la base de `construireBudget` et de l'effet est `i.dureeTrimestres`).
    ecart: { montant: montant - dejaMontant, dureeTrimestres: duree === null ? null : 0 },
    mention: revue.perimetre.portee === 'lots' ? 'chiffrage_lots' : null,
  }
}
