import { z } from 'zod'
import { Personne } from './objets/commun.ts'
import { ScnId } from './id.ts'
import { CodeParametre } from './portefeuilles.ts'
import { DateIso } from './temps.ts'
import { initiativesDemarrees, placementsSouhaites, scenariosElus, type InitiativeScenario } from './scenarios.ts'
import type { PlacementScenario, Scenario, StatutScenario } from './objets/scenario.ts'

/** ID d'une composition enregistrée : `CMP-AAAA-NN` (numéro dans l'année). Pas un type d'objet : écrite une fois, jamais indexée. */
export const CmpId = z.string().regex(/^CMP-\d{4}-\d{2,}$/).brand<'CMP'>()
export type CmpId = z.infer<typeof CmpId>

/** Ce qu'un portefeuille affiche : l'ID d'un scénario, ou ses dates souhaitées (`souhaite`). */
export const Choix = z.union([ScnId, z.literal('souhaite')])
export type Choix = z.infer<typeof Choix>

/** Une ligne de sélection (tableau, jamais un dictionnaire : aucune clé du fichier ne dérive d'une donnée). */
export const SelectionPortefeuille = z.strictObject({ portefeuille: CodeParametre, choix: Choix })
export type SelectionPortefeuille = z.infer<typeof SelectionPortefeuille>

/**
 * Composition enregistrée : un scénario choisi par portefeuille, avec un titre. Son **état n'est jamais stocké** : il est recalculé à
 * la lecture (les scénarios changent). Seul le cliché fige l'état.
 */
export const Composition = z.strictObject({
  id: CmpId,
  titre: z.string().trim().min(1).max(200),
  auteur: Personne,
  date: DateIso,
  selection: z.array(SelectionPortefeuille).max(100),
})
export type Composition = z.infer<typeof Composition>

export const ETATS_ROADMAP = ['officielle', 'simulee', 'non_arbitree'] as const
export type EtatRoadmap = (typeof ETATS_ROADMAP)[number]

export type SourcePortefeuille =
  | { readonly type: 'scenario'; readonly id: ScnId; readonly statut: StatutScenario; readonly titre: string }
  | { readonly type: 'souhaite' }

export type VuePortefeuille = {
  readonly portefeuille: string
  readonly source: SourcePortefeuille
  /** Scénario élu du portefeuille (le plus petit ID s'il y en a plusieurs : l'alerte `plusieurs_elus` le signale à l'écran du scénario). */
  readonly elu: ScnId | null
  /** Le choix demandé était inutilisable (scénario inconnu, archivé ou d'un autre portefeuille) : le défaut est affiché. */
  readonly alerte: 'choix_invalide' | null
  /** Placements affichés : ceux du scénario, ou les dates souhaitées des initiatives du portefeuille. */
  readonly placements: readonly PlacementScenario[]
  /** Initiatives dont le placement vient d'un **démarrage décidé** (trait plein) ; vide quand un scénario est affiché. */
  readonly demarrees: readonly string[]
}

export type Roadmap = {
  readonly portefeuilles: readonly VuePortefeuille[]
  readonly etat: EtatRoadmap
  /** Ce qui explique l'état : portefeuilles qui affichent autre chose que leur élu, portefeuilles sans élu. */
  readonly raisons: { readonly simules: readonly string[]; readonly nonArbitres: readonly string[] }
}

export type EntreeComposition = {
  readonly portefeuilles: readonly string[]
  readonly scenarios: readonly Pick<Scenario, 'id' | 'titre' | 'statut' | 'portefeuille' | 'placements'>[]
  readonly initiatives: readonly InitiativeScenario[]
  /** Choix de l'utilisateur ; un portefeuille absent prend le défaut. */
  readonly selection?: readonly SelectionPortefeuille[] | undefined
  /** Jour courant : donne l'année de référence de « année suivante » (UX-E03-F08). */
  readonly aujourdhui?: DateIso | undefined
}

/**
 * RG-SCN-03 : état de la roadmap, calculé (jamais saisi), à partir de ce que chaque portefeuille **affiche** :
 * - `simulee` : au moins un portefeuille affiche autre chose que son scénario élu (un scénario non élu, ou ses dates souhaitées alors
 *   qu'il a un élu) ;
 * - sinon `non_arbitree` : au moins un portefeuille n'a aucun scénario élu (il affiche ses dates souhaitées) ;
 * - sinon `officielle`. Hypothèse : `simulee` l'emporte quand les deux conditions sont vraies (les raisons rendent les deux).
 */
export const etatRoadmap = (vues: readonly Pick<VuePortefeuille, 'portefeuille' | 'source' | 'elu'>[]): Roadmap['raisons'] & { readonly etat: EtatRoadmap } => {
  const simules = vues.filter((v) => (v.source.type === 'scenario' ? v.source.id !== v.elu : v.elu !== null)).map((v) => v.portefeuille)
  const nonArbitres = vues.filter((v) => v.elu === null).map((v) => v.portefeuille)
  let etat: EtatRoadmap
  if (simules.length > 0) etat = 'simulee'
  else if (nonArbitres.length > 0) etat = 'non_arbitree'
  else etat = 'officielle'
  return { etat, simules, nonArbitres }
}

/**
 * Compose la roadmap : un choix par portefeuille. Par défaut, le scénario élu ; sans élu, les dates souhaitées. Un choix inutilisable
 * (scénario inconnu, archivé, d'un autre portefeuille) ne bloque rien : le défaut s'affiche avec l'alerte `choix_invalide`.
 */
export const composerRoadmap = (entree: EntreeComposition): Roadmap => {
  const vues: VuePortefeuille[] = entree.portefeuilles.map((portefeuille) => {
    const elu = scenariosElus(entree.scenarios, portefeuille).toSorted((x, y) => Number(x > y) - Number(x < y))[0] ?? null
    const demande = entree.selection?.find((s) => s.portefeuille === portefeuille)?.choix
    let alerte: VuePortefeuille['alerte'] = null
    let cible: (typeof entree.scenarios)[number] | undefined
    if (demande !== undefined && demande !== 'souhaite') {
      const trouve = entree.scenarios.find((s) => s.id === demande)
      if (trouve?.portefeuille !== portefeuille || trouve.statut === 'archive') alerte = 'choix_invalide'
      else cible = trouve
    }
    if (demande !== 'souhaite' && cible === undefined) cible = entree.scenarios.find((s) => s.id === elu)
    const placements = cible === undefined ? placementsSouhaites(entree.initiatives, portefeuille, entree.aujourdhui) : cible.placements
    const demarrees = cible === undefined ? initiativesDemarrees(entree.initiatives, portefeuille) : []
    const source: SourcePortefeuille = cible === undefined ? { type: 'souhaite' } : { type: 'scenario', id: cible.id, statut: cible.statut, titre: cible.titre }
    return { portefeuille, source, elu, alerte, placements, demarrees }
  })
  const { etat, simules, nonArbitres } = etatRoadmap(vues)
  return { portefeuilles: vues, etat, raisons: { simules, nonArbitres } }
}
