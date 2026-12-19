import { appliquerAjustements, err, evaluerDepassement, IniId, LotIniId, ok, seuilsDepassement, type DecisionDepassement, type Initiative, type Result, type VuePlanningBudget } from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { vuePlanningBudgetDe } from '../requetes/planning-budget.ts'
import { autoriser } from '../securite/autoriser.ts'
import { SIENNES, modifierInitiative } from './budget-initiative.ts'
import { charger, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { demanderBudget } from './demandes-budgetaires.ts'

// « Je dépasse » (UX-E40, W8) : le porteur déclare une hausse ou une baisse par lot, avec un motif, et voit l'effet avant d'envoyer. Écart mesuré au coût accordé :
// sous le seuil (k€ et/ou %, le plus défavorable des deux réglés) l'ajustement est direct et le coût accordé ne bouge pas ; au-dessus, une demande budgétaire (hausse) part au comité d'investissement.

const Ajustement = z.strictObject({ lot: LotIniId, delta: z.number().int().min(-1_000_000_000).max(1_000_000_000) })
export const EntreeDeclarerDepassement = z.strictObject({
  id: IniId,
  empreinte: z.string().min(1).max(64).optional(),
  motif: z.string().trim().min(1).max(2000),
  ajustements: z.array(Ajustement).min(1).max(20),
  /** Vrai : calcule l'effet sans rien écrire (aperçu avant envoi). */
  simuler: z.boolean().optional(),
})
export type EntreeDeclarerDepassement = z.input<typeof EntreeDeclarerDepassement>

type Effet = Pick<VuePlanningBudget, 'build' | 'demande' | 'charge'>
export type VueDepassement = {
  /** `direct` : appliqué (ou applicable) sans comité ; `comite` : une demande budgétaire est (ou serait) envoyée. */
  readonly decision: 'direct' | 'comite'
  readonly appliquee: boolean
  /** Décision de comité créée (`DEC-…`), seulement quand la demande est envoyée. */
  readonly demande: string | null
  readonly accorde: number
  readonly controle: DecisionDepassement
  /** Une demande budgétaire de cette initiative attend déjà le comité : une nouvelle demande serait refusée (`demande_deja_en_cours`). */
  readonly demandeEnCours: boolean
  readonly avant: Effet
  readonly apres: Effet
}

const effet = (v: VuePlanningBudget): Effet => ({ build: v.build, demande: v.demande, charge: v.charge })

export const declarerDepassement =
  (deps: DepsEcriture) =>
  async (entree: EntreeDeclarerDepassement): Promise<Result<VueDepassement, ErreurCommande>> => {
    const acces = autoriser(deps, 'declarerDepassement', entree.id)
    if (!acces.ok) return acces
    const actif = exigerBudget(deps)
    if (!actif.ok) return actif
    const lu = EntreeDeclarerDepassement.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'invalide'))
    const e = lu.data
    const initiative = await charger(deps.depot, e.id, 'initiative')
    if (!initiative.ok) return initiative
    const i = initiative.valeur
    const calcul = async (courante: Initiative): Promise<Result<{ vue: VuePlanningBudget; apres: Initiative }, ErreurCommande>> => {
      const sous = appliquerAjustements(courante.sousEnveloppes, new Set(courante.lots.filter((l) => l.statut !== 'abandonne').map((l) => l.id)), e.ajustements)
      if (!Array.isArray(sous)) return err(validation(`ajustements.${(sous as { lot: string }).lot}`, (sous as { erreur: string }).erreur))
      const apres: Initiative = { ...courante, sousEnveloppes: sous }
      return ok({ vue: await vuePlanningBudgetDe(deps, apres), apres })
    }
    const avant = await vuePlanningBudgetDe(deps, i)
    // Sans coût accordé, il n'y a rien à dépasser : la saisie ordinaire du budget suffit.
    if (avant.etat.retenu === null) return err(validation('id', 'pas_de_cout_accorde'))
    const simulee = await calcul(i)
    if (!simulee.ok) return simulee
    const parametrage = (await deps.planning?.lire())?.parametrage
    const controle = evaluerDepassement(avant.etat.retenu, simulee.valeur.vue.demande, seuilsDepassement(parametrage))
    const enCours = (await deps.depot.lister('decision')).some((d) => d.type === 'decision' && d.demandeBudgetaire !== null && d.demandeBudgetaire.initiative === i.id && (d.statut === 'soumise' || d.statut === 'brouillon'))
    const base = { accorde: avant.etat.retenu, controle, demandeEnCours: enCours, avant: effet(avant), apres: effet(simulee.valeur.vue) }
    if (e.simuler === true) return ok({ decision: controle.direct ? 'direct' : 'comite', appliquee: false, demande: null, ...base })
    if (controle.direct) {
      const ecrit = await modifierInitiative(deps, 'declarerDepassement', e.id, e.empreinte, SIENNES, async (courante) => {
        const r = await calcul(courante)
        if (!r.ok) return r
        // Retenue sans coût alloué saisi : l'accordé suit la demande ; on le fige avant l'ajustement, sinon il suivrait le nouveau build (et l'écart ne se cumulerait plus).
        const accorde = courante.coutTotalAlloue ?? (await vuePlanningBudgetDe(deps, courante)).etat.retenu
        return ok({ ...r.valeur.apres, coutTotalAlloue: accorde })
      }, e.motif)
      if (!ecrit.ok) return ecrit
      return ok({ decision: 'direct', appliquee: true, demande: null, ...base })
    }
    // Au-dessus du seuil : rien ne bouge, une demande de hausse part au comité pour l'écart ; la part capex suit celle du build.
    const montant = controle.ecart
    const capex = avant.build.total > 0 ? Math.round((montant * avant.build.capex) / avant.build.total) : 0
    const detail = e.ajustements.map((a) => `${a.lot} ${a.delta > 0 ? '+' : ''}${String(a.delta)} €`).join(', ')
    const rallonge = await demanderBudget(deps)({ id: e.id, empreinte: e.empreinte, sens: 'hausse', capex, opex: montant - capex, justification: `${e.motif} (${detail})`.slice(0, 2000) })
    if (!rallonge.ok) return rallonge
    return ok({ decision: 'comite', appliquee: false, demande: rallonge.valeur.id, ...base })
  }
