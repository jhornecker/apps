import { contexteMontants, err, ExerciceId, ok, type ContexteMontants, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { situationDe } from './atterrissage-calcul.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import type { ParametragePerimetres } from '../ports/parametrage-perimetres.ts'
import { perimetreBudgetDe } from './perimetre-budget.ts'
import { exerciceCalcul } from './tjm-exercice.ts'

// Signal de dépassement projeté par portefeuille (UX-E36, Q2) : sert l'étape « Clôture et suivi ». Un signal, jamais une contrainte. Chaque initiative est lue comme sa fiche
// (`situationDe`) ; le front n'additionne rien. Seules comptent les initiatives actives d'un portefeuille qui ont un budget ; avec un exercice (celui demandé, sinon le plus récent
// ouvert) le budget est celui de l'exercice, sans exercice le coût de l'initiative.

export const EntreeLireSuiviConsomme = z.strictObject({ exercice: ExerciceId.optional() })
export type EntreeLireSuiviConsomme = z.input<typeof EntreeLireSuiviConsomme>

export const LigneSuiviConsomme = z.strictObject({
  portefeuille: z.string(),
  /** Initiatives actives avec un budget. */
  initiatives: z.number().int(),
  /** Parmi elles, celles dont l'atterrissage projeté dépasse le budget. */
  enDepassement: z.number().int(),
  /** Somme des dépassements projetés (euros, positif ou nul). */
  depassement: z.number(),
  /** Somme des marges projetées des initiatives qui ne dépassent pas (euros, positif ou nul). */
  marge: z.number(),
})
export const SuiviConsomme = z.strictObject({ exercice: ExerciceId.nullable(), portefeuilles: z.array(LigneSuiviConsomme), total: LigneSuiviConsomme.omit({ portefeuille: true }) })
export type SuiviConsomme = z.infer<typeof SuiviConsomme>

const FINALS = ['cloturee', 'abandonnee']

export const lireSuiviConsomme =
  (deps: DepsRequete & { perimetres?: ParametragePerimetres | undefined }) =>
  async (entree: EntreeLireSuiviConsomme): Promise<Result<SuiviConsomme, ErreurCommande>> => {
    const lu = EntreeLireSuiviConsomme.safeParse(entree)
    if (!lu.success) return err({ code: 'validation', chemin: lu.error.issues[0]?.path.join('.') ?? '', detail: 'valeur_invalide' })
    const acces = autoriser(deps, 'lireSuiviConsomme')
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const exercices = await tousVisibles(deps, 'exercice')
    const exercice = lu.data.exercice === undefined
      ? exercices.filter((x) => x.statut !== 'clos').toSorted((a, b) => (a.id < b.id ? 1 : -1))[0]
      : exercices.find((x) => x.id === lu.data.exercice)
    if (lu.data.exercice !== undefined && exercice === undefined) return err({ code: 'objet_introuvable', id: lu.data.exercice })
    const calcul = exercice === undefined ? null : await exerciceCalcul(deps, exercice)
    const par = new Map<string, { initiatives: number; enDepassement: number; depassement: number; marge: number }>()
    const dansLePerimetre = await perimetreBudgetDe(deps, acces.valeur)
    for (const i of await tousVisibles(deps, 'initiative')) {
      if (!dansLePerimetre(i) || FINALS.includes(i.statut) || i.portefeuille === null) continue
      const ctx: ContexteMontants | null = calcul === null ? null : contexteMontants(calcul, i.portefeuille, i.equipe)
      const s = situationDe(i, ctx)
      if (s.budget <= 0) continue
      const l = par.get(i.portefeuille) ?? { initiatives: 0, enDepassement: 0, depassement: 0, marge: 0 }
      l.initiatives += 1
      if (s.ecart > 0) { l.enDepassement += 1; l.depassement += s.ecart } else l.marge += -s.ecart
      par.set(i.portefeuille, l)
    }
    const portefeuilles = [...par.entries()].toSorted(([a], [b]) => (a < b ? -1 : 1)).map(([portefeuille, l]) => ({ portefeuille, ...l }))
    const total = portefeuilles.reduce((t, l) => ({ initiatives: t.initiatives + l.initiatives, enDepassement: t.enDepassement + l.enDepassement, depassement: t.depassement + l.depassement, marge: t.marge + l.marge }), { initiatives: 0, enDepassement: 0, depassement: 0, marge: 0 })
    return ok({ exercice: exercice?.id ?? null, portefeuilles, total })
  }
