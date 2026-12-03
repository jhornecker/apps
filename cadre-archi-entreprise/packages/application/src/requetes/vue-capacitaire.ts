import {
  anneeDeDepart, bandeauVueCapacitaire, besoinParTrimestre, calculerPortefeuilleTrimestre, CmpId, coutDevTrimestre, coutMoyenJourSquad, err, exerciceDeTrimestre, effectifNominal, fenetreDe, ok, parametresDuGabarit,
  PARAMETRES_BUDGET_PAR_DEFAUT, SelectionPortefeuille, trimestresDeExercice,
  type BandeauVueCapacitaire, type Placement, type PortefeuilleVueCapacitaire, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget, exigerCapacite } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import { contexteCapacite, type ScenarioCapacite } from './capacite-contexte.ts'
import { calculerRoadmap, type DepsCompositions } from './compositions.ts'

// Vue capacitaire au trimestre de la roadmap (UX-E03-F04) : pour chaque portefeuille de la composition affichée, le besoin en développeurs de
// chaque trimestre comparé à son enveloppe de squads. **Réutilise** le contexte de L5-E01 (lots chargés, placements, paramètres CAF, enveloppe,
// gabarit) ; le calcul propre à la vue est pur et dans le domaine. Aide à la décision : rien n'est écrit. Exige les extensions Capacité et Budget.

export type VueCapacitaireTrimestre = {
  readonly exercice: number
  readonly fenetre: { readonly annee: number; readonly trimestres: readonly string[] }
  readonly seuils: { readonly seuilAllongerTrimestres: number; readonly seuilStafferTrimestres: number }
  readonly portefeuilles: readonly PortefeuilleVueCapacitaire[]
  readonly bandeau: BandeauVueCapacitaire
}

const Entree = z.strictObject({
  selection: z.array(SelectionPortefeuille).max(100).optional(),
  composition: CmpId.optional(),
  annee: z.number().int().min(2000).max(2100).optional(),
  exercice: z.number().int().min(2000).max(2200).optional(),
})
export type EntreeVueCapacitaire = z.input<typeof Entree>

/** Placements d'un portefeuille à rejouer ; `scenario` : l'ID du scénario réel qui les porte, `null` pour une composition « souhaitée » ou un jeu simulé (brouillon). */
export type EntreeCalculVueCapacitaire = {
  readonly portefeuilles: readonly { readonly portefeuille: string; readonly placements: readonly ScenarioCapacite['placements'][number][]; readonly scenario?: string | null | undefined }[]
  readonly annee?: number | undefined
  readonly exercice?: number | undefined
}

/**
 * Calcule la vue capacitaire d'un jeu de placements (UX-E03-F04 ; rejouée par F05 sur le brouillon). Aucun contrôle d'accès ni d'extension :
 * l'appelant les a faits. Rien n'est écrit.
 */
export const calculerVueCapacitaire = async (
  deps: DepsCompositions & { horloge: { aujourdhui(): string } }, entree: EntreeCalculVueCapacitaire,
): Promise<Result<VueCapacitaireTrimestre, ErreurCommande>> => {
  const annee = entree.annee ?? anneeDeDepart(entree.portefeuilles.flatMap((p) => p.placements.map((x) => x.debut)), deps.horloge.aujourdhui())
  const trimestres = fenetreDe(annee).trimestres
  const scenarios = await tous(deps.index, 'scenario')

  let seuils = { seuilAllongerTrimestres: PARAMETRES_BUDGET_PAR_DEFAUT.seuilAllongerTrimestres, seuilStafferTrimestres: PARAMETRES_BUDGET_PAR_DEFAUT.seuilStafferTrimestres }
  let debutMois = PARAMETRES_BUDGET_PAR_DEFAUT.debutExerciceMois
  let exercice: number | null = entree.exercice ?? null
  const lignes: PortefeuilleVueCapacitaire[] = []
  for (const [rang, p] of entree.portefeuilles.entries()) {
    const idSource = p.scenario ?? null
    const reel = idSource === null ? undefined : scenarios.find((s) => s.id === idSource)
    const pseudo: ScenarioCapacite = reel ?? { portefeuille: p.portefeuille, placements: [...p.placements], squads: [], statut: 'brouillon' }
    const c = await contexteCapacite(deps, pseudo, { annee })
    if (!c.ok) return c
    const x = c.valeur
    if (rang === 0) {
      seuils = { seuilAllongerTrimestres: x.parametrage.budget.seuilAllongerTrimestres, seuilStafferTrimestres: x.parametrage.budget.seuilStafferTrimestres }
      debutMois = x.parametrage.budget.debutExerciceMois
      exercice ??= exerciceDeTrimestre(trimestres[0] ?? `${annee}-T1`, debutMois)
    }
    const gabarit = x.portefeuille?.gabarits[0] ?? null
    const pp = parametresDuGabarit(x.parametrage.parametresCaf, gabarit)
    const placements: Record<string, Placement> = x.placements
    const besoin = besoinParTrimestre(x.lots, placements, x.trimestres, pp)
    const nombre = x.portefeuille?.enveloppeSquads ?? 0
    lignes.push(calculerPortefeuilleTrimestre({
      portefeuille: p.portefeuille, trimestres: x.trimestres, besoins: besoin.parTrimestre.map((b) => b.dev),
      squads: Array.from({ length: nombre }, () => effectifNominal(gabarit, pp)),
      trimestresExercice: trimestresDeExercice(exercice ?? annee, debutMois),
      trimestresEngages: Math.max(1, Math.ceil(pp.engagementMinMois / 3)),
      coutSquadAn: gabarit === null ? null : gabarit.coutAnnuel,
      // Dépassement converti en budget : même formule que le coût d'un lot (UX-E03-F06), avec les jours productifs du gabarit principal.
      coutDevTrimestre: coutDevTrimestre({ coefficientProjet: x.parametrage.budget.coefficientProjet, joursProductifsTrimestre: pp.joursProductifsTrimestre, coutJourSquad: coutMoyenJourSquad(x.portefeuille?.coutJourSquad, x.parametrage.budget.coutJourSquad) }),
    }, seuils))
  }
  return ok({ exercice: exercice ?? annee, fenetre: { annee, trimestres }, seuils, portefeuilles: lignes, bandeau: bandeauVueCapacitaire(lignes) })
}

export const lireVueCapacitaire =
  (deps: DepsCompositions & { horloge: { aujourdhui(): string } }) =>
  async (entree: EntreeVueCapacitaire = {}): Promise<Result<VueCapacitaireTrimestre, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireBudget')
    if (!acces.ok) return acces
    const capacite = exigerCapacite(deps)
    if (!capacite.ok) return capacite
    const budget = exigerBudget(deps)
    if (!budget.ok) return budget
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const roadmap = await calculerRoadmap(deps, { selection: lu.data.selection, composition: lu.data.composition })
    if (!roadmap.ok) return roadmap
    return calculerVueCapacitaire(deps, {
      portefeuilles: roadmap.valeur.vue.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, placements: p.placements, scenario: p.source.type === 'scenario' ? p.source.id : null })),
      annee: lu.data.annee, exercice: lu.data.exercice,
    })
  }
