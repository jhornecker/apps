import {
  anneeDeDepart, appliquerEcartsAuxPlacements, baseDe, parametresDe, ecartsBudgetBrouillon, ecartsCapaciteBrouillon, err, ok,
  type EcartsBudgetBrouillon, type EcartsCapaciteBrouillon, type Placement, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { depotBrouillonRoadmap, type DepsBrouillonRoadmap } from '../commandes/brouillon-roadmap.ts'
import { capaciteActive, exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { calculerBudgetRoadmap, type BudgetRoadmapVue } from './budget-roadmap.ts'
import { calculerRoadmap, type DepsCompositions } from './compositions.ts'
import { selectionsDuBrouillon } from './parametres-brouillon.ts'
import { calculerVueCapacitaire, type EntreeCalculVueCapacitaire, type VueCapacitaireTrimestre } from './vue-capacitaire.ts'

// Budget et capacité calculés sur le brouillon de roadmap (UX-E03-F05) : les fonctions d'agrégation de F03 (`calculerBudgetRoadmap`) et de F04
// (`calculerVueCapacitaire`) sont rejouées sur le jeu de placements du brouillon (placements en vigueur + écarts, `appliquerEcartsAuxPlacements`),
// puis comparées au calcul en vigueur. Une initiative annulée sort des deux calculs. Aide à la décision : rien n'est écrit, aucun verdict n'est
// appliqué. Extension Budget requise ; la partie capacité n'existe que si l'extension Capacité est active (`null` sinon, aucune trace).

export type BudgetCapaciteBrouillon = {
  readonly nom: string
  readonly budget: { readonly brouillon: BudgetRoadmapVue; readonly ecarts: EcartsBudgetBrouillon }
  readonly capacite: { readonly brouillon: VueCapacitaireTrimestre; readonly ecarts: EcartsCapaciteBrouillon } | null
}

const Entree = z.strictObject({
  annee: z.number().int().min(2000).max(2100).optional(),
  exercice: z.number().int().min(2000).max(2200).optional(),
})
export type EntreeLireBudgetBrouillon = z.input<typeof Entree>

type PlacementsPortefeuille = { readonly portefeuille: string; readonly placements: EntreeCalculVueCapacitaire['portefeuilles'][number]['placements'] }

/**
 * Budget et capacité de la roadmap en brouillon, avec leurs écarts avec la roadmap en vigueur. Permission `lireBudgetBrouillon` (famille
 * `lireBudget`) ; extension Budget requise (`extension_inactive` sinon). Sans brouillon : `null`.
 */
export const lireBudgetBrouillon =
  (deps: DepsCompositions & DepsBrouillonRoadmap) =>
  async (entree: EntreeLireBudgetBrouillon = {}): Promise<Result<BudgetCapaciteBrouillon | null, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireBudgetBrouillon')
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const b = await depot.valeur.lire()
    if (b === undefined) return ok(null)
    const sel = await selectionsDuBrouillon(deps, b)
    if (!sel.ok) return sel
    // Base : la roadmap figée à l'ouverture (UX-E03-F07) ; brouillon : la composition courante du brouillon, avec ses écarts.
    const roadmap = await calculerRoadmap(deps, sel.valeur.base === undefined ? {} : { selection: sel.valeur.base })
    if (!roadmap.ok) return roadmap
    const courante = await calculerRoadmap(deps, sel.valeur.courante === undefined ? {} : { selection: sel.valeur.courante })
    if (!courante.ok) return courante

    const vigueur: PlacementsPortefeuille[] = roadmap.valeur.vue.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, placements: p.placements }))
    const depart: PlacementsPortefeuille[] = courante.valeur.vue.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, placements: p.placements }))
    // Les écarts remplacent les dates (l'initiative n'appartient qu'à un portefeuille) ; même fenêtre pour les deux calculs.
    const brouillon: PlacementsPortefeuille[] = depart.map((g) => {
      const parLot: Record<string, Placement> = {}
      for (const p of g.placements) parLot[p.lot] = { debut: p.debut, duree: p.duree }
      const apres = appliquerEcartsAuxPlacements(parLot, b.ecarts)
      return { portefeuille: g.portefeuille, placements: g.placements.flatMap((p) => { const n = apres[p.lot]; return n === undefined ? [] : [{ lot: p.lot, debut: n.debut, duree: n.duree }] }) }
    })
    const annee = lu.data.annee ?? parametresDe(b).annee ?? baseDe(b).annee ?? anneeDeDepart(vigueur.flatMap((g) => g.placements.map((p) => p.debut)), deps.horloge.aujourdhui())
    const fenetre = { annee, exercice: lu.data.exercice ?? parametresDe(b).exercice ?? undefined }

    const budgetVigueur = await calculerBudgetRoadmap(deps, { portefeuilles: vigueur, ...fenetre })
    if (!budgetVigueur.ok) return budgetVigueur
    const budgetBrouillon = await calculerBudgetRoadmap(deps, { portefeuilles: brouillon, ...fenetre })
    if (!budgetBrouillon.ok) return budgetBrouillon

    let capacite: BudgetCapaciteBrouillon['capacite'] = null
    if (capaciteActive(deps)) {
      const cVigueur = await calculerVueCapacitaire(deps, { portefeuilles: vigueur, ...fenetre })
      if (!cVigueur.ok) return cVigueur
      const cBrouillon = await calculerVueCapacitaire(deps, { portefeuilles: brouillon, ...fenetre })
      if (!cBrouillon.ok) return cBrouillon
      capacite = { brouillon: cBrouillon.valeur, ecarts: ecartsCapaciteBrouillon(cVigueur.valeur.portefeuilles, cBrouillon.valeur.portefeuilles) }
    }
    return ok({
      nom: b.nom,
      budget: { brouillon: budgetBrouillon.valeur, ecarts: ecartsBudgetBrouillon(budgetVigueur.valeur, budgetBrouillon.valeur) },
      capacite,
    })
  }
