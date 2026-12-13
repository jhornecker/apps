import { ok, type Result } from '@cadre/domaine'
import type { DepsApplication } from '../deps-application.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { DepotSimulation, indexDeSimulation, type DifferenceObjet } from './depot-simulation.ts'

/** Effet hors du dépôt d'objets qu'une commande a tenté pendant la simulation : **non exécuté**, seulement noté (LLD § 5.2, Q5). */
export type EffetSimule = 'notification' | 'fichier' | 'parametrage'
export type ResultatSimulation = { readonly resultat: Result<unknown, ErreurCommande>; readonly differences: readonly DifferenceObjet[]; readonly effets: readonly EffetSimule[] }

/**
 * Dépendances à effet neutralisées : un mail n'est pas envoyé, un envoi n'est pas marqué, un fichier n'est pas déposé, un réglage n'est pas écrit,
 * un document figé n'est pas ajouté. Les lectures passent aux vraies dépendances. Le reste (lots d'écriture, conversations, appel au modèle)
 * n'est pas neutralisé ici : une commande qui s'en sert n'est pas simulable et doit être déclarée comme telle au catalogue.
 */
type Cliches = NonNullable<DepsApplication['cliches']>
const clichesNeutralises = (base: Cliches, noter: (e: EffetSimule) => void): Cliches => ({
  lister: () => base.lister(),
  lire: (id) => base.lire(id),
  ajouter: async (document) => { noter('fichier'); return ok(document) },
})

const depsNeutralisees = (deps: DepsApplication, noter: (e: EffetSimule) => void): Partial<DepsApplication> => ({
  notification: { envoyer: async () => { noter('notification'); return ok(undefined) } },
  envois: { dejaEnvoyees: (cles) => deps.envois.dejaEnvoyees(cles), marquer: async () => undefined },
  parametrage: {
    lireReglages: () => deps.parametrage.lireReglages(),
    lirePreferences: () => deps.parametrage.lirePreferences(),
    ecrireReglages: async () => { noter('parametrage') },
    ecrirePreference: async () => { noter('parametrage') },
  },
  documents: {
    deposer: async (id, extension) => { noter('fichier'); return `documents/${id}/simulation${extension}` },
    supprimer: async () => undefined,
    lire: (chemin) => deps.documents.lire(chemin),
  },
  ...(deps.cliches === undefined ? {} : { cliches: clichesNeutralises(deps.cliches, noter) }),
})

/**
 * Joue une commande **à blanc** : les cas d'usage sont composés (par `composer`) avec le dépôt de simulation, l'index de simulation et les dépendances à effet
 * neutralisées, pour l'identité de la requête. Rien n'est écrit dans le vrai dépôt ni dans le vrai index, aucun mail ne part, aucun fichier n'est déposé.
 * `composer` est passé en paramètre pour que ce fichier ne dépende pas de la composition (la composition s'en sert).
 */
export const simulerAvec = async <C>(deps: DepsApplication, composer: (d: DepsApplication) => C, jouer: (cas: C) => Promise<Result<unknown, ErreurCommande>>): Promise<ResultatSimulation> => {
  const depot = new DepotSimulation(deps.depot)
  const effets = new Set<EffetSimule>()
  const cas = composer({ ...deps, ...depsNeutralisees(deps, (e) => effets.add(e)), depot, index: indexDeSimulation(deps.index) })
  const resultat = await jouer(cas)
  return { resultat, differences: resultat.ok ? await depot.differences() : [], effets: [...effets] }
}
