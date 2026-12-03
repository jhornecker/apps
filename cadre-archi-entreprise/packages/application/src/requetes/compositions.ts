import {
  CmpId, composerRoadmap, err, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, SelectionPortefeuille,
  type Composition, type Initiative, type Roadmap, type Result, type ScnId, type StatutScenario,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { versInitiativeScenario } from '../commandes/scenarios-sync.ts'
import type { DepotDocumentsFiges } from '../ports/depot-documents-figes.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type DepsCompositions = DepsPortefeuilles & { compositions?: DepotDocumentsFiges<Composition> | undefined }

export const depotCompositions = (deps: DepsCompositions): Result<DepotDocumentsFiges<Composition>, ErreurCommande> =>
  deps.compositions === undefined ? err(validation('compositions', 'depot_absent')) : ok(deps.compositions)

export type ChoixPortefeuille = { readonly portefeuille: string; readonly scenarios: readonly { readonly id: ScnId; readonly titre: string; readonly statut: StatutScenario }[] }

export type VueRoadmap = Roadmap & {
  /** Composition enregistrée affichée, ou `null` : composition par défaut ou simulée à la volée. */
  readonly composition: { readonly id: CmpId; readonly titre: string } | null
  /** Pour chaque sélecteur : les scénarios qu'on peut y choisir (jamais les archives). */
  readonly choix: readonly ChoixPortefeuille[]
}

const Entree = z.strictObject({ selection: z.array(SelectionPortefeuille).max(100).optional(), composition: CmpId.optional() })

export type EntreeRoadmap = { selection?: readonly SelectionPortefeuille[] | undefined; composition?: string | undefined }

/**
 * Calcul commun de la lecture, du cliché et de la comparaison : la roadmap composée (défaut, sélection simulée ou composition
 * enregistrée), l'état calculé (RG-SCN-03) et les initiatives lues dans l'index. Aucun contrôle d'accès : l'appelant l'a fait.
 */
export const calculerRoadmap = async (deps: DepsCompositions, entree: EntreeRoadmap): Promise<Result<{ vue: VueRoadmap; initiatives: readonly Initiative[] }, ErreurCommande>> => {
  const lu = Entree.safeParse(entree)
  if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
  if (lu.data.selection !== undefined && lu.data.composition !== undefined) return err(validation('composition', 'selection_ou_composition'))
  let selection = lu.data.selection
  let enregistree: VueRoadmap['composition'] = null
  if (lu.data.composition !== undefined) {
    const depot = depotCompositions(deps)
    if (!depot.ok) return depot
    const c = await depot.valeur.lire(lu.data.composition)
    if (c === undefined) return err({ code: 'objet_introuvable', id: lu.data.composition })
    selection = c.selection
    enregistree = { id: c.id, titre: c.titre }
  }
  const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
  const scenarios = await tous(deps.index, 'scenario')
  const initiativesCompletes = await tous(deps.index, 'initiative')
  const initiatives = initiativesCompletes.map(versInitiativeScenario)
  const connus = etat.parametrage.portefeuilles.map((p) => p.code)
  const autres = [...new Set([...scenarios.map((s) => s.portefeuille), ...initiatives.flatMap((i) => (i.portefeuille === null ? [] : [i.portefeuille]))])].filter((c) => !connus.includes(c)).toSorted((x, y) => Number(x > y) - Number(x < y))
  const portefeuilles = [...connus, ...autres]
  const roadmap = composerRoadmap({ portefeuilles, scenarios, initiatives, selection, aujourdhui: deps.horloge.aujourdhui() })
  const choix = portefeuilles.map((portefeuille) => ({
    portefeuille,
    scenarios: scenarios
      .filter((s) => s.portefeuille === portefeuille && s.statut !== 'archive')
      .toSorted((a, b) => a.id.localeCompare(b.id))
      .map((s) => ({ id: s.id, titre: s.titre, statut: s.statut })),
  }))
  return ok({ vue: { ...roadmap, composition: enregistree, choix }, initiatives: initiativesCompletes })
}

/**
 * Compose la roadmap pour la lecture : la composition par défaut (scénarios élus ; dates souhaitées sans élu), une **sélection**
 * simulée passée par l'appelant (rien n'est écrit) ou une composition enregistrée. L'état est toujours calculé ici (RG-SCN-03),
 * jamais lu d'un fichier. Les portefeuilles sont ceux du paramétrage, puis ceux que les scénarios et les initiatives citent.
 */
export const lireRoadmap =
  (deps: DepsCompositions) =>
  async (entree: EntreeRoadmap = {}): Promise<Result<VueRoadmap, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRoadmap')
    if (!acces.ok) return acces
    const r = await calculerRoadmap(deps, entree)
    return r.ok ? ok(r.valeur.vue) : r
  }

/** Compositions enregistrées, les plus récentes d'abord. */
export const listerCompositions =
  (deps: DepsCompositions) =>
  async (): Promise<Result<readonly { id: CmpId; titre: string; auteur: string; date: string }[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerCompositions')
    if (!acces.ok) return acces
    const depot = depotCompositions(deps)
    if (!depot.ok) return depot
    const toutes = await depot.valeur.lister()
    return ok(toutes.toSorted((a, b) => (a.id < b.id ? 1 : -1)).map((c) => ({ id: c.id, titre: c.titre, auteur: c.auteur, date: c.date })))
  }
