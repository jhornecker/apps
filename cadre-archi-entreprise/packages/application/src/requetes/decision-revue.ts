import {
  CHOIX_DECISION, DecisionId, demandeDeLOption, estPersonneDesignee, demandeDuProjet, err, formatDocument, issueDepuisChoix, issuePermiseRevue, lotsHorsDemande, ok, recommandationDifferente, revueTranchee, voletParOption,
  type ChoixDecision, type DemandeOption, type Decision, type DocumentDecision, type EcartBudgetDemande, type FormatDocument, type Initiative, type IssueRevue, type PersonneDesignee,
  type Result, type VoletBudget,
} from '@cadre/domaine'
import { peutAgirSurRevues, trouverRevue } from '../commandes/revues-commun.ts'
import { parametrageValidation } from '../commandes/validation.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles } from './commun.ts'
import { nomsDesDesignees, type NomsAffiches } from './noms.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import {
  montantsVisibles, perimetreVue, revuesDe, sansMontantLigne, syntheseLue, volet, type GesteRevue, type PerimetreVue, type RevueVue, type SeanceVue, type LotVue,
} from './revues-vue.ts'

// Lecture de la décision d'une revue (UX-E21-R4, LLD § 8.10) : tout ce que l'écran affiche est calculé ici (options avec leur volet, préremplissage, gestes, « à savoir avant de trancher »).
// Les montants sont absents (nuls) quand le budget n'est pas visible (§ 2.10). Aucune phrase : des codes neutres et des données, les textes viennent des fichiers de langue.

export const EntreeLireDecisionRevue = DecisionId
const PERMIS: GesteRevue = { permis: true, raison: null }
const refus = (raison: string): GesteRevue => ({ permis: false, raison })

export type DemandeVue = { readonly perimetre: PerimetreVue; readonly ecart: EcartBudgetDemande; readonly nature: RevueVue['nature'] }

export type OptionVue = {
  readonly id: string
  readonly titre: string
  readonly resume: string
  readonly recommandee: boolean
  /** Avant la décision : `proposee` ; après : `retenue` ou `ecartee` (calculé, rien n'est écrit sur l'option, § 8.5). */
  readonly etat: 'proposee' | 'retenue' | 'ecartee'
  readonly demande: DemandeVue
  readonly volet: VoletBudget | null
  readonly horsDemande: readonly LotVue[]
}

export type DocumentVue = DocumentDecision & { readonly format: FormatDocument }

export type SavoirAvantDeTrancher =
  | { readonly code: 'avis_manquant' }
  | { readonly code: 'avis_apres_revue'; readonly seance: SeanceVue | null }
  | { readonly code: 'avis_reserves' | 'avis_defavorable' }
  | { readonly code: 'budget_a_change' }
  | { readonly code: 'attendus_incomplets'; readonly fournis: number; readonly total: number }
  | { readonly code: 'recommandation_differente' }

export type ChoixVue = { readonly choix: ChoixDecision; readonly issue: IssueRevue | null; readonly geste: GesteRevue }

export type DecisionRevueVue = {
  readonly decision: { readonly id: DecisionId; readonly statut: Decision['statut']; readonly titre: string }
  readonly initiative: { readonly id: Initiative['id']; readonly titre: string }
  readonly revue: RevueVue
  readonly seance: SeanceVue | null
  /** Nul : « décideur à désigner » (LLD § 8.8). */
  readonly decideur: PersonneDesignee | null
  readonly noms: NomsAffiches
  readonly demande: DemandeVue
  readonly options: readonly OptionVue[]
  readonly optionRetenue: string | null
  readonly recommandationDifferente: boolean
  readonly document: DocumentVue | null
  /** Volet de l'option retenue, sinon de l'option recommandée (la demande du projet par défaut). */
  readonly volet: VoletBudget | null
  readonly voletParOption: Readonly<Record<string, VoletBudget | null>>
  /** Ce que le panneau « Rendre la décision » propose d'emblée ; nul quand la décision est rendue. */
  readonly prerempli: { readonly optionRetenue: string; readonly choix: ChoixDecision; readonly montantAccorde: number | null; readonly dureeAccordee: number | null } | null
  readonly choix: readonly ChoixVue[]
  readonly aSavoirAvantDeTrancher: readonly SavoirAvantDeTrancher[]
  readonly gestes: { readonly rendre: GesteRevue; readonly modifierOptions: GesteRevue; readonly definirDocument: GesteRevue }
}

const ecartVisible = (e: EcartBudgetDemande, visible: boolean): EcartBudgetDemande => (visible ? e : sansMontantLigne(e))

/**
 * Décision d'une revue d'engagement, prête à afficher : revue (carte complète), options et leur volet, document et format, préremplissage, choix possibles, gestes. Lecture ouverte à
 * tout rôle reconnu ; une décision qui ne franchit aucune revue : `decision_sans_revue`.
 */
export const lireDecisionRevue =
  (deps: DepsPortefeuilles) =>
  async (entree: { decision: DecisionId }): Promise<Result<DecisionRevueVue, ErreurCommande>> => {
    const lu = DecisionId.safeParse(entree.decision)
    if (!lu.success) return err(validation('decision', 'invalide'))
    const acces = autoriser(deps, 'lireDecisionRevue', lu.data)
    if (!acces.ok) return acces
    const u = acces.valeur
    const decision = (await tousVisibles(deps, 'decision')).find((d) => d.id === lu.data)
    if (decision === undefined) return err({ code: 'objet_introuvable', id: lu.data })
    const lien = decision.liens.find((l) => l.type === 'franchit' && l.revue !== undefined)
    if (lien?.type !== 'franchit' || lien.revue === undefined) return err(validation('decision', 'decision_sans_revue'))
    const ini = await deps.index.lire(lien.cible)
    if (ini?.type !== 'initiative') return err({ code: 'objet_introuvable', id: lien.cible })
    const trouvee = trouverRevue(ini, lien.revue)
    if (!trouvee.ok) return trouvee
    const revue = trouvee.valeur

    const param = await parametrageValidation(deps)
    const visible = montantsVisibles(deps)
    const vues = await revuesDe(deps, ini, u)
    const vue = vues.revues.find((r) => r.id === revue.id)
    if (vue === undefined) return err({ code: 'objet_introuvable', id: revue.id })
    const { synthese } = await syntheseLue(deps, ini)

    const rendue = decision.statut === 'acceptee' || decision.statut === 'rejetee'
    const retenue = decision.optionRetenue
    const parOption = voletParOption(revue, decision.options, synthese)
    const voletsOptions = Object.fromEntries(Object.entries(parOption).map(([id, v]) => [id, volet(v, visible)]))
    const recommandee = decision.options.find((o) => o.recommandee) ?? decision.options[0]
    const choisie = (retenue === null || retenue === 'aucune' ? undefined : decision.options.find((o) => o.id === retenue)) ?? recommandee

    const demandeVue = (d: DemandeOption): DemandeVue => {
      return { perimetre: perimetreVue(ini, d.perimetre), ecart: ecartVisible(d.ecart, visible), nature: vue.nature }
    }
    const options = decision.options.map((o): OptionVue => ({
      id: o.id, titre: o.titre, resume: o.resume, recommandee: o.recommandee,
      etat: !rendue ? 'proposee' : retenue === o.id ? 'retenue' : 'ecartee',
      demande: demandeVue(demandeDeLOption(revue, o)), volet: voletsOptions[o.id] ?? null,
      horsDemande: vue.horsDemande.length === 0 && o.demande === null ? [] : lotsHorsDemande(ini, demandeDeLOption(revue, o).perimetre).map((id) => ({ id, titre: ini.lots.find((l) => l.id === id)?.titre ?? id })),
    }))
    const demandeBase = demandeVue(demandeDuProjet(revue))

    const prerempli = rendue || choisie === undefined ? null : (() => {
      const e = ecartVisible(demandeDeLOption(revue, choisie).ecart, visible)
      return { optionRetenue: choisie.id, choix: 'valide' as const, montantAccorde: e.montant, dureeAccordee: e.dureeTrimestres }
    })()

    const choix = CHOIX_DECISION.map((c): ChoixVue => {
      const issue = issueDepuisChoix(revue.type, c)
      if (!issue.ok) return { choix: c, issue: null, geste: refus('choix_hors_type') }
      return { choix: c, issue: issue.valeur, geste: issuePermiseRevue(param, revue.type, issue.valeur) ? PERMIS : refus('issue_non_parametree') }
    })

    const savoir: SavoirAvantDeTrancher[] = []
    const exigeAvis = revue.type === 'b' && param.portes.b.prerequis === 'avis_architecture'
    if (exigeAvis && revue.avis === null) savoir.push({ code: 'avis_manquant' })
    if (vue.alertes.includes('avis_apres_revue')) savoir.push({ code: 'avis_apres_revue', seance: vue.avisPrealable.seance })
    if (revue.avis === 'avec_reserves') savoir.push({ code: 'avis_reserves' })
    if (revue.avis === 'defavorable') savoir.push({ code: 'avis_defavorable' })
    if (vue.budgetPropose?.budgetChangeDepuis === true) savoir.push({ code: 'budget_a_change' })
    if (vue.score.fournis < vue.score.total) savoir.push({ code: 'attendus_incomplets', fournis: vue.score.fournis, total: vue.score.total })
    if (recommandationDifferente(decision.options)) savoir.push({ code: 'recommandation_differente' })

    const peutDefinir = u.roles.includes('architecte') || peutAgirSurRevues(ini, u)
    const geste = (ok_: boolean, raison: string): GesteRevue => (ok_ ? PERMIS : refus(raison))
    // Le décideur rend ; l'animateur de la séance où la décision est inscrite rend au nom du décideur, pendant la séance.
    const inscrite = decision.liens.find((l): l is Extract<Decision['liens'][number], { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.issue === null)
    const seanceLue = inscrite === undefined ? null : await deps.index.lire(inscrite.cible)
    const parAnimateur = u.roles.includes('architecte') && seanceLue?.type === 'instance' && (seanceLue.statut === 'ordre_du_jour_valide' || seanceLue.statut === 'tenue')
      && estPersonneDesignee(seanceLue.animateur ?? seanceLue.creePar, u.id, u.idAnnuaire)
    const roleDecideur = u.roles.includes('decideur') || parAnimateur
    let rendre: GesteRevue = PERMIS
    if (!roleDecideur) rendre = refus('role_rendre')
    else if (rendue || revueTranchee(revue)) rendre = refus('decision_rendue')
    else if (decision.statut !== 'soumise') rendre = refus('decision_non_soumise')
    const nonFigee = !rendue

    const noms = await nomsDesDesignees(deps, [decision.decideur])
    return ok({
      decision: { id: decision.id, statut: decision.statut, titre: decision.titre }, initiative: { id: ini.id, titre: ini.titre }, revue: vue, seance: vue.seance,
      decideur: decision.decideur, noms, demande: demandeBase, options, optionRetenue: retenue, recommandationDifferente: recommandationDifferente(decision.options),
      document: decision.document === null ? null : { ...decision.document, format: formatDocument(decision.document) },
      volet: rendue || choisie === undefined ? vue.voletBudget : voletsOptions[choisie.id] ?? null, voletParOption: voletsOptions, prerempli, choix, aSavoirAvantDeTrancher: savoir,
      gestes: { rendre, modifierOptions: geste(peutDefinir && nonFigee, peutDefinir ? 'decision_figee' : 'role'), definirDocument: geste(peutDefinir && nonFigee, peutDefinir ? 'decision_figee' : 'role') },
    })
  }
