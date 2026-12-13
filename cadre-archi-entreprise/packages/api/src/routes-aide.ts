import { composerUseCases, masquerExtensions, PERMISSIONS, type Action, type DepsApplication, type ErreurCommande, type UseCases } from '@cadre/application'
import { assainirChampsJournal, EXTENSIONS_PAR_DEFAUT, type Extension, type Result } from '@cadre/domaine'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { z } from 'zod'
import { actionLue, compterAlias, decrire, type NatureRoute } from './catalogue.ts'
import { CHEMINS, cheminAlias, cheminFastify, parametresDe } from './chemins.ts'
import { corpsErreur, statutHttp } from './erreurs.ts'

export type DepsRoutes = Omit<DepsApplication, 'identite'>

/** Ligne de journal d'un refus : route, code et raison seulement (jamais le corps de la requête, ni un contenu de document). */
export const journaliserRefus = (reponse: FastifyReply, evenement: string, erreur: unknown): void => {
  const e = (typeof erreur === 'object' && erreur !== null ? erreur : {}) as Record<string, unknown>
  const champs = Object.fromEntries(['code', 'raison', 'chemin', 'detail'].flatMap((k) => (typeof e[k] === 'string' ? [[k, e[k]]] : [])))
  console.warn(JSON.stringify(assainirChampsJournal({ evenement, route: reponse.request.url.split('?')[0], statut: reponse.statusCode, ...champs })))
}

/** Réponse commune : succès validé par le schéma de sortie, ou erreur traduite. */
export const repondre = async <S>(
  reponse: FastifyReply,
  resultat: Result<unknown, ErreurCommande>,
  sortie: z.ZodType<S>,
  succes = 200,
  extensions: readonly Extension[] = EXTENSIONS_PAR_DEFAUT,
): Promise<FastifyReply> => {
  if (!resultat.ok) {
    const statut = statutHttp(resultat.erreur)
    reponse.code(statut)
    journaliserRefus(reponse, 'commande_refusee', resultat.erreur)
    return reponse.send(corpsErreur(resultat.erreur))
  }
  const valide = sortie.safeParse(resultat.valeur)
  // Une sortie hors schéma est un défaut du serveur : rien n'en sort.
  if (!valide.success) {
    reponse.code(500)
    journaliserRefus(reponse, 'sortie_invalide', { code: 'sortie_invalide' })
    return reponse.send({ erreur: { code: 'sortie_invalide' } })
  }
  // Extension inactive : aucune trace dans la sortie (point unique `masquerExtensions`, après validation du schéma).
  return reponse.code(succes).send(masquerExtensions(valide.data, extensions))
}

export type Schema = z.ZodType<unknown>

/** Nature écrite d'une commande (RG-CAT-02) : les exports en POST ne font que lire, les prévisualisations calculent sans écrire. */
const natureDeCommande = (nom: string): NatureRoute => {
  if (/^(exporter|telecharger)/.test(nom)) return 'lecture'
  if (/^(previsualiser|apercu)/.test(nom)) return 'apercu'
  return 'commande'
}

/** Action de droits d'une lecture : le nom du cas d'usage que son gestionnaire appelle, s'il est dans `PERMISSIONS`. */
const actionDeLecture = (appeler: (cas: never, e: never) => unknown): Action | null => {
  const nom = actionLue(appeler)
  return nom !== null && nom in PERMISSIONS ? (nom as Action) : null
}

/**
 * Une route POST par commande : le corps est validé par zod, la route compose les use cases pour l'appelant
 * (son identité), appelle le use case et traduit le résultat. Aucune règle métier ici.
 */
export const commande = <E extends Schema, S>(
  serveur: FastifyInstance,
  deps: DepsRoutes,
  nom: keyof UseCases,
  entree: E,
  sortie: z.ZodType<S>,
  appeler: (cas: UseCases, e: z.infer<E>) => Promise<Result<unknown, ErreurCommande>>,
  options: { bodyLimit?: number; config?: object } = {},
): void => {
  const cible = CHEMINS[nom]
  const alias = cheminAlias(nom)
  decrire(serveur, {
    methode: cible?.methode ?? 'POST', chemin: cible?.chemin ?? alias, operation: nom, nature: natureDeCommande(nom), action: nom in PERMISSIONS ? (nom as Action) : null, entree, sortie,
    ...(cible === undefined ? {} : { alias }),
  })
  const gerer = (parametres: readonly string[], ancien: boolean) => async (req: FastifyRequest, reponse: FastifyReply): Promise<FastifyReply> => {
    // Un chemin par ressource : les valeurs du chemin sont reversées dans l'entrée et l'emportent sur le corps (RG-CAT-F11-4).
    const params = req.params as Record<string, string>
    const corps = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as object
    const lu = entree.safeParse(parametres.length === 0 ? req.body : { ...corps, ...Object.fromEntries(parametres.map((p) => [p, params[p]])) })
    if (!lu.success) {
      const [p] = lu.error.issues
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' } })
    }
    if (ancien && cible !== undefined) {
      compterAlias(serveur, alias)
      reponse.header('deprecation', 'true').header('link', `<${cible.chemin.replaceAll('::', ':').replaceAll(/(?<!:):([A-Za-z_]+)/g, '{$1}')}>; rel="successor-version"`)
    }
    const cas = composerUseCases({ ...deps, identite: req.identite })
    return repondre(reponse, await appeler(cas, lu.data), sortie, 200, deps.extensions)
  }
  if (cible === undefined) {
    serveur.post(alias, { ...options }, gerer([], false))
    return
  }
  serveur.route({ method: cible.methode, url: cheminFastify(cible.chemin), ...options, handler: gerer(parametresDe(cible.chemin), false) })
  serveur.post(alias, { ...options }, gerer([], true))
}

/** Une route GET par requête : paramètres de chemin et de requête validés par zod, puis use case, puis sortie validée. */
export const lecture = <E extends Schema, S>(
  serveur: FastifyInstance,
  deps: DepsRoutes,
  chemin: string,
  entree: E,
  sortie: z.ZodType<S>,
  appeler: (cas: UseCases, e: z.infer<E>) => Promise<Result<unknown, ErreurCommande>>,
): void => {
  decrire(serveur, { methode: 'GET', chemin, nature: 'lecture', action: actionDeLecture(appeler), entree, sortie })
  serveur.get(chemin, async (req, reponse) => {
    const lu = entree.safeParse({ ...(req.query as object), ...(req.params as object) })
    if (!lu.success) {
      const [p] = lu.error.issues
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' } })
    }
    const cas = composerUseCases({ ...deps, identite: req.identite })
    return repondre(reponse, await appeler(cas, lu.data), sortie, 200, deps.extensions)
  })
}

