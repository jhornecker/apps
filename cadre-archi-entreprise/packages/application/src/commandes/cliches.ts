import { Cliche, err, ok, type BudgetCliche, type ClicheId, type NatureCliche, type Result } from '@cadre/domaine'
import type { DepsPortefeuilles } from '../requetes/portefeuilles.ts'
import type { DepotDocumentsFiges } from '../ports/depot-documents-figes.ts'
import { validation, type ErreurCommande } from './commun.ts'

export type DepsCliches = DepsPortefeuilles & { cliches?: DepotDocumentsFiges<Cliche> | undefined }

export const depotCliches = (deps: DepsCliches): Result<DepotDocumentsFiges<Cliche>, ErreurCommande> =>
  deps.cliches === undefined ? err(validation('cliches', 'depot_absent')) : ok(deps.cliches)

/** Numéro suivant dans l'année : `CLI-2026-01`, `CLI-2026-02`… (le plus grand numéro de l'année + 1). */
export const prochainIdFige = (annee: string, existants: readonly { readonly id: string }[]): string => {
  const motif = new RegExp(String.raw`^CLI-${annee}-(\d+)$`)
  let max = 0
  for (const e of existants) max = Math.max(max, Number(motif.exec(e.id)?.[1] ?? 0))
  return `CLI-${annee}-${String(max + 1).padStart(2, '0')}`
}

export const MOTIF_CLICHE_MAX = 500

/** Contenu d'un snapshot de campagne (UX-E04-F04) : sa nature, l'éventuel snapshot restauré (ancien) et la photo. */
export type BudgetAFiger = { readonly nature: NatureCliche; readonly officiel: boolean; readonly restaure: ClicheId | null; readonly budget: BudgetCliche }

export type EntreeFiger = { readonly motif: string; readonly auteur: string; readonly budget: BudgetAFiger }

/**
 * Construit et valide le snapshot **sans rien écrire** : `CLI-AAAA-NN` est le prochain ID libre. Sous le verrou d'écriture de l'appelant,
 * l'ID reste libre jusqu'à `ajouter`. Plus aucune lecture de l'index : un snapshot ne coûte que sa photo budgétaire (UX-E12-L3).
 */
export const preparerCliche = async (deps: DepsCliches, depot: DepotDocumentsFiges<Cliche>, entree: EntreeFiger): Promise<Result<Cliche, ErreurCommande>> => {
  const date = deps.horloge.aujourdhui()
  const id = prochainIdFige(date.slice(0, 4), await depot.lister()) as ClicheId
  const valide = Cliche.safeParse({
    id, date, auteur: entree.auteur, motif: entree.motif, horodatage: deps.horloge.maintenant(),
    nature: entree.budget.nature, officiel: entree.budget.officiel, restaure: entree.budget.restaure, budget: entree.budget.budget,
  })
  return valide.success ? ok(valide.data) : err(validation(valide.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
}

/**
 * Fige le snapshot (voir `preparerCliche`) : `CLI-AAAA-NN`, horodaté, écrit une fois. **À appeler sous le verrou d'écriture de l'appelant**
 * (`enEcriture` n'est pas réentrant). Interne : les snapshots, les clôtures et le passage d'exercice l'appellent.
 */
export const figer = async (deps: DepsCliches, depot: DepotDocumentsFiges<Cliche>, entree: EntreeFiger): Promise<Result<Cliche, ErreurCommande>> => {
  const prepare = await preparerCliche(deps, depot, entree)
  if (!prepare.ok) return prepare
  const ajoute = await depot.ajouter(prepare.valeur)
  return ajoute.ok ? ok(ajoute.valeur) : ajoute
}
