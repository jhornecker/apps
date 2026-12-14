import type { DecisionId, LotIniId, RevueIniId } from './id.ts'
import type { TypeInstance } from './codes.ts'
import { instanceParDefaut, seanceConvient } from './decisions.ts'
import type { ErreurMetier, RaisonRefusRevue } from './erreur.ts'
import type { Instance } from './objets/instance.ts'
import type { Initiative } from './objets/initiative.ts'
import { issueDuType, issuePermiseRevue, type AvisArchitecture, type IssueRevue, type ParametrageValidation, type TypeRevue } from './parametrage-validation.ts'
import { err, ok, type Result } from './result.ts'
import type { PerimetreRevue, RevueEngagement } from './revues-engagement.ts'
import { lotsCouverts, lotEstCouvert, porteNonPassee, revueA, revueFranchie, revueTranchee } from './revues-lecture.ts'
import type { DateIso } from './temps.ts'
import { statutValeurDeclaree } from './validation.ts'

// Règles de gestion des revues d'engagement (UX-E21, LLD § 2.2) : RG-REV-01 à 05, 25, 26, 27, RG-VPB-06 et les alertes. Fonctions pures ;
// un refus est un `ErreurMetier` de code `revue_refusee` (`raison` neutre), jamais une exception.

export const refusRevue = (raison: RaisonRefusRevue, revue?: string, detail?: string): ErreurMetier => ({
  code: 'revue_refusee', raison, ...(revue === undefined ? {} : { revue }), ...(detail === undefined ? {} : { detail }),
})

type InitiativePreparation = Pick<Initiative, 'validation' | 'revues' | 'lots'>

/**
 * RG-REV-01 et RG-REV-03 : refus de préparer une revue du type, ou `null`. Une revue `a` et une revue `b` franchies au plus (`revue_deja_franchie`) ;
 * une seule revue non tranchée par type à la fois (`revue_non_tranchee_existante`), une A ou une B ajournée pouvant être suivie d'une nouvelle ;
 * une revue intermédiaire suppose l'initiative en réalisation ou suspendue (`revue_intermediaire_hors_realisation`), sans limite de nombre.
 */
export const refusPreparation = (i: InitiativePreparation, type: TypeRevue): ErreurMetier | null => {
  if (type === 'intermediaire' && i.validation !== 'en_realisation' && i.validation !== 'suspendue') return refusRevue('revue_intermediaire_hors_realisation')
  const duType = i.revues.filter((r) => r.type === type)
  if (type !== 'intermediaire' && duType.some(revueFranchie)) return refusRevue('revue_deja_franchie')
  const ouverte = duType.find((r) => !revueTranchee(r))
  return ouverte === undefined ? null : refusRevue('revue_non_tranchee_existante', ouverte.id)
}

/** Ce que l'on veut changer d'une revue : sa séance seule, ou autre chose (périmètre, motif, budget proposé), ou la retirer. */
export type GesteSurRevue = 'seance' | 'modifier' | 'retirer'

/**
 * RG-REV-04 : une revue tranchée ne se modifie plus (le rattachement d'un avis tardif passe par `rattacherAvis`) ; une revue dont une décision est
 * soumise ne se retire ni ne se modifie, sauf sa séance. `decisionSoumise` est lue par l'appelant (le lien `franchit` d'une décision brouillon ou soumise).
 */
export const refusModification = (revue: Pick<RevueEngagement, 'id' | 'issue'>, geste: GesteSurRevue, decisionSoumise: boolean): ErreurMetier | null => {
  if (revueTranchee(revue)) return refusRevue('revue_tranchee', revue.id)
  if (decisionSoumise && geste !== 'seance') return refusRevue('decision_soumise', revue.id)
  return null
}

/** RG-REV-04 : l'avis de la Design Authority rendu après la revue se rattache sans toucher à son instantané. */
export const rattacherAvis = (revue: RevueEngagement, effet: { readonly decision: DecisionId; readonly avis: AvisArchitecture }): RevueEngagement => ({ ...revue, avisArchi: effet.decision, avis: effet.avis })

type SeanceRevue = Pick<Instance, 'typeInstance' | 'portefeuille' | 'statut' | 'date'>

/**
 * RG-REV-05 : la séance choisie doit convenir (`seanceConvient` : même type d'instance que la revue, portefeuille compatible). Une séance passée ou close est
 * **acceptée** et signalée « régularisation » (reprise de l'historique). `instanceDuType` : l'instance du paramétrage du type, pour une revue sans instance propre.
 */
export const controlerSeance = (
  revue: Pick<RevueEngagement, 'id' | 'instance'>,
  seance: SeanceRevue,
  contexte: { readonly portefeuille: string | null; readonly instanceDuType: TypeInstance; readonly aujourdhui: DateIso },
): Result<{ readonly regularisation: boolean }, ErreurMetier> => {
  const typeInstance = revue.instance ?? contexte.instanceDuType ?? instanceParDefaut('porte')
  if (!seanceConvient({ typeDecision: 'porte', typeInstance, portefeuille: contexte.portefeuille }, seance)) return err(refusRevue('seance_ne_convient_pas', revue.id))
  return ok({ regularisation: seance.statut === 'close' || seance.date < contexte.aujourdhui })
}

/**
 * RG-REV-25 (D18) : un périmètre `lots` est refusé pour une revue `a` (`perimetre_lots_porte_a`) ; chaque lot existe dans l'initiative (`lot_inconnu`) et n'est
 * pas abandonné (`lot_abandonne`). Les doublons et le nombre (1 à 20) sont déjà refusés par le schéma.
 */
export const refusPerimetre = (i: Pick<Initiative, 'lots'>, type: TypeRevue, perimetre: PerimetreRevue): ErreurMetier | null => {
  if (perimetre.portee === 'initiative') return null
  if (type === 'a') return refusRevue('perimetre_lots_porte_a')
  for (const id of perimetre.lots) {
    const lot = i.lots.find((l) => l.id === id)
    if (lot === undefined) return refusRevue('lot_inconnu', undefined, id)
    if (lot.statut === 'abandonne') return refusRevue('lot_abandonne', undefined, id)
  }
  return null
}

/** L'issue existe pour le type (`issue_hors_type`) et le paramétrage du client la propose (`issue_non_parametree`). */
export const refusIssue = (parametrage: ParametrageValidation, type: TypeRevue, issue: IssueRevue): ErreurMetier | null => {
  if (!issueDuType(type, issue)) return refusRevue('issue_hors_type', undefined, issue)
  return issuePermiseRevue(parametrage, type, issue) ? null : refusRevue('issue_non_parametree', undefined, issue)
}

// --- Refus de franchissement : RG-VPB-06 et RG-REV-26 (exceptions nommées à RG-GAT-04) ---

export type RefusFranchissementRevue = 'valeur_non_declaree' | 'chiffre_manquant' | 'budget_issue_manquant' | 'partiel_sans_budget'

/** Le budget de l'issue (réduit, suspendu, ou montant accordé d'une porte) tel que posé par `proposerDecisionRevue`. */
export type BudgetIssue = { readonly montant: number | null; readonly dureeTrimestres: number | null }

/**
 * « On n'engage pas sans valeur » (RG-VPB-06) et « on n'engage pas sans chiffre » (RG-REV-26), les deux seules exceptions à RG-GAT-04. Pour une revue B, un
 * go, un go avec réserves ou un validé en partie est refusé sans valeur déclarée, puis sans durée proposée et, avec l'extension Budget, sans montant proposé
 * (`chiffre_manquant`). « Validé en partie » exige un montant demandé (`partiel_sans_budget`, porte A et B). Une issue « réduit » ou « suspendu » est refusée
 * sans le budget de l'issue (`budget_issue_manquant` : le montant avec Budget, sinon la durée). `null` : permis.
 */
export const refusFranchissementRevue = (
  i: Pick<Initiative, 'wsjf'>,
  revue: Pick<RevueEngagement, 'type' | 'budgetPropose'>,
  issue: IssueRevue,
  contexte: { readonly budgetActif: boolean; readonly budgetIssue?: BudgetIssue | null },
): RefusFranchissementRevue | null => {
  const franchit = issue === 'go' || issue === 'go_reserves' || issue === 'go_partiel'
  if (franchit && revue.type === 'b') {
    if (statutValeurDeclaree(i) !== 'fourni') return 'valeur_non_declaree'
    const ecart = revue.budgetPropose?.ecart
    if (ecart?.dureeTrimestres == null || (contexte.budgetActif && ecart.montant == null)) return 'chiffre_manquant'
  }
  if (issue === 'go_partiel' && revue.type !== 'intermediaire' && revue.budgetPropose?.ecart.montant == null) return 'partiel_sans_budget'
  if (issue === 'reduit' || issue === 'suspendu') {
    const b = contexte.budgetIssue
    const manque = contexte.budgetActif ? b?.montant == null : b?.dureeTrimestres == null
    if (manque) return 'budget_issue_manquant'
  }
  return null
}

// --- Alertes (jamais bloquantes, RG-GAT-04) ---

export const ALERTES_REVUE = ['revue_b_avant_a', 'avis_apres_revue', 'lot_hors_perimetre'] as const
export type AlerteRevueCode = (typeof ALERTES_REVUE)[number]
/** Toutes orange : aucune n'est bloquante. */
export const NIVEAU_ALERTE_REVUE: Readonly<Record<AlerteRevueCode, 'orange'>> = { revue_b_avant_a: 'orange', avis_apres_revue: 'orange', lot_hors_perimetre: 'orange' }

export type AlerteRevue = { readonly code: AlerteRevueCode; readonly revue: RevueIniId | null; readonly lot: LotIniId | null }

export type ContexteAlertesRevue = {
  /** Date de la séance de chaque revue et de la séance de l'avis rattaché, par revue ; absente : l'alerte `avis_apres_revue` n'est pas évaluée. */
  readonly dateSeanceRevue?: Readonly<Record<string, DateIso>>
  readonly dateSeanceAvis?: Readonly<Record<string, DateIso>>
}

/**
 * RG-REV-02 : une revue `b` préparée (non tranchée) alors que la porte A n'est ni franchie ni non passée : `revue_b_avant_a`, sur la revue.
 * RG-REV-19 : un avis de la Design Authority dont la séance est postérieure à celle de la revue : `avis_apres_revue`, sur la revue.
 * RG-REV-27 (Q11, D22) : un lot qui démarre (`en_cours`) hors des lots couverts : `lot_hors_perimetre`, sur le lot ; aucune alerte tant qu'il ne démarre pas.
 * Elle généralise l'ancienne `lot_en_cours_avant_porte_b`, qui reste servie par `alertesValidation` jusqu'à la bascule.
 */
export const alertesRevues = (i: Pick<Initiative, 'validation' | 'revues' | 'lots'>, contexte: ContexteAlertesRevue = {}): readonly AlerteRevue[] => {
  const alertes: AlerteRevue[] = []
  const a = revueA(i)
  const aOk = (a !== null && revueFranchie(a)) || porteNonPassee(i, 'a')
  for (const r of i.revues) {
    if (r.type === 'b' && !revueTranchee(r) && !aOk) alertes.push({ code: 'revue_b_avant_a', revue: r.id, lot: null })
    const revue = contexte.dateSeanceRevue?.[r.id]
    const avis = contexte.dateSeanceAvis?.[r.id]
    if (r.avisArchi !== null && revue !== undefined && avis !== undefined && avis > revue) alertes.push({ code: 'avis_apres_revue', revue: r.id, lot: null })
  }
  const couverts = lotsCouverts(i)
  for (const l of i.lots) if (l.statut === 'en_cours' && !lotEstCouvert(couverts, l.id)) alertes.push({ code: 'lot_hors_perimetre', revue: null, lot: l.id })
  return alertes
}
