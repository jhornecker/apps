import { ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type EnveloppeExercice, type ParametragePortefeuilles, type ParametresBudget, type Result } from '@cadre/domaine'
import { exigerBudget } from '../extensions.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type DepsParametrageBudget = DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

/** Paramétrage du budget : global, puis coût du j·h et enveloppes de chaque portefeuille (le revex n'existe que dans `budget.enveloppesGlobales`). */
export type ParametrageBudget = {
  readonly budget: ParametresBudget
  readonly portefeuilles: readonly { readonly code: string; readonly libelle: string; readonly coutJourSquad: number | null; readonly enveloppes: readonly EnveloppeExercice[] }[]
  readonly erreur: string | null
}

export const vueParametrageBudget = (p: ParametragePortefeuilles, erreur: string | null): ParametrageBudget => ({
  budget: p.budget,
  portefeuilles: p.portefeuilles.map((x) => ({ code: x.code, libelle: x.libelle, coutJourSquad: x.coutJourSquad, enveloppes: x.enveloppes })),
  erreur,
})

/** Exercice fiscal, coût moyen du j·h, enveloppes et seuils tels que paramétrés (extension Budget active, permission de lecture du budget). */
export const lireParametrageBudget =
  (deps: DepsParametrageBudget) =>
  async (): Promise<Result<ParametrageBudget, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireParametrageBudget')
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null }))
    return ok(vueParametrageBudget(etat.parametrage, etat.erreur ?? null))
  }
