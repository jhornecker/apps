import {
  appliquerAjustements, calendrierDepuisLots, err, evaluerDepassement, IniId, LotIniId, ok, seuilsDepassement, tjmInterne,
  type AjustementLot, type DecisionDepassement, type Initiative, type Result, type VuePlanningBudget,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { contexteChargeDe, vuePlanningBudgetDe } from '../requetes/planning-budget.ts'
import { etendueSousBorne } from '../requetes/planning.ts'
import { autoriser } from '../securite/autoriser.ts'
import { SIENNES, modifierInitiative } from './budget-initiative.ts'
import { charger, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { demanderBudget } from './demandes-budgetaires.ts'

// « Je dépasse » (UX-E40, W8) : le porteur déclare ce qui dépasse (coût, délais, charge, périmètre ; plusieurs causes possibles) et voit l'effet avant d'envoyer. Cadre déduit
// les conséquences : un retard prolonge l'équipe du lot et coûte (budget interne du lot par trimestre × trimestres perdus) ; un renfort coûte (personnes × jours par trimestre × TJ
// en vigueur × durée du lot) ; un périmètre élargi coûte ce que le porteur estime, et des drapeaux (nouvelle application, données sensibles) appellent un avis d'architecte.
// Écart mesuré au coût accordé : sous le seuil (k€ et/ou %, le plus défavorable des deux réglés) l'ajustement est direct et le coût accordé ne bouge pas ; au-dessus,
// une demande budgétaire (hausse) part au comité d'investissement. Le décalage de fin est affiché ; aucun seuil de délai n'est paramétré.

const Ajustement = z.strictObject({ lot: LotIniId, delta: z.number().int().min(-1_000_000_000).max(1_000_000_000) })
const Delai = z.strictObject({ lot: LotIniId, trimestres: z.number().int().min(1).max(8) })
const Renfort = z.strictObject({ lot: LotIniId, personnes: z.number().int().min(1).max(50) })
const Perimetre = z.strictObject({
  description: z.string().trim().min(1).max(2000),
  /** Estimation du porteur, en euros ; peut être nulle (le périmètre n'a alors d'effet que par l'avis d'architecte). */
  cout: z.number().int().min(0).max(1_000_000_000),
  lot: LotIniId.optional(),
  nouvelleApplication: z.boolean().optional(),
  donneesSensibles: z.boolean().optional(),
})
export const EntreeDeclarerDepassement = z.strictObject({
  id: IniId,
  empreinte: z.string().min(1).max(64).optional(),
  motif: z.string().trim().min(1).max(2000),
  /** Cause « coût » : variation signée par lot, en euros. */
  ajustements: z.array(Ajustement).max(20).optional(),
  /** Cause « délais » : lots qui glissent. */
  delais: z.array(Delai).max(20).optional(),
  /** Cause « charge » : personnes en renfort sur un lot. */
  renforts: z.array(Renfort).max(20).optional(),
  /** Cause « périmètre ». */
  perimetre: Perimetre.optional(),
  /** Vrai : calcule l'effet sans rien écrire (aperçu avant envoi). */
  simuler: z.boolean().optional(),
})
export type EntreeDeclarerDepassement = z.input<typeof EntreeDeclarerDepassement>

type Effet = Pick<VuePlanningBudget, 'build' | 'demande' | 'charge' | 'periode'>
/** Une conséquence déduite par Cadre, à corriger par le porteur s'il y a lieu. */
export type LigneDeduite = { readonly cause: 'delai' | 'charge' | 'perimetre'; readonly lot: string; readonly montant: number }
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
  readonly deduit: readonly LigneDeduite[]
  /** Nouvelle application ou données sensibles : l'avis d'un architecte est à demander (rien n'est créé ici). */
  readonly avisArchitecte: boolean
  /** Trimestres de fin en plus (0 si la fin ne bouge pas). */
  readonly decalageFin: number
  readonly avant: Effet
  readonly apres: Effet
}

const effet = (v: VuePlanningBudget): Effet => ({ build: v.build, demande: v.demande, charge: v.charge, periode: v.periode })

type Deduction = { readonly apres: Initiative; readonly deduit: readonly LigneDeduite[] }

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
    if ((e.ajustements?.length ?? 0) === 0 && (e.delais?.length ?? 0) === 0 && (e.renforts?.length ?? 0) === 0 && e.perimetre === undefined) return err(validation('ajustements', 'aucune_cause'))
    const initiative = await charger(deps.depot, e.id, 'initiative')
    if (!initiative.ok) return initiative

    /** Applique les causes à l'initiative lue (en mémoire) et déduit leurs conséquences ; la même fonction sert l'aperçu et l'écriture. */
    const deduire = async (courante: Initiative): Promise<Result<Deduction, ErreurCommande>> => {
      const vue = await vuePlanningBudgetDe(deps, courante)
      const contexte = await contexteChargeDe(deps, courante)
      const actifs = new Set(courante.lots.filter((l) => l.statut !== 'abandonne').map((l) => l.id as string))
      const duree = (lot: string): number => vue.lots.find((l) => l.id === lot)?.duree ?? 1
      const interne = (lot: string): number => vue.lots.find((l) => l.id === lot)?.interne ?? 0
      const lignes: LigneDeduite[] = []
      const deltas: AjustementLot[] = [...(e.ajustements ?? [])]
      let lots = courante.lots
      for (const d of e.delais ?? []) {
        if (!actifs.has(d.lot)) return err(validation(`delais.${d.lot}`, 'lot_inconnu'))
        const cout = Math.round((interne(d.lot) / duree(d.lot)) * d.trimestres)
        lots = lots.map((l) => (l.id === d.lot ? { ...l, dureeTrimestres: duree(d.lot) + d.trimestres } : l))
        if (cout > 0) { lignes.push({ cause: 'delai', lot: d.lot, montant: cout }); deltas.push({ lot: d.lot, delta: cout }) }
      }
      for (const r of e.renforts ?? []) {
        if (!actifs.has(r.lot)) return err(validation(`renforts.${r.lot}`, 'lot_inconnu'))
        if (contexte === undefined) return err(validation('renforts', 'tj_indisponible'))
        const tj = tjmInterne(contexte.tjm, { portefeuille: contexte.portefeuille, equipe: courante.lots.find((l) => l.id === r.lot)?.equipe ?? contexte.equipeInitiative }).valeur
        const cout = Math.round(r.personnes * contexte.joursTrimestre * tj * duree(r.lot))
        if (cout > 0) { lignes.push({ cause: 'charge', lot: r.lot, montant: cout }); deltas.push({ lot: r.lot, delta: cout }) }
      }
      if (e.perimetre !== undefined && e.perimetre.cout > 0) {
        const lot = e.perimetre.lot ?? [...actifs][0]
        if (lot === undefined || !actifs.has(lot)) return err(validation('perimetre.lot', 'lot_inconnu'))
        lignes.push({ cause: 'perimetre', lot, montant: e.perimetre.cout })
        deltas.push({ lot, delta: e.perimetre.cout })
      }
      const sous = appliquerAjustements(courante.sousEnveloppes, actifs, deltas)
      if (!Array.isArray(sous)) return err(validation(`ajustements.${(sous as { lot: string }).lot}`, (sous as { erreur: string }).erreur))
      const apresLots: Initiative = { ...courante, lots, sousEnveloppes: sous }
      const etendu = await etendueSousBorne(deps, courante, apresLots, (e.delais?.length ?? 0) > 0 ? calendrierDepuisLots(apresLots) : null)
      return etendu.ok ? ok({ apres: etendu.valeur, deduit: lignes }) : etendu
    }

    const i = initiative.valeur
    const avant = await vuePlanningBudgetDe(deps, i)
    // Sans coût accordé, il n'y a rien à dépasser : la saisie ordinaire du budget suffit.
    if (avant.etat.retenu === null) return err(validation('id', 'pas_de_cout_accorde'))
    const simulee = await deduire(i)
    if (!simulee.ok) return simulee
    const apres = await vuePlanningBudgetDe(deps, simulee.valeur.apres)
    const parametrage = (await deps.planning?.lire())?.parametrage
    const controle = evaluerDepassement(avant.etat.retenu, apres.demande, seuilsDepassement(parametrage))
    const enCours = (await deps.depot.lister('decision')).some((d) => d.type === 'decision' && d.demandeBudgetaire !== null && d.demandeBudgetaire.initiative === i.id && (d.statut === 'soumise' || d.statut === 'brouillon'))
    const base = {
      accorde: avant.etat.retenu, controle, demandeEnCours: enCours, deduit: simulee.valeur.deduit,
      avisArchitecte: e.perimetre?.nouvelleApplication === true || e.perimetre?.donneesSensibles === true,
      decalageFin: avant.periode === null || apres.periode === null ? 0 : Math.max(0, apres.periode.duree - avant.periode.duree),
      avant: effet(avant), apres: effet(apres),
    }
    if (e.simuler === true) return ok({ decision: controle.direct ? 'direct' : 'comite', appliquee: false, demande: null, ...base })
    if (controle.direct) {
      const ecrit = await modifierInitiative(deps, 'declarerDepassement', e.id, e.empreinte, SIENNES, async (courante) => {
        const r = await deduire(courante)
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
    const detail = [
      ...(e.ajustements ?? []).map((a) => `${a.lot} ${a.delta > 0 ? '+' : ''}${String(a.delta)} €`),
      ...(e.delais ?? []).map((d) => `${d.lot} +${String(d.trimestres)} trim.`),
      ...(e.renforts ?? []).map((r) => `${r.lot} +${String(r.personnes)} pers.`),
      ...(e.perimetre === undefined ? [] : [`périmètre : ${e.perimetre.description}`]),
    ].join(', ')
    const rallonge = await demanderBudget(deps)({ id: e.id, empreinte: e.empreinte, sens: 'hausse', capex, opex: montant - capex, justification: `${e.motif} (${detail})`.slice(0, 2000) })
    if (!rallonge.ok) return rallonge
    return ok({ decision: 'comite', appliquee: false, demande: rallonge.valeur.id, ...base })
  }
