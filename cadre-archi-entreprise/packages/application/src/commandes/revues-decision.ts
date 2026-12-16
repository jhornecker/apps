import {
  appliquerIssueRevue, CHOIX_DECISION, coutTotalAlloue, DecisionId, err, estPersonneDesignee, InstanceId, IniId, IssueRevue, issueDepuisChoix, OptionId, ok, personneDesignee, refusAccorde,
  refusBudgetRevue, refusFranchissementRevue, refusIssue, refusPerimetre, refusRevue, retenirOption, retranchable, revueTranchee, RevueIniId, scoreRevue, verifierTransition,
  type ContexteMontants, type Decision, type Objet, type Initiative, type Lien, type LigneVolet, type Result, type RevueEngagement,
} from '@cadre/domaine'
import { z } from 'zod'
import { budgetActif } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creerAvecId, ecrireObjet, enEcriture, noteAction, preparer, prochainId, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import {
  attendusParametres, contexteAttendusRevue, contexteBudgetRevue, decisionOuverteDe, decisionsDeRevue, libelleDeType, revueDeLInitiative, surInitiative, trouverRevue, type DepsRevues,
} from './revues-commun.ts'
import { evenementDecision, MOTIF_MAX } from './trace-decision.ts'
import { parametrageValidation } from './validation.ts'

// Proposer puis rendre la décision d'une revue d'engagement (UX-E21-R4, LLD § 2.4, 8.5 et 8.7). `proposerDecisionRevue` crée la décision `porte` en brouillon (titre parlant composé
// par le code, option `O1` = la demande du projet) ; `rendreDecisionRevue` l'accepte : tout est écrit par le code en une écriture de l'initiative puis de la décision.

const ECRIVANTES: readonly IssueRevue[] = ['go', 'go_reserves', 'go_partiel', 'confirme', 'reduit']
const TEXTE = z.string().trim().max(MOTIF_MAX).transform((t) => t.replaceAll(/\p{Cc}/gu, ' ').trim())

export const EntreeProposerDecisionRevue = z.strictObject({
  id: IniId.optional(),
  revue: RevueIniId,
  issue: IssueRevue.nullable().optional(),
  /** Montant accordé (écart) pour « validé en partie » et « réduit » ; budget total du projet pour « suspendu ». */
  montant: z.number().finite().nullable().optional(),
  dureeTrimestres: z.number().int().min(1).max(40).nullable().optional(),
  decideur: personneDesignee(200).optional(),
})
export type EntreeProposerDecisionRevue = z.input<typeof EntreeProposerDecisionRevue>

export const EntreeRendreDecisionRevue = z.strictObject({
  decision: DecisionId,
  optionRetenue: z.union([OptionId, z.literal('aucune')]),
  choix: z.enum(CHOIX_DECISION),
  avecReserves: z.boolean().optional(),
  /** Montant accordé (écart au budget avant) ; pour « suspendu », budget total du projet à la mise en pause. */
  montantAccorde: z.number().finite().nullable().optional(),
  dureeAccordee: z.number().int().min(1).max(40).nullable().optional(),
  motif: TEXTE.optional(),
  seance: InstanceId.optional(),
})
export type EntreeRendreDecisionRevue = z.input<typeof EntreeRendreDecisionRevue>

const invalide = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', e.issues[0]?.message ?? 'invalide')

const ligneNulle: LigneVolet = { montant: null, dureeTrimestres: null }

/** Corps de la décision : faits calculés par le code (jamais de saisie libre). */
const corpsRevue = (i: Initiative, revue: RevueEngagement, libelle: string, issue: IssueRevue | null, score: { fournis: number; total: number; pourcent: number }): string =>
  [
    `## ${libelle}`,
    '',
    `- Initiative : ${i.id} · ${i.titre}`,
    `- Revue : ${revue.id}`,
    `- Issue proposée : ${issue ?? "à fixer par l'instance"}`,
    `- Attendus fournis : ${String(score.fournis)} / ${String(score.total)} (${String(score.pourcent)} %, indicatif)`,
    revue.seance === null ? '- Séance : à planifier' : `- Séance : ${revue.seance}`,
    '',
    '## Décision demandée',
    '',
    `Trancher la revue ${revue.id} de l'initiative ${i.id}. Le score des attendus est indicatif : la décision reste celle de l'instance.`,
    '',
  ].join('\n')

/** Le montant de l'issue (accordé, ou budget total d'une suspension) est contrôlé par la règle d'ajustement (RG-AJU-01) : jamais découvert à l'acceptation. */
const refusMontantIssue = (i: Initiative, contexte: ContexteMontants | null, revue: string, issue: IssueRevue, montant: number | null) => {
  if (contexte === null || montant === null) return null
  if (issue === 'suspendu') return refusBudgetRevue(i, contexte, revue, montant - coutTotalAlloue(i, contexte.accompagnementExternePct))
  return ECRIVANTES.includes(issue) ? refusBudgetRevue(i, contexte, revue, montant) : null
}

/**
 * Propose de trancher une revue : crée une décision `porte` en **brouillon**, reliée à l'initiative par un lien `franchit { revue, issue, montant?, dureeTrimestres? }`, de l'instance du
 * paramétrage, avec le titre parlant composé par le code (« Porte B · Lancement · titre »), l'option `O1` (la demande du projet, recommandée) et un corps de faits. Rien n'avance :
 * le cycle de validation et le budget changent quand le décideur **rend** la décision. Refus : revue tranchée, décision déjà ouverte pour la revue, issue hors type ou non paramétrée,
 * valeur non déclarée (RG-VPB-06), chiffre manquant (RG-REV-26), budget de l'issue manquant (réduit, suspendu) ou refusé par la règle d'ajustement. Architecte seulement.
 */
export const proposerDecisionRevue =
  (deps: DepsRevues) =>
  async (entree: EntreeProposerDecisionRevue): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeProposerDecisionRevue.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const cible = revueDeLInitiative(e.revue, e.id)
    if (!cible.ok) return cible
    return surInitiative(deps, 'proposerDecisionRevue', cible.valeur.initiative, async (c) => {
      const i = c.initiative
      const trouvee = trouverRevue(i, cible.valeur.revue)
      if (!trouvee.ok) return trouvee
      const revue = trouvee.valeur
      if (revueTranchee(revue)) return err(refusRevue('revue_tranchee', revue.id))
      if (decisionOuverteDe(await decisionsDeRevue(deps, revue.id)) !== undefined) return err(validation('revue', 'decision_deja_proposee'))
      const issue = e.issue ?? null
      const montant = e.montant ?? null
      const duree = e.dureeTrimestres ?? null
      if (issue !== null) {
        const refusType = refusIssue(c.param, revue.type, issue)
        if (refusType !== null) return err(refusType)
        const refus = refusFranchissementRevue(i, revue, issue, { budgetActif: budgetActif(deps), budgetIssue: { montant, dureeTrimestres: duree } })
        if (refus !== null) return err(refusRevue(refus, revue.id))
        if (ECRIVANTES.includes(issue) && (montant !== null || duree !== null || issue === 'go_partiel' || issue === 'reduit')) {
          const accord = refusAccorde(issue, revue.budgetPropose?.ecart ?? ligneNulle, { montant, dureeTrimestres: duree })
          if (accord !== null) return err(accord)
        }
        if (montant !== null) {
          const contexte = await contexteBudgetRevue(deps, i)
          if (!contexte.ok) return contexte
          if (contexte.valeur === null) return err({ code: 'extension_inactive', extension: 'budget' })
          const ajustement = refusMontantIssue(i, contexte.valeur, revue.id, issue, montant)
          if (ajustement !== null) return err(ajustement)
        }
      }
      const auteur = c.utilisateur.id
      const aujourdhui = deps.horloge.aujourdhui()
      const libelle = libelleDeType(c.param, revue.type)
      const score = scoreRevue(i, revue, attendusParametres(c.param, revue.type), contexteAttendusRevue(deps, i))
      const seance = revue.seance === null ? undefined : await deps.depot.lire(revue.seance)
      const inscrite = seance?.ok === true && seance.valeur.type === 'instance' && seance.valeur.statut === 'planifiee'
      const franchit: Lien = {
        type: 'franchit', cible: i.id, revue: revue.id, issue,
        ...(montant === null ? {} : { montant }), ...(duree === null ? {} : { dureeTrimestres: duree }),
      }
      const idDecision = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(
        deps, idDecision,
        {
          id: idDecision, type: 'decision', typeDecision: 'porte', statut: 'brouillon', titre: `${libelle} · ${i.titre}`.slice(0, 200),
          decideur: e.decideur ?? null, typeInstance: revue.instance ?? (revue.type === 'intermediaire' ? c.param.revues.intermediaire.instance : c.param.portes[revue.type].instance),
          portefeuille: i.portefeuille, corps: corpsRevue(i, revue, libelle, issue, score),
          options: [{ id: 'O1', titre: 'Demande du projet', resume: '', recommandee: true, demande: null }], compteurOptions: 1,
          liens: [franchit, ...(inscrite && revue.seance !== null ? [{ type: 'inscrit_a' as const, cible: revue.seance, ordre: null, dureeMin: null, issue: null }] : [])],
          creeLe: aujourdhui, creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

/** Libellé court de la revue pour la note d'écriture (type et identifiant, composés par le code). */
const noteDeRevue = (revue: RevueEngagement): string => `${revue.type === 'intermediaire' ? 'Revue intermédiaire' : `Porte ${revue.type.toUpperCase()}`} ${revue.id}`

/** Séance où la décision est rendue : à l'ordre du jour validé ou démarrée, avec l'inscription de la décision sans issue (comme `deciderAdr`). */
const lireSeance = async (deps: DepsEcriture, decision: Decision, seance: z.output<typeof InstanceId> | undefined): Promise<Result<{ inscription: Extract<Lien, { type: 'inscrit_a' }> | undefined }, ErreurCommande>> => {
  if (seance === undefined) return ok({ inscription: undefined })
  const lue = await charger(deps.depot, seance, 'instance')
  if (!lue.ok) return lue
  // UX-E35 § 4.8 : séance démarrée (`tenue`) acceptée comme pour `rendreDecision` et `deciderAdr`.
  if (lue.valeur.statut !== 'ordre_du_jour_valide' && lue.valeur.statut !== 'tenue') return err({ code: 'etat_incompatible', id: lue.valeur.id, statut: lue.valeur.statut })
  const inscription = decision.liens.find((l): l is Extract<Lien, { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.cible === seance)
  if (inscription === undefined) return err({ code: 'objet_introuvable', id: seance })
  if (inscription.issue !== null) return err({ code: 'etat_incompatible', id: decision.id, statut: inscription.issue })
  return ok({ inscription })
}

/**
 * Rend la décision d'une revue (remplace `deciderAdr` + `issuePorte` pour les décisions de revue) : l'option retenue remplace le périmètre et la demande de la revue, l'issue (tirée du
 * choix à l'écran) est appliquée par `appliquerIssueRevue` (cycle de validation, budget par la règle d'ajustement, durée, instantané figé), la décision passe `acceptee`. Tout est
 * validé avant la première écriture ; la décision est écrite d'abord, puis l'initiative. Refus : rôle (décideur), décision non soumise, option inconnue ou absente
 * (`option_requise`), motif manquant sauf « Validé » en totalité, RG-REV-39, RG-REV-26, RG-VPB-06, `budget_non_visible` (un montant sans l'extension Budget), `ajustement_impossible`.
 */
export const rendreDecisionRevue =
  (deps: DepsEcriture) =>
  async (entree: EntreeRendreDecisionRevue): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeRendreDecisionRevue.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const acces = autoriser(deps, 'rendreDecisionRevue', e.decision)
    if (!acces.ok) return acces
    const decideur = acces.valeur.id
    if ((e.motif ?? '').length > MOTIF_MAX) return err(validation('motif', 'trop_long'))
    return enEcriture(async () => {
      const lue = await charger(deps.depot, e.decision, 'decision')
      if (!lue.ok) return lue
      const decision = lue.valeur
      const franchit = decision.liens.find((l): l is Extract<Lien, { type: 'franchit' }> => l.type === 'franchit' && l.revue !== undefined)
      if (decision.typeDecision !== 'porte' || franchit?.revue === undefined) return err(validation('decision', 'decision_sans_revue'))
      // Le décideur rend ; l'animateur de la séance rend au nom du décideur, dans cette séance seulement (comme `rendreDecision`).
      let pour: Decision['decideur'] = null
      if (!acces.valeur.roles.includes('decideur')) {
        if (e.seance === undefined) return err({ code: 'non_autorise', usecase: 'rendreDecisionRevue' })
        const s = await charger(deps.depot, e.seance, 'instance')
        if (!s.ok) return s
        const u = acces.valeur
        if (!estPersonneDesignee(s.valeur.animateur ?? s.valeur.creePar, u.id, u.idAnnuaire)) return err({ code: 'non_autorise', usecase: 'rendreDecisionRevue' })
        pour = decision.decideur
      }
      if (decision.statut !== 'soumise') return err({ code: 'etat_incompatible', id: decision.id, statut: decision.statut })
      const ini = await charger(deps.depot, franchit.cible, 'initiative')
      if (!ini.ok) return ini
      const final = refuserSiFinal(ini.valeur, ['cloturee', 'abandonnee'])
      if (!final.ok) return final
      const trouvee = trouverRevue(ini.valeur, franchit.revue)
      if (!trouvee.ok) return trouvee
      const revue = trouvee.valeur
      // Réouverture (UX-E35 § 2.4) : une revue tranchée ne l'est de nouveau que par la décision qui remplace celle qui l'a tranchée.
      const remplace = decision.liens.find((l): l is Extract<Lien, { type: 'remplace' }> => l.type === 'remplace')?.cible
      const ancienneId = remplace === undefined ? null : DecisionId.safeParse(remplace).data ?? null
      if (revueTranchee(revue) && !retranchable(revue, ancienneId)) return err(refusRevue('revue_tranchee', revue.id))
      let ancienne: Decision | null = null
      if (ancienneId !== null && revueTranchee(revue)) {
        const lueAncienne = await charger(deps.depot, ancienneId, 'decision')
        if (!lueAncienne.ok) return lueAncienne
        ancienne = lueAncienne.valeur
      }
      const param = await parametrageValidation(deps)

      // Option retenue (RG-REV-40) puis issue du choix (§ 8.4).
      const option = e.optionRetenue === 'aucune' ? 'aucune' : decision.options.find((o) => o.id === e.optionRetenue)
      if (option === undefined) return err(validation('optionRetenue', 'option_inconnue'))
      if (option === 'aucune' && !(['refuse', 'ajourne', 'arrete'] as const).some((x) => x === e.choix)) return err(validation('optionRetenue', 'option_requise'))
      const issue = issueDepuisChoix(revue.type, e.choix, e.avecReserves ?? false)
      if (!issue.ok) return issue
      const refusType = refusIssue(param, revue.type, issue.valeur)
      if (refusType !== null) return err(refusType)
      const retenue = retenirOption(revue, option)
      if (!retenue.ok) return retenue
      const demande = retenue.valeur
      const refusPerim = refusPerimetre(ini.valeur, demande.type, demande.perimetre)
      if (refusPerim !== null) return err(refusPerim)

      // Motif : facultatif seulement pour un « Validé » en totalité (D34).
      const enTotalite = e.choix === 'valide' && e.avecReserves !== true
      const motif = (e.motif ?? '').trim()
      if (!enTotalite && motif === '') return err(validation('motif', 'motif_requis'))

      // Montants : accordé, budget de l'issue, visibilité du budget (T7), règle d'ajustement.
      const montant = e.montantAccorde ?? null
      const duree = e.dureeAccordee ?? null
      const ecartDemande = demande.budgetPropose?.ecart ?? ligneNulle
      const avecMontant = (ECRIVANTES.includes(issue.valeur) && (ecartDemande.montant !== null || montant !== null)) || (issue.valeur === 'suspendu' && montant !== null)
      if (avecMontant && !budgetActif(deps)) return err(validation('montantAccorde', 'budget_non_visible'))
      const refus = refusFranchissementRevue(ini.valeur, demande, issue.valeur, { budgetActif: budgetActif(deps), budgetIssue: { montant, dureeTrimestres: duree } })
      if (refus !== null) return err(refusRevue(refus, revue.id))
      const accord = refusAccorde(issue.valeur, ecartDemande, { montant, dureeTrimestres: duree })
      if (accord !== null) return err(accord)
      const contexte = await contexteBudgetRevue(deps, ini.valeur)
      if (!contexte.ok && avecMontant) return contexte
      const budget = contexte.ok ? contexte.valeur : null
      if (avecMontant && budget !== null) {
        const ajustement = refusMontantIssue(ini.valeur, budget, revue.id, issue.valeur, montant ?? ecartDemande.montant)
        if (ajustement !== null) return err(ajustement)
      }
      const seance = await lireSeance(deps, decision, e.seance)
      if (!seance.ok) return seance
      const passage = verifierTransition('decision', decision.statut, 'acceptee')
      if (!passage.ok) return passage

      // Effet sur l'initiative : la revue prend la demande de l'option retenue, puis l'issue est appliquée (instantané compris).
      const avecOption: Initiative = { ...ini.valeur, revues: ini.valeur.revues.map((r) => (r.id === revue.id ? demande : r)) }
      const aujourdhui = deps.horloge.aujourdhui()
      const ouverture = decision.trace.find((x) => x.nature === 'transition' && x.de === 'brouillon' && x.vers === 'brouillon')
      const effet = appliquerIssueRevue(avecOption, revue.id, {
        decision: decision.id, issue: issue.valeur, date: aujourdhui, montant, dureeTrimestres: duree, optionRetenue: e.optionRetenue, decideur: decision.decideur,
        ...(ancienne === null ? {} : { remplace: { decision: ancienne.id, le: ouverture?.date ?? aujourdhui, par: ouverture?.auteur ?? decideur, motif: ouverture?.motif ?? 'Réouverture' } }),
      }, { budget, attendus: contexteAttendusRevue(deps, avecOption), attendusParametres: attendusParametres(param, revue.type) })
      if (!effet.ok) return effet
      const initiative = await preparer(deps, effet.valeur.initiative, decideur)
      if (!initiative.ok) return initiative

      const note = motif === '' ? noteDeRevue(revue) : motif
      const liens: Lien[] = decision.liens.map((l) => {
        if (l === franchit) return { ...franchit, issue: issue.valeur, ...(montant === null ? {} : { montant }), ...(duree === null ? {} : { dureeTrimestres: duree }) }
        return seance.valeur.inscription !== undefined && l === seance.valeur.inscription ? { ...seance.valeur.inscription, issue: 'accepte' as const } : l
      })
      const decide = await preparer(deps, {
        ...decision, statut: 'acceptee', liens, optionRetenue: e.optionRetenue, dateDecision: aujourdhui, validePar: pour === null ? decideur : (typeof decision.decideur === 'string' ? decision.decideur : (decision.decideur?.annuaire ?? decideur)),
        trace: [...decision.trace, evenementDecision(decision, { date: aujourdhui, auteur: decideur }, { nature: 'issue', vers: 'acceptee', issue: 'accepte', revue: e.seance ?? null, motif: note, pour })],
      }, decideur)
      if (!decide.ok) return decide
      // LLD § 8.5 : l'initiative d'abord (le budget et la revue), puis la décision, puis la décision remplacée.
      // L'ancienne décision, en vigueur jusqu'ici, passe `remplacee` : écrite en dernier, pour ne jamais être remplacée par une décision qui n'existe pas.
      let remplacee: Objet | null = null
      if (ancienne !== null) {
        const passageAncienne = verifierTransition('decision', ancienne.statut, 'remplacee')
        if (!passageAncienne.ok) return passageAncienne
        const preparee = await preparer(deps, {
          ...ancienne, statut: 'remplacee',
          trace: [...ancienne.trace, evenementDecision(ancienne, { date: aujourdhui, auteur: decideur }, { nature: 'transition', vers: 'remplacee', motif: `Remplacée par ${decision.id}` })],
        }, decideur)
        if (!preparee.ok) return preparee
        remplacee = preparee.valeur
      }
      const ecritIni = await ecrireObjet(deps, initiative.valeur, decideur, noteAction('accepterDecision', { motif: noteDeRevue(revue) }))
      if (!ecritIni.ok) return ecritIni
      const ecrit = await ecrireObjet(deps, decide.valeur, decideur)
      if (!ecrit.ok) return ecrit
      if (remplacee !== null) {
        const ecritAncienne = await ecrireObjet(deps, remplacee, decideur)
        if (!ecritAncienne.ok) return ecritAncienne
      }
      return ok(ecrit.valeur as Decision)
    })
  }
