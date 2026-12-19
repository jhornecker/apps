import {
  compositionAllouee, err, IniId, DecisionId, ok, DemandeBudgetaire, ExerciceId, type ContexteMontants,
  type Decision, type Initiative, type Result, type SensDemande, type SituationDemande,
  transversesEnPlusPct,
} from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from './empreinte.ts'
import { appliquerAjustement } from './ajustement.ts'
import { contexteDuGeste } from './etalement.ts'
import { creerAvecId, prochainId, ecrireObjet, enEcriture, charger, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleArchitecteOuPorteurDeLaSienne } from '../securite/role-initiative.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { situationDe } from '../requetes/atterrissage-calcul.ts'

// Rallonge (UX-E36, LLD `docs/lld/consomme-decisions-serveur.md` § 2.3, 2.4, 4.3) : une vraie décision `arbitrage` soumise au comité d'investissement.
// Accordée, elle augmente l'enveloppe de l'initiative (Q1) ; le trimestre en dépassement reste figé et la rallonge n'est jamais ré-étalée.
// Exercice : celui de l'ajustement est l'exercice par défaut du serveur (le plus récent ouvert). **Sans exercice budgétaire** (le module marche sans, porteur, 15 décembre),
// la rallonge accordée relève directement l'enveloppe de l'initiative (sous-enveloppes et coût alloué), sans règle d'ajustement.

/** Exercice par défaut : le plus récent exercice ouvert ; nul si tous sont clos. */
export const exerciceOuvertParDefaut = async (deps: DepsEcriture): Promise<ExerciceId | null> => {
  const ouverts = (await deps.depot.lister('exercice')).filter((o) => o.type === 'exercice' && o.statut !== 'clos').map((o) => o.id)
  const dernier = ouverts.toSorted().at(-1)
  return dernier === undefined ? null : ExerciceId.parse(dernier)
}

/** Contexte de calcul de l'exercice pour l'initiative, nul si elle n'est pas dans la campagne ou pas retenue (pas de calcul d'exercice possible). */
const contexteSiCalculable = async (deps: DepsEcriture, i: Initiative, exercice: ExerciceId): Promise<ContexteMontants | null> => {
  const ctx = await contexteDuGeste(deps, i, exercice)
  return ctx.ok ? ctx.valeur : null
}

/** Relève l'enveloppe de `i` du montant accordé : sous-enveloppes « Rallonge DEC-NNN » par nature, coût alloué relevé par RG-AJU-01. */
export const releverEnveloppe = async (
  deps: DepsEcriture, i: Initiative, r: { readonly montant: number; readonly capex: number; readonly opex: number }, decision: DecisionId,
): Promise<Result<Initiative, ErreurCommande>> => {
  const exercice = await exerciceOuvertParDefaut(deps)
  // Une initiative hors campagne ou non retenue n'a pas de calcul d'exercice : sa demande relève (ou baisse) directement le coût alloué, comme sans exercice.
  const contexte = exercice === null ? null : await contexteSiCalculable(deps, i, exercice)
  const situation = situationDe(i, contexte)
  const couvre = situation.trimestres.filter((t) => (t.ecart ?? 0) > 0).map((t) => t.trimestre)
  const libelle = `Rallonge ${decision}`
  const ajoutees = [
    ...(r.capex > 0 ? [{ libelle, montant: r.capex, nature: 'capex' as const, source: 'interne' as const, rallonge: decision, couvre }] : []),
    ...(r.opex > 0 ? [{ libelle, montant: r.opex, nature: 'opex' as const, source: 'interne' as const, rallonge: decision, couvre }] : []),
  ]
  const avec: Initiative = { ...i, sousEnveloppes: [...i.sousEnveloppes, ...ajoutees] }
  if (i.coutTotalAlloue === null) return ok(avec)
  // Sans exercice budgétaire (ou sans calcul d'exercice), la demande relève directement l'enveloppe : le coût alloué monte du montant accordé.
  if (exercice === null || contexte === null) return ok({ ...avec, coutTotalAlloue: i.coutTotalAlloue + r.montant })
  return appliquerAjustement(deps, avec, exercice, i.coutTotalAlloue + r.montant)
}

/**
 * Baisse l'enveloppe de `i` du montant accordé (UX-E39 Q1) : le coût alloué baisse par la règle d'ajustement existante (RG-AJU-01) ; le coût demandé et les sous-enveloppes
 * ne bougent pas. Sans exercice budgétaire, le coût alloué baisse directement. Refus `baisse_hors_budget` : aucun coût alloué, ou une baisse qui le mènerait sous zéro.
 */
export const baisserEnveloppe = async (deps: DepsEcriture, i: Initiative, montant: number): Promise<Result<Initiative, ErreurCommande>> => {
  if (i.coutTotalAlloue === null || montant > i.coutTotalAlloue) return err(validation('montant', 'baisse_hors_budget'))
  const exercice = await exerciceOuvertParDefaut(deps)
  if (exercice === null || (await contexteSiCalculable(deps, i, exercice)) === null) return ok({ ...i, coutTotalAlloue: i.coutTotalAlloue - montant })
  return appliquerAjustement(deps, i, exercice, i.coutTotalAlloue - montant)
}

/** Effet d'une demande accordée sur l'initiative : hausse (`releverEnveloppe`) ou baisse (`baisserEnveloppe`) du montant, rien d'autre. */
export const appliquerDemande = (
  deps: DepsEcriture, i: Initiative, d: { readonly sens: SensDemande; readonly montant: number; readonly capex: number; readonly opex: number }, decision: DecisionId,
): Promise<Result<Initiative, ErreurCommande>> => (d.sens === 'hausse' ? releverEnveloppe(deps, i, d, decision) : baisserEnveloppe(deps, i, d.montant))

/** Situation de l'initiative figée dans une demande : coût alloué (ou demandé à défaut), avec sa part capex et opex ; atterrissage et écart seulement pour une rallonge. */
export const situationInitiative = (i: Initiative, ctx: ContexteMontants | null, rallonge: { readonly atterrissage: number; readonly ecart: number } | null): SituationDemande => {
  const taux = ctx?.accompagnementExternePct ?? 0
  const comp = compositionAllouee(i, taux, ctx === null ? 0 : transversesEnPlusPct(i, ctx))
  const total = i.coutTotalAlloue ?? Math.round(comp.capex + comp.opex)
  return {
    budget: Math.max(0, Math.round(total)), budgetCapex: Math.round(comp.capex), budgetOpex: Math.round(comp.opex),
    atterrissage: rallonge === null ? null : Math.max(0, Math.round(rallonge.atterrissage)), ecart: rallonge === null ? null : Math.round(rallonge.ecart),
  }
}

const Empreinte = z.string().min(1).max(64).optional()
const Entree = z.strictObject({
  id: IniId, empreinte: Empreinte, montant: z.number().int().min(1).max(1_000_000_000_000), capex: z.number().int().min(0).max(1_000_000_000_000),
  justification: z.string().trim().min(1).max(2000), decideur: z.string().trim().min(1).max(120).nullable().optional(),
})
export type EntreeDemanderRallonge = Omit<z.input<typeof Entree>, 'id'> & { id: IniId }

/** Demande une rallonge : décision `arbitrage` soumise au comité d'investissement, liée à l'initiative (non bloquante), options O1 (accorder) et O2 (refuser). */
export const demanderRallonge =
  (deps: DepsEcriture) =>
  async (entree: EntreeDemanderRallonge): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'demanderRallonge', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const e = lu.data
    if (e.capex > e.montant) return err(validation('capex', 'capex_superieur_au_montant'))
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const ini = await charger(deps.depot, e.id, 'initiative')
      if (!ini.ok) return ini
      const i = ini.valeur
      if (!acces.valeur.roles.some((r) => r === 'architecte' || r === 'decideur') && !roleArchitecteOuPorteurDeLaSienne(i, acces.valeur)) {
        deps.journal.refus({ utilisateur: auteur, usecase: 'demanderRallonge', raison: 'role_insuffisant', objet: i.id })
        return err({ code: 'non_autorise', usecase: 'demanderRallonge' })
      }
      if (['cloturee', 'abandonnee'].includes(i.statut)) return err({ code: 'etat_incompatible', id: i.id, statut: i.statut })
      if (e.empreinte !== undefined && e.empreinte !== empreinteObjet(i)) return err({ code: 'conflit_modification', id: i.id })
      const existantes = await deps.depot.lister('decision')
      if (existantes.some((d) => d.type === 'decision' && d.demandeBudgetaire !== null && d.demandeBudgetaire.motif === 'rallonge' && d.demandeBudgetaire.initiative === i.id && (d.statut === 'soumise' || d.statut === 'brouillon'))) return err(validation('id', 'rallonge_deja_demandee'))
      const exercice = await exerciceOuvertParDefaut(deps)
      let contexte: ContexteMontants | null = null
      if (exercice !== null) {
        const ctx = await contexteDuGeste(deps, i, exercice)
        if (!ctx.ok) return ctx
        contexte = ctx.valeur
      }
      const situation = situationDe(i, contexte)
      if (situation.ecart <= 0) return err(validation('id', 'sans_depassement'))
      const aujourdhui = deps.horloge.aujourdhui()
      const demande = DemandeBudgetaire.safeParse({
        motif: 'rallonge', sens: 'hausse', initiative: i.id, exercice, montant: e.montant, capex: e.capex, opex: e.montant - e.capex, justification: e.justification,
        situation: { ...situationInitiative(i, contexte, { atterrissage: situation.atterrissage, ecart: situation.ecart }), budget: Math.round(situation.budget) },
        demandeLe: aujourdhui, demandePar: auteur,
      })
      if (!demande.success) return err(validation('demandeBudgetaire', 'valeur_invalide'))
      const nouvelId = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(deps, nouvelId, ((id: string) => ({
        id, type: 'decision', typeDecision: 'arbitrage', statut: 'soumise', titre: `Rallonge de ${String(e.montant)} € pour ${i.id}`, decideur: e.decideur ?? null,
        corps: e.justification, typeInstance: 'comite_investissement', portefeuille: i.portefeuille, liens: [{ type: 'decide_pour', cible: i.id, bloquant: false, requisAvant: null }],
        demandeBudgetaire: demande.data, compteurOptions: 2,
        options: [
          { id: 'O1', titre: `Accorder la rallonge de ${String(e.montant)} €`, resume: '', recommandee: false, demande: null, effet: { code: 'accorder', initiative: i.id, jours: null, trimestres: null, montant: e.montant, capex: e.capex }, accepte: '', origine: 'calcul' },
          { id: 'O2', titre: 'Refuser : moduler les trimestres restants', resume: '', recommandee: false, demande: null, effet: { code: 'libre', initiative: null, jours: null, trimestres: null }, accepte: '', origine: 'calcul' },
        ],
        creeLe: aujourdhui, creePar: auteur,
      }))(nouvelId), auteur)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }

const EntreeRetrait = z.strictObject({ decision: DecisionId, motif: z.string().max(500).optional() })
export type EntreeRetirerDemande = z.input<typeof EntreeRetrait>

/** Retire une demande budgétaire (ou une rallonge) non rendue : la décision soumise passe `depreciee`, motif « Demande retirée » (seul cas d'une décision soumise qui passe dépréciée). */
export const retirerDemande =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetirerDemande): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeRetrait.safeParse(entree)
    if (!lu.success) return err(validation('decision', 'valeur_invalide'))
    const acces = autoriser(deps, 'retirerDemande', lu.data.decision)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    return enEcriture(async () => {
      const d = await charger(deps.depot, lu.data.decision, 'decision')
      if (!d.ok) return d
      const demande = d.valeur.demandeBudgetaire
      if (demande === null) return err(validation('decision', 'pas_une_demande'))
      const ini = await charger(deps.depot, demande.initiative, 'initiative')
      if (!ini.ok) return ini
      if (!acces.valeur.roles.some((r) => r === 'architecte' || r === 'decideur') && !roleArchitecteOuPorteurDeLaSienne(ini.valeur, acces.valeur)) {
        deps.journal.refus({ utilisateur: acces.valeur.id, usecase: 'retirerDemande', raison: 'role_insuffisant', objet: ini.valeur.id })
        return err({ code: 'non_autorise', usecase: 'retirerDemande' })
      }
      if (d.valeur.statut !== 'soumise' && d.valeur.statut !== 'brouillon') return err({ code: 'etat_incompatible', id: d.valeur.id, statut: d.valeur.statut })
      const prete = await preparer(deps, { ...d.valeur, statut: 'depreciee' }, acces.valeur.id)
      if (!prete.ok) return prete
      const ecrit = await ecrireObjet(deps, prete.valeur, acces.valeur.id, noteAction('retirerDemande', { motif: lu.data.motif?.trim() || 'Demande retirée' }))
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
