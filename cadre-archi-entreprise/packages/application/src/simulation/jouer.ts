import { fusionnerSeuils, ok, type Result } from '@cadre/domaine'
import type { DepsApplication } from '../deps-application.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { DepotSimulation, indexDeSimulation, type DifferenceObjet } from './depot-simulation.ts'

/** Effet hors du dépôt d'objets qu'une commande a tenté pendant la simulation : **non exécuté**, seulement noté (LLD § 5.2, Q5). */
export type EffetSimule = 'notification' | 'fichier' | 'parametrage' | 'preparation'
export type ResultatSimulation = { readonly resultat: Result<unknown, ErreurCommande>; readonly differences: readonly DifferenceObjet[]; readonly effets: readonly EffetSimule[] }

/**
 * Dépendances à effet neutralisées : un mail n'est pas envoyé, un envoi n'est pas marqué, un fichier n'est pas déposé, un réglage n'est pas écrit (notifications,
 * portefeuilles, équipes, seuils de notation, idéation, périmètres), une réaction à une idée n'est pas posée, un lot d'import en revue ou un lot d'écriture
 * n'est pas réécrit, un document figé n'est pas ajouté, le journal de synchronisation n'est pas complété. Les lectures passent aux vraies dépendances.
 * Le reste (conversations, appel au modèle, source externe des cycles de vie) n'est pas neutralisé ici : une commande qui s'en sert n'est pas simulable et
 * doit être déclarée comme telle au catalogue (`EFFETS_COMMANDES`, sans aperçu). Toute nouvelle dépendance qui écrit hors du dépôt d'objets s'ajoute ici.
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
  ...(deps.ecrivainPortefeuilles === undefined ? {} : {
    ecrivainPortefeuilles: { ajouter: async () => { noter('parametrage'); return true }, remplacer: async () => { noter('parametrage'); return true } },
  }),
  ...(deps.ecrivainEquipes === undefined ? {} : {
    ecrivainEquipes: { ajouterEquipe: async () => { noter('parametrage'); return true }, remplacerEquipe: async () => { noter('parametrage'); return true } },
  }),
  ...(deps.seuilsNotation === undefined ? {} : ((seuils) => ({
    seuilsNotation: { lire: () => seuils.lire(), ecrire: async (saisie: unknown) => { noter('parametrage'); return fusionnerSeuils((await seuils.lire()).seuils, saisie) } },
  }))(deps.seuilsNotation)),
  ...(deps.parametrageIdees === undefined ? {} : ((p) => ({
    parametrageIdees: { lire: () => p.lire(), ecrire: async (reglages: Parameters<typeof p.ecrire>[0]) => { noter('parametrage'); return ok(reglages) } },
  }))(deps.parametrageIdees)),
  ...(deps.perimetres === undefined ? {} : ((p) => ({
    perimetres: { lire: () => p.lire(), ecrire: async () => { noter('parametrage'); return ok((await p.lire()).parametrage) } },
  }))(deps.perimetres)),
  ...(deps.reactions === undefined ? {} : ((r) => ({
    reactions: {
      soutiens: () => r.soutiens(),
      passees: (personne: string) => r.passees(personne),
      basculerSoutien: async () => { noter('parametrage'); return ok({ votes: 0, aVote: true }) },
      definirPassee: async () => { noter('parametrage'); return ok(undefined) },
      retirerIdee: async () => { noter('parametrage'); return ok(undefined) },
      ajouterSoutiens: async () => { noter('parametrage'); return ok([]) },
      retirerSoutiens: async () => { noter('parametrage'); return ok(undefined) },
    },
  }))(deps.reactions)),
  ...(deps.pairesRapprochement === undefined ? {} : ((r) => ({
    pairesRapprochement: {
      lire: () => r.lire(),
      decider: async () => { noter('parametrage'); return ok(undefined) },
      retirer: async () => { noter('parametrage'); return ok(undefined) },
    },
  }))(deps.pairesRapprochement)),
  preparation: {
    lire: (id) => deps.preparation.lire(id),
    lister: () => deps.preparation.lister(),
    identifiants: () => deps.preparation.identifiants(),
    creer: async () => { noter('preparation') },
    ecrire: async () => { noter('preparation') },
  },
  ...(deps.lots === undefined ? {} : ((l) => ({
    lots: { prochainId: () => l.prochainId(), lire: (proprietaire: string, id: string) => l.lire(proprietaire, id), lister: (proprietaire: string) => l.lister(proprietaire), ecrire: async () => { noter('parametrage') } },
  }))(deps.lots)),
  ...(deps.journalSynchronisation === undefined ? {} : ((j) => ({
    journalSynchronisation: { lire: () => j.lire(), ajouter: async () => undefined },
  }))(deps.journalSynchronisation)),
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
