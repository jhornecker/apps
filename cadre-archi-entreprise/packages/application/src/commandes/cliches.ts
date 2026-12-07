import { Cliche, CmpId, construireCliche, err, ok, SelectionPortefeuille, type BudgetCliche, type ClicheId, type NatureCliche, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { calculerRoadmap, type DepsCompositions } from '../requetes/compositions.ts'
import type { DepotDocumentsFiges } from '../ports/depot-documents-figes.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'
import { enEcriture } from './verrou.ts'

export type DepsCliches = DepsCompositions & { cliches?: DepotDocumentsFiges<Cliche> | undefined }

export const depotCliches = (deps: DepsCliches): Result<DepotDocumentsFiges<Cliche>, ErreurCommande> =>
  deps.cliches === undefined ? err(validation('cliches', 'depot_absent')) : ok(deps.cliches)

/** Numéro suivant dans l'année : `CMP-2026-01`, `CMP-2026-02`… (le plus grand numéro de l'année + 1). */
export const prochainIdFige = (prefixe: 'CMP' | 'CLI', annee: string, existants: readonly { readonly id: string }[]): string => {
  const motif = new RegExp(String.raw`^${prefixe}-${annee}-(\d+)$`)
  let max = 0
  for (const e of existants) max = Math.max(max, Number(motif.exec(e.id)?.[1] ?? 0))
  return `${prefixe}-${annee}-${String(max + 1).padStart(2, '0')}`
}

export const MOTIF_CLICHE_MAX = 500

const Entree = z.strictObject({
  motif: z.string().trim().min(1).max(MOTIF_CLICHE_MAX),
  selection: z.array(SelectionPortefeuille).max(100).optional(),
  composition: CmpId.optional(),
})

export type EntreeCreerCliche = { motif: string; selection?: readonly SelectionPortefeuille[] | undefined; composition?: string | undefined }

/**
 * Fige la roadmap affichée (la composition par défaut, une simulation passée en `selection` ou une composition enregistrée) avec un
 * **motif obligatoire** : `CLI-AAAA-NN`, écrit une fois, jamais modifié ni réindexé (RG-SCN-04). Création **manuelle seulement** :
 * aucun autre use case n'en crée. Réservée à l'architecte ; auteur et date viennent de l'identité et de l'horloge.
 */
export const creerCliche =
  (deps: DepsCliches) =>
  async (entree: EntreeCreerCliche): Promise<Result<Cliche, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerCliche')
    if (!acces.ok) return acces
    const depot = depotCliches(deps)
    if (!depot.ok) return depot
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.path[0] === 'motif' ? 'motif_requis' : 'valeur_invalide'))
    return enEcriture(() => figer(deps, depot.valeur, { motif: lu.data.motif, auteur: acces.valeur.id, selection: lu.data.selection, composition: lu.data.composition }))
  }

/** Contenu budget d'un snapshot de campagne (UX-E04-F04) : sa nature, l'éventuel snapshot restauré et la photo. */
export type BudgetAFiger = { readonly nature: NatureCliche; readonly officiel: boolean; readonly restaure: ClicheId | null; readonly budget: BudgetCliche }

export type EntreeFiger = {
  readonly motif: string
  readonly auteur: string
  readonly selection?: readonly SelectionPortefeuille[] | undefined
  readonly composition?: string | undefined
  readonly budget?: BudgetAFiger | undefined
}

/**
 * Construit et valide le cliché (composition par défaut, sélection ou composition enregistrée et, si `budget` est fourni, photo de la campagne) **sans rien écrire** :
 * `CLI-AAAA-NN` est le prochain ID libre. Sous le verrou d'écriture de l'appelant, l'ID reste libre jusqu'à `ajouter`.
 */
export const preparerCliche = async (deps: DepsCliches, depot: DepotDocumentsFiges<Cliche>, entree: EntreeFiger): Promise<Result<Cliche, ErreurCommande>> => {
  const calcul = await calculerRoadmap(deps, { selection: entree.selection, composition: entree.composition })
  if (!calcul.ok) return calcul
  const date = deps.horloge.aujourdhui()
  const id = prochainIdFige('CLI', date.slice(0, 4), await depot.lister()) as ClicheId
  const cliche = construireCliche({
    id, date, auteur: entree.auteur, motif: entree.motif, roadmap: calcul.valeur.vue, initiatives: calcul.valeur.initiatives,
    horodatage: deps.horloge.maintenant(),
    ...(entree.budget === undefined ? {} : { nature: entree.budget.nature, officiel: entree.budget.officiel, restaure: entree.budget.restaure, budget: entree.budget.budget }),
  })
  const valide = Cliche.safeParse(cliche)
  return valide.success ? ok(valide.data) : err(validation(valide.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
}

/**
 * Fige la roadmap (voir `preparerCliche`) : `CLI-AAAA-NN`, horodaté, écrit une fois. **À appeler sous le verrou d'écriture de l'appelant**
 * (`enEcriture` n'est pas réentrant). Interne : `creerCliche` l'appelle sans budget, les snapshots avec.
 */
export const figer = async (deps: DepsCliches, depot: DepotDocumentsFiges<Cliche>, entree: EntreeFiger): Promise<Result<Cliche, ErreurCommande>> => {
  const prepare = await preparerCliche(deps, depot, entree)
  if (!prepare.ok) return prepare
  const ajoute = await depot.ajouter(prepare.valeur)
  return ajoute.ok ? ok(ajoute.valeur) : ajoute
}
