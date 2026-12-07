import { z } from 'zod'
import { Personne } from './objets/commun.ts'
import { ScnId } from './id.ts'
import { CodeParametre } from './portefeuilles.ts'
import { DateIso } from './temps.ts'
import { placementsSouhaites, scenariosElus, type InitiativeScenario } from './scenarios.ts'
import { placementsDesInitiatives } from './lots-dates.ts'
import type { PlacementScenario, Scenario, StatutScenario } from './objets/scenario.ts'

/** ID d'une composition enregistrée : `CMP-AAAA-NN` (numéro dans l'année). Pas un type d'objet : écrite une fois, jamais indexée. */
export const CmpId = z.string().regex(/^CMP-\d{4}-\d{2,}$/).brand<'CMP'>()
export type CmpId = z.infer<typeof CmpId>

/**
 * Ce qu'un portefeuille affiche : l'ID d'un scénario, ses dates souhaitées (`souhaite`) ou les dates de ses initiatives (`initiatives`, le défaut
 * depuis UX-E12-F01 : démarrage de l'initiative et de ses lots, aucun scénario).
 */
export const Choix = z.union([ScnId, z.literal('souhaite'), z.literal('initiatives')])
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
  | { readonly type: 'initiatives' }

export type VuePortefeuille = {
  readonly portefeuille: string
  readonly source: SourcePortefeuille
  /** Scénario élu du portefeuille (le plus petit ID s'il y en a plusieurs : l'alerte `plusieurs_elus` le signale à l'écran du scénario). */
  readonly elu: ScnId | null
  /** Le choix demandé était inutilisable (scénario inconnu, archivé ou d'un autre portefeuille) : le défaut est affiché. */
  readonly alerte: 'choix_invalide' | null
  /** Placements affichés : ceux du scénario, les dates souhaitées ou les dates des initiatives du portefeuille. */
  readonly placements: readonly PlacementScenario[]
}

export type Roadmap = {
  readonly portefeuilles: readonly VuePortefeuille[]
  readonly etat: EtatRoadmap
  /** Ce qui explique l'état : portefeuilles qui n'affichent pas les dates des initiatives, portefeuilles qui ont une initiative à dater. */
  readonly raisons: { readonly simules: readonly string[]; readonly nonArbitres: readonly string[] }
}

export type EntreeComposition = {
  readonly portefeuilles: readonly string[]
  readonly scenarios: readonly Pick<Scenario, 'id' | 'titre' | 'statut' | 'portefeuille' | 'placements'>[]
  readonly initiatives: readonly InitiativeScenario[]
  /** Choix de l'utilisateur ; un portefeuille absent prend le défaut. */
  readonly selection?: readonly SelectionPortefeuille[] | undefined
}

/**
 * État de la roadmap, calculé (jamais saisi). Depuis UX-E12-F01, la référence est la source `initiatives` (dates des initiatives) :
 * - `simulee` : au moins un portefeuille affiche autre chose (un scénario, ou ses dates souhaitées) ;
 * - sinon `non_arbitree` : au moins un portefeuille a une initiative non abandonnée sans démarrage (« à dater ») ;
 * - sinon `officielle`. `simulee` l'emporte quand les deux conditions sont vraies (les raisons rendent les deux).
 * Ces états disparaissent avec la Roadmap refondue (F03) ; ils restent cohérents d'ici là.
 */
export const etatRoadmap = (
  vues: readonly Pick<VuePortefeuille, 'portefeuille' | 'source'>[],
  initiatives: readonly Pick<InitiativeScenario, 'statut' | 'portefeuille' | 'demarrage'>[] = [],
): Roadmap['raisons'] & { readonly etat: EtatRoadmap } => {
  const simules = vues.filter((v) => v.source.type !== 'initiatives').map((v) => v.portefeuille)
  const nonArbitres = vues
    .filter((v) => initiatives.some((i) => i.portefeuille === v.portefeuille && i.statut !== 'abandonnee' && (i.demarrage ?? null) === null))
    .map((v) => v.portefeuille)
  let etat: EtatRoadmap
  if (simules.length > 0) etat = 'simulee'
  else if (nonArbitres.length > 0) etat = 'non_arbitree'
  else etat = 'officielle'
  return { etat, simules, nonArbitres }
}

/**
 * Compose la roadmap : un choix par portefeuille. Par défaut (aucun choix, ou `initiatives`), les dates des initiatives ; un scénario ou
 * les dates souhaitées restent choisissables. Un choix inutilisable (scénario inconnu, archivé, d'un autre portefeuille) ne bloque rien :
 * le défaut s'affiche avec l'alerte `choix_invalide`.
 */
export const composerRoadmap = (entree: EntreeComposition): Roadmap => {
  const vues: VuePortefeuille[] = entree.portefeuilles.map((portefeuille) => {
    const elu = scenariosElus(entree.scenarios, portefeuille).toSorted((x, y) => Number(x > y) - Number(x < y))[0] ?? null
    const demande = entree.selection?.find((s) => s.portefeuille === portefeuille)?.choix
    let alerte: VuePortefeuille['alerte'] = null
    let cible: (typeof entree.scenarios)[number] | undefined
    if (demande !== undefined && demande !== 'souhaite' && demande !== 'initiatives') {
      const trouve = entree.scenarios.find((s) => s.id === demande)
      if (trouve?.portefeuille !== portefeuille || trouve.statut === 'archive') alerte = 'choix_invalide'
      else cible = trouve
    }
    if (demande === 'souhaite') {
      return { portefeuille, source: { type: 'souhaite' }, elu, alerte, placements: placementsSouhaites(entree.initiatives, portefeuille) }
    }
    if (cible !== undefined) {
      return { portefeuille, source: { type: 'scenario', id: cible.id, statut: cible.statut, titre: cible.titre }, elu, alerte, placements: cible.placements }
    }
    return { portefeuille, source: { type: 'initiatives' }, elu, alerte, placements: placementsDesInitiatives(entree.initiatives, portefeuille) }
  })
  const { etat, simules, nonArbitres } = etatRoadmap(vues, entree.initiatives)
  return { portefeuilles: vues, etat, raisons: { simules, nonArbitres } }
}
