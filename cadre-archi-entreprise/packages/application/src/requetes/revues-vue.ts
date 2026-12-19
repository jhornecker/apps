import {
  axesValeurManquants,   InstanceId, alertesRevues, attendusDeriveRevue, attendusEvalues, budgetAChange, contexteMontants, demandeDepuisChiffrage, err, etatRevueEngagement, forcageApplicable, issuePermiseRevue, lotsCouverts, lotsHorsDemande,
  maturiteChiffrageRevues, natureRevue, ok, refusFranchissementRevue, revueTranchee, scoreRevue, seanceConvient, syntheseCourante, voletBudget,
  ISSUES_PAR_TYPE, ATTENDUS_FORCABLES,
  type AlerteRevueCode, type AvisArchitecture, type BudgetProposeRevue, type ContexteMontants, type Decision, type DecisionId, type EtatRevueEngagement, type Initiative, type IniId,
  type InstantaneRevue, type ReouvertureRevue, type Instance, type IssueRevue, type LotIniId, type MaturiteChiffrage, type MotifDemandeRevue, type NatureDemande, type ParametrageValidation, type PerimetreRevue, type Result,
  type RevueEngagement, type RevueIniId, type ScoreRevue, type StatutAttendu, type SyntheseRevue, type TypeInstance, type TypeRevue, type ValidationInitiative, type VoletBudget, type DateIso, type DemandeProposee,
} from '@cadre/domaine'
import { attendusDeLaRevue, contexteAttendusRevue, instanceDeRevue, libelleDeType, peutAgirSurRevues } from '../commandes/revues-commun.ts'
import { parametrageValidation } from '../commandes/validation.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, typeInstancePermis } from '../extensions.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import { joursEntre, tous, tousVisibles } from './commun.ts'
import { exerciceParDefaut } from './exercice.ts'
import { exerciceCalcul } from './tjm-exercice.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

// Vue des revues d'engagement d'une initiative (UX-E21-R4, LLD § 5.1, 8.3, 8.6 et 8.7) : tout est calculé par le serveur, le front n'écrit aucune règle. Les montants sont absents
// (nuls) quand le budget n'est pas visible (extension Budget inactive, § 2.10). Lecture de l'index seulement.

/** Un geste de la revue : permis, ou refusé avec sa raison (code neutre). */
export type GesteRevue = { readonly permis: boolean; readonly raison: string | null }
const PERMIS: GesteRevue = { permis: true, raison: null }
const refus = (raison: string): GesteRevue => ({ permis: false, raison })

/** Charge d'une séance : points inscrits, minutes qu'ils occupent (somme des `dureeMin`) et durée de la séance. */
export type ChargeSeance = { readonly points: number; readonly minutes: number; readonly dureeMin: number }
export type SeancePossibleVue = SeanceVue & { readonly charge: ChargeSeance }
export type SeanceVue = { readonly id: InstanceId; readonly typeInstance: TypeInstance; readonly date: DateIso; readonly statut: Instance['statut']; readonly jours: number | null }
export type LotVue = { readonly id: LotIniId; readonly titre: string }
export type PerimetreVue = { readonly portee: PerimetreRevue['portee']; readonly lots: readonly LotVue[] }

/** Ce que l'attendu affiche à côté de son statut : la maturité du chiffrage, l'avis de la Design Authority, ou l'écart demandé. */
export type IndicationAttendu =
  | { readonly code: 'maturite'; readonly maturite: MaturiteChiffrage }
  | { readonly code: 'avis'; readonly avis: AvisArchitecture | null; readonly seance: SeanceVue | null }
  | { readonly code: 'ecart'; readonly montant: number | null; readonly dureeTrimestres: number | null }
  | { readonly code: 'inchange' }

export type AttenduRevueVue = {
  readonly code: string
  readonly statut: StatutAttendu
  /** Calculé par le code : non déclarable. */
  readonly auto: boolean
  readonly force: boolean
  readonly note: string | null
  readonly indication: IndicationAttendu | null
  /** Forçage possible maintenant (RG-REV-23) : un geste, avec sa raison quand il est refusé. */
  readonly forcer: GesteRevue | null
}

export type AvisPrealable = {
  readonly seance: SeanceVue | null
  readonly etat: 'a_demander' | 'demande' | 'favorable' | 'reserves' | 'defavorable'
  /** Séance de la Design Authority avant ou après celle de la revue (RG-REV-19) ; nulle si l'une des deux manque. */
  readonly position: 'avant' | 'apres' | null
  readonly decision: DecisionId | null
  /** Séances de la Design Authority proposées au moment de la demande (à venir, ouvertes) ; la séance de la demande en cours figure toujours. */
  readonly seancesPossibles: readonly SeancePossibleVue[]
}

export type BudgetProposeVue = BudgetProposeRevue & { readonly budgetChangeDepuis: boolean }

export type GestesRevue = {
  readonly modifier: GesteRevue
  readonly changerSeance: GesteRevue
  readonly retirer: GesteRevue
  readonly demanderAvis: GesteRevue
  /** « Préparer le dossier » (R5) : revue non tranchée, architecte ou porteur de l'initiative. */
  readonly preparerDossier: GesteRevue
  readonly proposerDecision: GesteRevue
  /** « Rouvrir » (UX-E35 § 4.7) : revue tranchée par une décision rendue, sans décision ouverte ; architecte ou décideur. */
  readonly rouvrir: GesteRevue & { readonly decision: DecisionId | null }
  /** « Télécharger le dossier de choix » (UX-E35 § 4.6) : permis dès que la décision de la revue a un dossier présenté, tranchée ou non ; `decision` : celle dont on le télécharge. */
  readonly telechargerDossier: GesteRevue & { readonly decision: DecisionId | null }
  /** Une entrée par issue du type : proposable, ou refusée avec sa raison (valeur non déclarée, chiffre manquant…). */
  readonly issuesProposables: readonly { readonly issue: IssueRevue; readonly geste: GesteRevue; /** Axes de valeur sans note quand la raison est `valeur_non_declaree` : l'écran les nomme. */ readonly manque?: readonly string[] | undefined }[]
}

export type RevueVue = {
  readonly id: RevueIniId
  readonly type: TypeRevue
  /** Libellé du paramétrage (« Lancement ») ; les titres « Porte B » viennent des fichiers de langue. */
  readonly libelle: string
  readonly etat: EtatRevueEngagement
  readonly perimetre: PerimetreVue
  readonly motif: MotifDemandeRevue | null
  readonly precision: string | null
  readonly nature: NatureDemande
  readonly instance: TypeInstance
  readonly seance: SeanceVue | null
  /** Séance passée ou close : « régularisation » (RG-REV-05). */
  readonly regularisation: boolean
  readonly seancesPossibles: readonly SeancePossibleVue[]
  readonly attendus: readonly AttenduRevueVue[]
  readonly score: ScoreRevue
  readonly budgetPropose: BudgetProposeVue | null
  /** UX-E32-F04 : la demande reprise du chiffrage, tant que la demande n'est pas enregistrée (nulle sinon, ou sans montants visibles). */
  readonly demandeProposee: DemandeProposee | null
  readonly voletBudget: VoletBudget | null
  /** Lots ni couverts ni demandés (« hors de cette demande »). */
  readonly horsDemande: readonly LotVue[]
  readonly instantane: InstantaneRevue | null
  /** Historique des réouvertures (jamais retiré), la plus ancienne d'abord. */
  readonly reouvertures: readonly (Omit<ReouvertureRevue, 'instantane'> & { readonly instantane: InstantaneRevue | null })[]
  readonly issue: IssueRevue | null
  readonly trancheeLe: DateIso | null
  readonly decision: { readonly id: DecisionId; readonly statut: Decision['statut']; readonly titre: string } | null
  readonly avisPrealable: AvisPrealable
  readonly alertes: readonly AlerteRevueCode[]
  readonly gestes: GestesRevue
}

export type SituationRevues = {
  readonly code: ValidationInitiative
  readonly revueEnCours: RevueIniId | null
  readonly derniereRevue: { readonly id: RevueIniId; readonly type: TypeRevue; readonly issue: IssueRevue; readonly trancheeLe: DateIso } | null
  readonly nombreRevues: number
}
export type ProchaineAction = { readonly code: 'planifier_seance' | 'proposer_decision' | 'soumettre_decision' | 'rendre_decision'; readonly revue: RevueIniId; readonly decision: DecisionId | null }

export type RevuesVue = {
  readonly initiative: IniId
  readonly revues: readonly RevueVue[]
  readonly lotsCouverts: { readonly tous: boolean; readonly lots: readonly LotVue[] }
  readonly maturite: MaturiteChiffrage
  readonly situation: SituationRevues
  readonly prochaineAction: ProchaineAction | null
  /** Peut-on demander une revue ? (le geste « Demander une revue » de la fiche). */
  readonly preparer: GesteRevue
}

export const montantsVisibles = (deps: DepsPortefeuilles): boolean => budgetActif(deps)

export const sansMontantLigne = <T extends { readonly montant: number | null }>(l: T): T => ({ ...l, montant: null })

/** Retire tout montant d'un volet quand le budget n'est pas visible : il ne reste que la durée (§ 2.10). */
export const volet = (v: VoletBudget | null, visible: boolean): VoletBudget | null =>
  v === null || visible
    ? v
    : {
        ...v, avant: sansMontantLigne(v.avant), demande: { ...v.demande, ecart: sansMontantLigne(v.demande.ecart) }, apres: sansMontantLigne(v.apres),
        accorde: v.accorde === null ? null : { ...v.accorde, ecart: sansMontantLigne(v.accorde.ecart) },
      }

const instantaneVisible = (i: InstantaneRevue | null, visible: boolean): InstantaneRevue | null => (i === null || visible ? i : { ...i, volet: volet(i.volet, false) })

export const seanceVue = (s: Instance, aujourdhui: DateIso): SeanceVue => ({
  id: s.id, typeInstance: s.typeInstance, date: s.date, statut: s.statut, jours: s.date >= aujourdhui ? joursEntre(aujourdhui, s.date) : null,
})

const lotsVue = (i: Pick<Initiative, 'lots'>, ids: readonly LotIniId[]): LotVue[] => ids.map((id) => ({ id, titre: i.lots.find((l) => l.id === id)?.titre ?? id }))

export const perimetreVue = (i: Pick<Initiative, 'lots'>, p: PerimetreRevue): PerimetreVue => ({ portee: p.portee, lots: p.portee === 'lots' ? lotsVue(i, p.lots) : [] })

/** Synthèse du budget du projet : lue sur l'exercice par défaut quand l'extension Budget est active, sinon durée seule. */
export const syntheseLue = async (deps: DepsPortefeuilles, i: Initiative): Promise<{ readonly contexte: ContexteMontants | null; readonly synthese: SyntheseRevue }> => {
  if (!budgetActif(deps)) return { contexte: null, synthese: syntheseCourante(i, null) }
  const exercice = exerciceParDefaut(await tousVisibles(deps, 'exercice'))
  const contexte = exercice === undefined ? null : contexteMontants(await exerciceCalcul(deps, exercice), i.portefeuille, i.equipe)
  return { contexte, synthese: syntheseCourante(i, contexte) }
}

type Donnees = {
  readonly deps: DepsPortefeuilles
  readonly ini: Initiative
  readonly u: Utilisateur
  readonly param: ParametrageValidation
  readonly decisions: readonly Decision[]
  readonly seances: readonly Instance[]
  readonly synthese: SyntheseRevue
  readonly contexte: ContexteMontants | null
  readonly visible: boolean
  readonly aujourdhui: DateIso
}

const permisRole = (action: Action, u: Utilisateur): boolean => u.roles.some((r) => (PERMISSIONS[action] as readonly string[]).includes(r))
/** Geste d'écriture sur la revue : rôle de la matrice, puis architecte ou porteur de l'initiative (le use case revalide). */
const gesteRole = (action: Action, d: Pick<Donnees, 'u' | 'ini'>): GesteRevue => (permisRole(action, d.u) && peutAgirSurRevues(d.ini, d.u) ? PERMIS : refus('role'))

const decisionsDe = (d: Donnees, revue: RevueIniId): readonly Decision[] => d.decisions.filter((x) => x.liens.some((l) => l.type === 'franchit' && l.revue === revue))
const avisDe = (d: Donnees, revue: RevueIniId): readonly Decision[] => d.decisions.filter((x) => x.typeDecision === 'avis_architecture' && x.liens.some((l) => l.type === 'avis_sur' && l.revue === revue))

const seanceDe = (d: Donnees, id: InstanceId | null): SeanceVue | null => {
  const s = id === null ? undefined : d.seances.find((x) => x.id === id)
  return s === undefined ? null : seanceVue(s, d.aujourdhui)
}

/** Séance de la décision d'avis (lien `inscrit_a`) : sa date dit si l'avis vient avant ou après la revue. */
const seanceDeDecision = (d: Donnees, decision: Decision): SeanceVue | null => {
  const l = decision.liens.find((x) => x.type === 'inscrit_a')
  const id = InstanceId.safeParse(l?.cible)
  return id.success ? seanceDe(d, id.data) : null
}

const avisPrealable = (d: Donnees, revue: RevueEngagement, seance: SeanceVue | null): AvisPrealable => {
  const decision = revue.avisArchi === null ? undefined : d.decisions.find((x) => x.id === revue.avisArchi)
  const ouverte = avisDe(d, revue.id).find((x) => x.statut === 'brouillon' || x.statut === 'soumise')
  const source = decision ?? ouverte
  const seanceAvis = source === undefined ? null : seanceDeDecision(d, source)
  const etat: AvisPrealable['etat'] = revue.avis === 'favorable' ? 'favorable' : revue.avis === 'avec_reserves' ? 'reserves' : revue.avis === 'defavorable' ? 'defavorable' : ouverte === undefined ? 'a_demander' : 'demande'
  const position = seance === null || seanceAvis === null ? null : seanceAvis.date > seance.date ? 'apres' : 'avant'
  const typeAvis: TypeInstance = typeInstancePermis(d.deps, 'revue_architecture').ok ? 'revue_architecture' : 'comite_dsi'
  const possibles = d.seances
    .filter((s) => ((s.statut === 'planifiee' || s.statut === 'ordre_du_jour_valide') && s.date >= d.aujourdhui) || s.id === seanceAvis?.id)
    .filter((s) => seanceConvient({ typeDecision: 'avis_architecture', typeInstance: typeAvis, portefeuille: d.ini.portefeuille }, s))
    .toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1))
    .map((s) => ({ ...seanceVue(s, d.aujourdhui), charge: chargeDe(d, s) }))
  return { seance: seanceAvis, etat, position, decision: revue.avisArchi ?? ouverte?.id ?? null, seancesPossibles: possibles }
}

/** Séances proposées pour la revue (§ 8.6) : à venir, planifiées, qui conviennent (type d'instance, portefeuille) ; la séance courante figure toujours, même passée. */
const chargeDe = (d: Donnees, s: Instance): ChargeSeance => {
  const liens = d.decisions.flatMap((x) => x.liens.filter((l) => l.type === 'inscrit_a' && l.cible === s.id))
  return { points: liens.length, minutes: liens.reduce((n, l) => n + (l.type === 'inscrit_a' ? l.dureeMin ?? 0 : 0), 0), dureeMin: s.dureeMin }
}
const seancesPossibles = (d: Donnees, revue: RevueEngagement): readonly SeancePossibleVue[] => {
  const typeInstance = instanceDeRevue(d.param, revue)
  const convient = d.seances
    .filter((s) => ((s.statut === 'planifiee' || s.statut === 'ordre_du_jour_valide') && s.date >= d.aujourdhui) || s.id === revue.seance)
    .filter((s) => seanceConvient({ typeDecision: 'porte', typeInstance, portefeuille: d.ini.portefeuille }, s))
  return convient.toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1)).map((s) => ({ ...seanceVue(s, d.aujourdhui), charge: chargeDe(d, s) }))
}

const indication = (d: Donnees, revue: RevueEngagement, code: string, av: AvisPrealable): IndicationAttendu | null => {
  if (code === 'macro_chiffrage' || code === 'chiffrage_ferme') return { code: 'maturite', maturite: maturiteChiffrageRevues(d.ini) }
  if (code === 'archi_simple' || code === 'hld' || code === 'analyse_secu') return { code: 'avis', avis: revue.avis, seance: av.seance }
  if (code === 'budget_propose') {
    const e = revue.budgetPropose?.ecart
    return e === undefined || ((e.montant ?? 0) === 0 && (e.dureeTrimestres ?? 0) === 0) ? { code: 'inchange' } : { code: 'ecart', montant: d.visible ? e.montant : null, dureeTrimestres: e.dureeTrimestres }
  }
  return null
}

const attendusVue = (d: Donnees, revue: RevueEngagement, av: AvisPrealable): readonly AttenduRevueVue[] => {
  const contexte = contexteAttendusRevue(d.deps, d.ini)
  const codes = attendusDeLaRevue(d.param, revue, d.ini)
  const instantane = revue.instantane
  const evalues = instantane === null ? attendusEvalues(d.ini, revue, codes, contexte) : null
  const derives = instantane === null ? attendusDeriveRevue(d.ini, revue, contexte) : null
  const role = permisRole('forcerAttendu', d.u)
  return codes.map((code): AttenduRevueVue => {
    const fige = instantane?.attendus.find((a) => a.code === code)
    const vivant = evalues?.find((a) => a.code === code)
    const statut = fige?.statut ?? vivant?.statut ?? 'non_demarre'
    const force = fige?.force ?? vivant?.force ?? false
    const forcable = (ATTENDUS_FORCABLES as readonly string[]).includes(code)
    let forcer: GesteRevue | null = null
    if (forcable) {
      if (!role) forcer = refus('role')
      else if (revueTranchee(revue)) forcer = refus('revue_tranchee')
      else forcer = derives?.[code] === 'partiel' && forcageApplicable(d.ini, revue, code) && !force ? PERMIS : refus('forcage_sans_cause')
    }
    return { code, statut, auto: fige?.auto ?? vivant?.auto ?? false, force, note: vivant?.note ?? revue.attendus.find((a) => a.code === code)?.note ?? null, indication: indication(d, revue, code, av), forcer }
  })
}

const gestesDe = (d: Donnees, revue: RevueEngagement, decisions: readonly Decision[]): GestesRevue => {
  const tranchee = revueTranchee(revue)
  const ouverte = decisions.find((x) => x.statut === 'brouillon' || x.statut === 'soumise')
  const role = (action: Action): GesteRevue => gesteRole(action, d)
  const sauf = (g: GesteRevue, raison: string | null): GesteRevue => (!g.permis || raison === null ? g : refus(raison))
  const proposer = sauf(role('proposerDecisionRevue'), tranchee ? 'revue_tranchee' : ouverte === undefined ? null : 'decision_ouverte')
  // Le dossier présenté est celui de la décision ouverte ; une porte rouverte garde celui de la décision en vigueur tant que la nouvelle n'en a pas.
  const avecDossier = [ouverte, decisions.find((x) => x.id === revue.decision)].find((x) => x?.document != null)
  const issues = ISSUES_PAR_TYPE[revue.type].filter((i) => issuePermiseRevue(d.param, revue.type, i))
  return {
    modifier: sauf(role('modifierRevue'), tranchee ? 'revue_tranchee' : decisions.some((x) => x.statut === 'soumise') ? 'decision_soumise' : null),
    changerSeance: sauf(role('modifierRevue'), tranchee ? 'revue_tranchee' : null),
    retirer: sauf(role('retirerRevue'), tranchee ? 'revue_tranchee' : ouverte === undefined ? null : 'decision_ouverte'),
    demanderAvis: sauf(role('demanderAvisArchitectureRevue'), avisDe(d, revue.id).some((x) => x.statut === 'brouillon' || x.statut === 'soumise') ? 'avis_deja_demande' : null),
    preparerDossier: sauf(role('preparerDossierRevue'), tranchee ? 'revue_tranchee' : null),
    proposerDecision: proposer,
    rouvrir: ((): GestesRevue['rouvrir'] => {
      const base = role('rouvrirPorte')
      const enVigueur = decisions.find((x) => x.id === revue.decision && x.statut === 'acceptee')
      const raison = !tranchee ? 'revue_non_tranchee' : ouverte !== undefined ? 'decision_ouverte' : enVigueur === undefined ? 'aucune_decision_en_vigueur' : null
      const g = sauf(base, raison)
      return { ...g, decision: enVigueur?.id ?? null }
    })(),
    telechargerDossier: avecDossier === undefined ? { ...refus('aucun_dossier'), decision: null } : { ...PERMIS, decision: avecDossier.id },
    issuesProposables: issues.map((issue) => {
      const r = refusFranchissementRevue(d.ini, revue, issue, { budgetActif: d.visible, budgetIssue: { montant: null, dureeTrimestres: null } })
      // « réduit » et « suspendu » demandent leur budget à la proposition : ce n'est pas un refus de l'issue, le geste le saisit.
      const bloquant = r === 'budget_issue_manquant' ? null : r
      const geste = bloquant === null ? proposer : proposer.permis ? refus(bloquant) : proposer
      return geste.raison === 'valeur_non_declaree' ? { issue, geste, manque: axesValeurManquants(d.ini.wsjf) } : { issue, geste }
    }),
  }
}

const revueVue = (d: Donnees, revue: RevueEngagement, alertes: readonly AlerteRevueCode[]): RevueVue => {
  const decisions = decisionsDe(d, revue.id)
  const decision = decisions.find((x) => x.statut === 'brouillon' || x.statut === 'soumise') ?? decisions.find((x) => x.id === revue.decision) ?? null
  const lienPropose = decision?.liens.find((l) => l.type === 'franchit' && l.revue === revue.id)
  const choix = lienPropose?.type === 'franchit' && lienPropose.issue !== null ? { issue: lienPropose.issue, montant: lienPropose.montant ?? null, dureeTrimestres: lienPropose.dureeTrimestres ?? null } : undefined
  const seance = seanceDe(d, revue.seance)
  const av = avisPrealable(d, revue, seance)
  const score = scoreRevue(d.ini, revue, attendusDeLaRevue(d.param, revue, d.ini), contexteAttendusRevue(d.deps, d.ini))
  const demande = revue.budgetPropose
  return {
    id: revue.id, type: revue.type, libelle: libelleDeType(d.param, revue.type), etat: etatRevueEngagement(revue), perimetre: perimetreVue(d.ini, revue.perimetre), motif: revue.motif, precision: revue.precision,
    nature: natureRevue(revue), instance: instanceDeRevue(d.param, revue), seance,
    regularisation: seance !== null && !revueTranchee(revue) && (seance.statut === 'close' || seance.jours === null),
    seancesPossibles: seancesPossibles(d, revue), attendus: attendusVue(d, revue, av), score,
    budgetPropose: demande === null ? null : { trace: demande.trace, avantVu: d.visible ? demande.avantVu : sansMontantLigne(demande.avantVu), ecart: d.visible ? demande.ecart : sansMontantLigne(demande.ecart), budgetChangeDepuis: d.visible && budgetAChange(revue, d.synthese) },
    demandeProposee: d.visible && demande === null && !revueTranchee(revue) ? demandeDepuisChiffrage(d.ini, revue, d.contexte, d.synthese) : null,
    voletBudget: volet(voletBudget(revue, d.synthese, choix), d.visible),
    horsDemande: lotsVue(d.ini, lotsHorsDemande(d.ini, revue.perimetre)),
    instantane: instantaneVisible(revue.instantane, d.visible), reouvertures: revue.reouvertures.map((r) => ({ ...r, instantane: instantaneVisible(r.instantane, d.visible) })), issue: revue.issue, trancheeLe: revue.trancheeLe,
    decision: decision === null ? null : { id: decision.id, statut: decision.statut, titre: decision.titre },
    avisPrealable: av, alertes, gestes: gestesDe(d, revue, decisions),
  }
}

const situation = (ini: Initiative): SituationRevues => {
  const tranchees = ini.revues.filter(revueTranchee).toSorted((a, b) => ((a.trancheeLe ?? '') < (b.trancheeLe ?? '') ? -1 : 1))
  const derniere = tranchees.at(-1)
  return {
    code: ini.validation, revueEnCours: ini.revues.find((r) => !revueTranchee(r))?.id ?? null, nombreRevues: ini.revues.length,
    derniereRevue: derniere?.issue == null || derniere.trancheeLe === null ? null : { id: derniere.id, type: derniere.type, issue: derniere.issue, trancheeLe: derniere.trancheeLe },
  }
}

/** Prochaine action de la frise : seulement pour une revue ouverte (rien n'est imposé, D17) ; la décision soumise se rend, la brouillon se soumet, sinon on propose ou on planifie. */
const prochaineAction = (vues: readonly RevueVue[]): ProchaineAction | null => {
  const ouverte = vues.find((v) => v.issue === null)
  if (ouverte === undefined) return null
  const dec = ouverte.decision
  if (dec?.statut === 'soumise') return { code: 'rendre_decision', revue: ouverte.id, decision: dec.id }
  if (dec?.statut === 'brouillon') return { code: 'soumettre_decision', revue: ouverte.id, decision: dec.id }
  return { code: ouverte.seance === null ? 'planifier_seance' : 'proposer_decision', revue: ouverte.id, decision: null }
}

/** Construit la vue des revues d'une initiative déjà lue (partagée par `lireRevues`, `lireValidation` et `lireDecisionRevue`). */
export const revuesDe = async (deps: DepsPortefeuilles, ini: Initiative, u: Utilisateur): Promise<RevuesVue> => {
  const param = await parametrageValidation(deps)
  const aujourdhui = deps.horloge.aujourdhui()
  const decisions = await tousVisibles(deps, 'decision')
  const seances = await tous(deps.index, 'instance')
  const { synthese, contexte } = await syntheseLue(deps, ini)
  const d: Donnees = { deps, ini, u, param, decisions, seances, synthese, contexte, visible: montantsVisibles(deps), aujourdhui }
  const alertes = alertesRevues(ini, {
    dateSeanceRevue: Object.fromEntries(ini.revues.flatMap((r) => { const s = seanceDe(d, r.seance); return s === null ? [] : [[r.id, s.date] as const] })),
    dateSeanceAvis: Object.fromEntries(ini.revues.flatMap((r) => { const dec = decisions.find((x) => x.id === r.avisArchi); const s = dec === undefined ? null : seanceDeDecision(d, dec); return s === null ? [] : [[r.id, s.date] as const] })),
  })
  const vues = ini.revues.map((r) => revueVue(d, r, alertes.filter((a) => a.revue === r.id).map((a) => a.code)))
  const couverts = lotsCouverts(ini)
  return {
    initiative: ini.id, revues: vues, lotsCouverts: { tous: couverts.tous, lots: lotsVue(ini, couverts.lots) }, maturite: maturiteChiffrageRevues(ini),
    situation: situation(ini), prochaineAction: prochaineAction(vues),
    preparer: gesteRole('preparerRevue', { u, ini }),
  }
}

/** Revues d'une initiative (lecture ouverte à tout rôle reconnu) : frise, cartes de l'onglet Gouvernance, gestes calculés. */
export const lireRevues =
  (deps: DepsPortefeuilles) =>
  async (entree: { id: IniId }): Promise<Result<RevuesVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRevues', entree.id)
    if (!acces.ok) return acces
    const ini = await deps.index.lire(entree.id)
    if (ini?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.id })
    return ok(await revuesDe(deps, ini, acces.valeur))
  }

