import {
  DemandeBudgetaire, DecisionId, err, ExerciceId, IniId, InstanceId, ok, type Decision, type Lien, type Result, type SensDemande,
} from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from './empreinte.ts'
import { appliquerDemande, exerciceOuvertParDefaut, situationInitiative } from './rallonge.ts'
import { contexteDuGeste } from './etalement.ts'
import { evenementDecision, motifValide, MOTIF_MAX } from './trace-decision.ts'
import { creerAvecId, prochainId, ecrireObjet, enEcriture, charger, preparer, validation, noteAction, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleArchitecteOuPorteurDeLaSienne } from '../securite/role-initiative.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'

// Demandes budgétaires au comité d'investissement (UX-E39, LLD `docs/lld/demandes-budgetaires.md` § 2.1, 2.2, 2.5, 2.8) : une demande est une décision `arbitrage` soumise au comité,
// qui porte un bloc `demandeBudgetaire`. La demande est un écart signé (hausse ou baisse) du budget de l'initiative, CAPEX et OPEX dans la même demande ; accordée, elle change le budget
// de l'initiative (et rien d'autre) par les règles existantes (`releverEnveloppe`, RG-AJU-01) — voir `rendreDecision`.

const Montant = z.number().int().min(0).max(1_000_000_000_000)
const Entree = z.strictObject({
  id: IniId,
  empreinte: z.string().min(1).max(64).optional(),
  exercice: ExerciceId.optional(),
  sens: z.enum(['hausse', 'baisse']),
  capex: Montant,
  opex: Montant,
  justification: z.string().trim().min(1).max(2000),
  decideur: z.string().trim().min(1).max(120).nullable().optional(),
})
export type EntreeDemanderBudget = Omit<z.input<typeof Entree>, 'id'> & { id: IniId }

const libelleSens = (sens: SensDemande): string => (sens === 'hausse' ? 'Hausse' : 'Baisse')

/**
 * Demande une hausse ou une baisse du budget d'une initiative : décision `arbitrage` soumise au comité d'investissement (DEC-NNN), liée à l'initiative (non bloquante), trois options
 * posées par le code (accorder, accorder partiellement, refuser). Refus : extension Budget inactive, initiative close ou abandonnée, exercice clos ou inconnu, montant nul, demande déjà en
 * cours (même initiative, même exercice, non rendue), baisse au-delà du budget alloué, conflit de version. Le porteur ne demande que pour la sienne ; l'architecte et le décideur pour toute initiative.
 */
export const demanderBudget =
  (deps: DepsEcriture) =>
  async (entree: EntreeDemanderBudget): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'demanderBudget', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const e = lu.data
    const montant = e.capex + e.opex
    if (montant <= 0) return err(validation('capex', 'montant_nul'))
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const ini = await charger(deps.depot, e.id, 'initiative')
      if (!ini.ok) return ini
      const i = ini.valeur
      if (!acces.valeur.roles.some((r) => r === 'architecte' || r === 'decideur') && !roleArchitecteOuPorteurDeLaSienne(i, acces.valeur)) {
        deps.journal.refus({ utilisateur: auteur, usecase: 'demanderBudget', raison: 'role_insuffisant', objet: i.id })
        return err({ code: 'non_autorise', usecase: 'demanderBudget' })
      }
      if (['cloturee', 'abandonnee'].includes(i.statut)) return err({ code: 'etat_incompatible', id: i.id, statut: i.statut })
      if (e.empreinte !== undefined && e.empreinte !== empreinteObjet(i)) return err({ code: 'conflit_modification', id: i.id })
      const exercice = e.exercice ?? await exerciceOuvertParDefaut(deps)
      if (e.exercice !== undefined) {
        const lue = await charger(deps.depot, e.exercice, 'exercice')
        if (!lue.ok) return lue
        if (lue.valeur.statut === 'clos') return err(validation('exercice', 'exercice_clos'))
      }
      const existantes = await deps.depot.lister('decision')
      if (existantes.some((d) => d.type === 'decision' && d.demandeBudgetaire !== null && d.demandeBudgetaire.motif === 'exercice' && d.demandeBudgetaire.initiative === i.id
        && d.demandeBudgetaire.exercice === exercice && (d.statut === 'soumise' || d.statut === 'brouillon'))) return err(validation('id', 'demande_deja_en_cours'))
      // Essai à blanc de l'effet d'une demande accordée en totalité : une baisse hors budget, ou une initiative hors campagne, est refusée dès la demande.
      const essai = await appliquerDemande(deps, i, { sens: e.sens, montant, capex: e.capex, opex: e.opex }, 'DEC-000' as DecisionId)
      if (!essai.ok) return essai
      const ctx = exercice === null ? null : await contexteDuGeste(deps, i, exercice)
      const aujourdhui = deps.horloge.aujourdhui()
      const demande = DemandeBudgetaire.safeParse({
        motif: 'exercice', sens: e.sens, initiative: i.id, exercice, montant, capex: e.capex, opex: e.opex, justification: e.justification,
        situation: situationInitiative(i, ctx !== null && ctx.ok ? ctx.valeur : null, null), demandeLe: aujourdhui, demandePar: auteur,
      })
      if (!demande.success) return err(validation('demandeBudgetaire', 'valeur_invalide'))
      const k = (n: number): string => `${String(Math.round(n / 1000))} k€`
      const nouvelId = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(deps, nouvelId, ((id: string) => ({
        id, type: 'decision', typeDecision: 'arbitrage', statut: 'soumise', titre: `${libelleSens(e.sens)} de ${k(montant)} pour ${i.id}`, decideur: e.decideur ?? null,
        corps: e.justification, typeInstance: 'comite_investissement', portefeuille: i.portefeuille, liens: [{ type: 'decide_pour', cible: i.id, bloquant: false, requisAvant: null }],
        demandeBudgetaire: demande.data, compteurOptions: 3,
        options: [
          { id: 'O1', titre: `Accorder ${k(montant)}`, resume: '', recommandee: false, demande: null, effet: { code: 'accorder', initiative: i.id, jours: null, trimestres: null, montant, capex: e.capex }, accepte: '', origine: 'calcul' },
          { id: 'O2', titre: 'Accorder partiellement', resume: '', recommandee: false, demande: null, effet: { code: 'accorder_partiel', initiative: i.id, jours: null, trimestres: null }, accepte: '', origine: 'calcul' },
          { id: 'O3', titre: 'Refuser', resume: '', recommandee: false, demande: null, effet: { code: 'libre', initiative: null, jours: null, trimestres: null }, accepte: '', origine: 'calcul' },
        ],
        creeLe: aujourdhui, creePar: auteur,
      }))(nouvelId), auteur)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

const EntreeReport = z.strictObject({ revue: InstanceId, decision: DecisionId, motif: z.string().max(MOTIF_MAX).optional() })
export type EntreeReporterPoint = z.input<typeof EntreeReport>

type LienInscription = Extract<Lien, { type: 'inscrit_a' }>

/**
 * Reporte un point de séance (UX-E39 Q4) : la séance est tenue, le point n'a pas d'issue ; l'inscription prend l'issue `reporte`, la décision reste `soumise`, une trace
 * `issue: reporte` porte le motif. La demande revient dans « à inscrire », sans séance choisie d'office. Architecte seul (l'animateur de la séance est architecte).
 */
export const reporterPoint =
  (deps: DepsEcriture) =>
  async (entree: EntreeReporterPoint): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeReport.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const acces = autoriser(deps, 'reporterPoint', lu.data.decision)
    if (!acces.ok) return acces
    const motif = motifValide(lu.data.motif)
    if (!motif.ok) return motif
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const seance = await charger(deps.depot, lu.data.revue, 'instance')
      if (!seance.ok) return seance
      if (seance.valeur.statut !== 'tenue') return err({ code: 'etat_incompatible', id: seance.valeur.id, statut: seance.valeur.statut })
      const d = await charger(deps.depot, lu.data.decision, 'decision')
      if (!d.ok) return d
      if (d.valeur.statut !== 'soumise' && d.valeur.statut !== 'brouillon') return err({ code: 'etat_incompatible', id: d.valeur.id, statut: d.valeur.statut })
      const inscription = d.valeur.liens.find((l): l is LienInscription => l.type === 'inscrit_a' && l.cible === lu.data.revue)
      if (inscription === undefined) return err(validation('decision', 'lien_introuvable'))
      if (inscription.issue !== null) return err(validation('decision', 'point_deja_regle'))
      const liens = d.valeur.liens.map((l) => (l === inscription ? { ...inscription, issue: 'reporte' as const } : l))
      const trace = [...d.valeur.trace, evenementDecision(d.valeur, { date: deps.horloge.aujourdhui(), auteur }, { nature: 'issue', vers: d.valeur.statut, issue: 'reporte', revue: lu.data.revue, motif: motif.valeur })]
      const prete = await preparer(deps, { ...d.valeur, liens, trace }, auteur)
      if (!prete.ok) return prete
      const ecrit = await ecrireObjet(deps, prete.valeur, auteur, noteAction('reporterPoint', { motif: motif.valeur }))
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
