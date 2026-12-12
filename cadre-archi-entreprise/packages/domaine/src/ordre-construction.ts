import { comparerIds } from './ordre-ids.ts'
import type { Priorite } from './priorisation.ts'
import { indexDe, type Trimestre } from './temps.ts'

/**
 * Ordre de construction (vue « ordre » de l'écran Adhérences, contrat `OrdreConstruction` de l'application) : fonction **pure et déterministe**.
 * - Les dépendances donnent l'ordre : un nœud vient au rang qui suit le plus tardif de ses prérequis (plus long chemin, rang 1 sans prérequis).
 * - Un cycle de dépendances (composante fortement connexe de deux nœuds ou plus) n'est pas ordonné : il part dans `bloques`. Il garde pourtant
 *   sa place dans le calcul des rangs, pour que ce qui l'attend passe après lui ; les rangs restés vides sont ensuite resserrés (1, 2, 3…).
 * - Les adhérences ne donnent pas d'ordre et ne déplacent personne : elles regroupent, dans un même rang, les nœuds adhérents (de proche en proche).
 *   Deux adhérents de rangs différents restent séparés : la dépendance l'emporte. Regrouper au rang du plus tardif fabriquerait de faux cycles.
 * - Tri, dans un rang comme dans un groupe : priorité (P1 d'abord), puis démarrage le plus tôt (non placé en dernier), puis ID. Un groupe se range
 *   selon son premier membre.
 */

export type NoeudOrdre = { readonly id: string; readonly priorite: Priorite; readonly demarrage: Trimestre | null }
/** `source` attend `cible` (cible est le prérequis). */
export type ArcPrerequis = { readonly source: string; readonly cible: string }
export type PaireAdherente = { readonly a: string; readonly b: string }

export type OrdreCalcule<N extends NoeudOrdre> = {
  /** Rangs consécutifs à partir de 1 ; chaque groupe est un nœud seul ou un ensemble d'adhérents (deux nœuds ou plus), déjà triés. */
  readonly niveaux: readonly { readonly rang: number; readonly groupes: readonly (readonly N[])[] }[]
  /** Cycles de dépendances, membres triés. */
  readonly bloques: readonly (readonly N[])[]
}

const RANG_PRIORITE: Readonly<Record<Priorite, number>> = { p1: 0, p2: 1, p3: 2 }

/** Non placé : après tout trimestre. */
const rangDemarrage = (n: NoeudOrdre): number => (n.demarrage === null ? Number.MAX_SAFE_INTEGER : indexDe(n.demarrage))

/** Ordre d'affichage dans un rang : priorité, puis démarrage (non placé en dernier), puis ID. */
export const comparerNoeudsOrdre = (x: NoeudOrdre, y: NoeudOrdre): number =>
  RANG_PRIORITE[x.priorite] - RANG_PRIORITE[y.priorite]
  || rangDemarrage(x) - rangDemarrage(y)
  || comparerIds(x.id, y.id)

const trierGroupe = <N extends NoeudOrdre>(g: readonly N[]): readonly N[] => [...g].sort(comparerNoeudsOrdre)
const trierGroupes = <N extends NoeudOrdre>(gs: readonly (readonly N[])[]): readonly (readonly N[])[] =>
  gs.map(trierGroupe).sort((x, y) => comparerNoeudsOrdre(x[0] as N, y[0] as N))

type CadreTarjan = { id: string; i: number }

type EtatTarjan = {
  readonly index: Map<string, number>
  readonly bas: Map<string, number>
  readonly surPile: Set<string>
  readonly pile: string[]
  readonly resultat: string[][]
  compteur: number
}

const empiler = (e: EtatTarjan, travail: CadreTarjan[], id: string): void => {
  e.index.set(id, e.compteur); e.bas.set(id, e.compteur); e.compteur += 1; e.pile.push(id); e.surPile.add(id)
  travail.push({ id, i: 0 })
}

/** Avance d'un voisin ; renvoie `false` quand le cadre n'a plus de voisin à explorer. */
const explorerVoisin = (e: EtatTarjan, travail: CadreTarjan[], cadre: CadreTarjan, voisins: readonly string[]): boolean => {
  if (cadre.i >= voisins.length) return false
  const w = voisins[cadre.i] as string
  cadre.i += 1
  if (!e.index.has(w)) empiler(e, travail, w)
  else if (e.surPile.has(w)) e.bas.set(cadre.id, Math.min(e.bas.get(cadre.id) as number, e.index.get(w) as number))
  return true
}

/** Clôt un cadre : remonte son bas au parent et extrait la composante si le cadre en est la racine. */
const cloreCadre = (e: EtatTarjan, travail: CadreTarjan[], cadre: CadreTarjan): void => {
  travail.pop()
  const parent = travail[travail.length - 1]
  if (parent !== undefined) e.bas.set(parent.id, Math.min(e.bas.get(parent.id) as number, e.bas.get(cadre.id) as number))
  if (e.bas.get(cadre.id) !== e.index.get(cadre.id)) return
  const c: string[] = []
  let w: string | undefined
  do {
    w = e.pile.pop() as string
    e.surPile.delete(w)
    c.push(w)
  } while (w !== cadre.id)
  e.resultat.push(c)
}

/** Composantes fortement connexes (Tarjan, itératif), dans un ordre déterministe (IDs triés). */
const composantes = (ids: readonly string[], suivants: ReadonlyMap<string, readonly string[]>): string[][] => {
  const e: EtatTarjan = { index: new Map(), bas: new Map(), surPile: new Set(), pile: [], resultat: [], compteur: 0 }
  for (const depart of ids) {
    if (e.index.has(depart)) continue
    const travail: CadreTarjan[] = []
    empiler(e, travail, depart)
    while (travail.length > 0) {
      const cadre = travail[travail.length - 1] as CadreTarjan
      if (!explorerVoisin(e, travail, cadre, suivants.get(cadre.id) ?? [])) cloreCadre(e, travail, cadre)
    }
  }
  return e.resultat
}

export const calculerOrdreConstruction = <N extends NoeudOrdre>(
  noeuds: readonly N[], prerequis: readonly ArcPrerequis[], adherences: readonly PaireAdherente[],
): OrdreCalcule<N> => {
  const parId = new Map(noeuds.map((n) => [n.id, n] as const))
  const ids = [...parId.keys()].sort(comparerIds)
  const suivants = new Map<string, string[]>(ids.map((id) => [id, []]))
  for (const p of prerequis) {
    const liste = suivants.get(p.source)
    if (liste === undefined || !parId.has(p.cible) || p.source === p.cible || liste.includes(p.cible)) continue
    liste.push(p.cible)
  }
  for (const l of suivants.values()) l.sort(comparerIds)

  // Tarjan rend les composantes prérequis d'abord : le rang d'une composante se calcule donc en une passe.
  const comps = composantes(ids, suivants)
  const compDe = new Map<string, number>()
  comps.forEach((c, k) => c.forEach((id) => compDe.set(id, k)))
  const rangComp: number[] = []
  comps.forEach((c, k) => {
    let rang = 1
    for (const id of c) for (const w of suivants.get(id) ?? []) {
      const kw = compDe.get(w) as number
      if (kw !== k) rang = Math.max(rang, (rangComp[kw] as number) + 1)
    }
    rangComp[k] = rang
  })

  const bloques = comps.filter((c) => c.length > 1).map((c) => c.map((id) => parId.get(id) as N))
  const ordonnes = comps.filter((c) => c.length === 1).map((c) => c[0] as string)
  const rangsBruts = [...new Set(ordonnes.map((id) => rangComp[compDe.get(id) as number] as number))].sort((x, y) => x - y)

  // Ensembles d'adhérents : union-find, restreint aux paires de même rang brut parmi les nœuds ordonnés.
  const parent = new Map(ordonnes.map((id) => [id, id]))
  const racine = (id: string): string => {
    let r = id
    while (parent.get(r) !== r) r = parent.get(r) as string
    parent.set(id, r)
    return r
  }
  const rangDe = (id: string): number => rangComp[compDe.get(id) as number] as number
  for (const { a, b } of adherences) {
    if (!parent.has(a) || !parent.has(b) || a === b || rangDe(a) !== rangDe(b)) continue
    const [ra, rb] = [racine(a), racine(b)]
    if (ra !== rb) parent.set(comparerIds(ra, rb) < 0 ? rb : ra, comparerIds(ra, rb) < 0 ? ra : rb)
  }

  const niveaux = rangsBruts.map((brut, k) => {
    const groupes = new Map<string, N[]>()
    for (const id of ordonnes) {
      if (rangDe(id) !== brut) continue
      const r = racine(id)
      groupes.set(r, [...(groupes.get(r) ?? []), parId.get(id) as N])
    }
    return { rang: k + 1, groupes: trierGroupes([...groupes.values()]) }
  })
  return { niveaux, bloques: trierGroupes(bloques) }
}
