import { champsBudgetPortefeuille, CodeParametre, err, ok, ParametresBudget, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget, type DepsExtensions } from '../extensions.ts'
import type { EcrivainParametragePortefeuilles, LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import type { Horloge } from '../ports/horloge.ts'
import { vueParametrageBudget, type ParametrageBudget } from '../requetes/parametrage-budget.ts'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'

export type DepsDefinirParametrageBudget = DepsSecurite & DepsExtensions & {
  horloge: Horloge
  portefeuilles?: LecteurParametragePortefeuilles | undefined
  ecrivainPortefeuilles?: EcrivainParametragePortefeuilles | undefined
}

/** Champs de budget d'un portefeuille : coût du j·h et enveloppes capex / opex. Le revex y est refusé (champ inconnu). */
const EntreePortefeuille = z.strictObject({ code: CodeParametre, coutJourSquad: champsBudgetPortefeuille.coutJourSquad, enveloppes: champsBudgetPortefeuille.enveloppes })

export type EntreeDefinirParametrageBudget = {
  /** Paramètres globaux (schéma `ParametresBudget`) ; les champs absents prennent leur défaut. */
  budget: unknown
  /** Portefeuilles à mettre à jour ; ceux qui ne sont pas listés gardent leurs valeurs. */
  portefeuilles?: unknown
}

/**
 * Définit le paramétrage du budget (UX-E03-F01) : exercice fiscal, coût moyen du j·h, enveloppes (par portefeuille : capex et opex ;
 * globales : capex, opex et revex), seuils de la vue capacitaire. Architecte seulement ; extension Budget exigée. Tout est validé
 * avant d'écrire : un paramètre invalide ne touche pas au fichier (le dernier paramétrage valide reste servi). Le reste du fichier
 * n'est pas modifié ; l'ancienne version passe dans l'historique.
 */
export const definirParametrageBudget =
  (deps: DepsDefinirParametrageBudget) =>
  async (entree: EntreeDefinirParametrageBudget): Promise<Result<ParametrageBudget, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirParametrageBudget')
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    if (deps.ecrivainPortefeuilles === undefined) return err(validation('', 'parametrage_non_modifiable'))
    const budget = ParametresBudget.safeParse(entree.budget)
    if (!budget.success) return err(validation(`budget.${budget.error.issues[0]?.path.join('.') ?? ''}`, budget.error.issues[0]?.message ?? 'valeur_invalide'))
    const liste = z.array(EntreePortefeuille).max(100).safeParse(entree.portefeuilles ?? [])
    if (!liste.success) return err(validation(`portefeuilles.${liste.error.issues[0]?.path.join('.') ?? ''}`, liste.error.issues[0]?.message ?? 'valeur_invalide'))
    const codes = liste.data.map((x) => x.code)
    if (new Set(codes).size !== codes.length) return err(validation('portefeuilles', 'code_en_double'))
    const courant = (await deps.portefeuilles?.lire())?.parametrage ?? PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT
    const inconnu = codes.find((c) => !courant.portefeuilles.some((x) => x.code === c))
    if (inconnu !== undefined) return err(validation('portefeuilles.code', 'portefeuille_inconnu'))
    const ecrit = await deps.ecrivainPortefeuilles.definirBudget({ budget: budget.data, portefeuilles: liste.data }, acces.valeur.id, deps.horloge.maintenant())
    if (!ecrit) return err(validation('portefeuilles.code', 'portefeuille_inconnu'))
    const etat = await deps.portefeuilles?.lire()
    return ok(vueParametrageBudget(etat?.parametrage ?? courant, etat?.erreur ?? null))
  }
