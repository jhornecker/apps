import { composerRevues, EntreeDefinirDocumentDecision, EntreeDefinirOptionsDecision, EntreeDemanderAvisRevue, EntreeForcerAttendu, EntreeModifierRevue, EntreePreparerRevue, EntreeProposerDecisionRevue, EntreeRendreDecisionRevue, EntreeRenseignerAttenduRevue, EntreeRetirerRevue, PERMISSIONS, type Action, type ErreurCommande, type UseCasesRevues } from '@cadre/application'
import { DecisionId, IniId, RevueEngagement, RevueIniId, type Result } from '@cadre/domaine'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { actionLue, compterAlias, decrire } from './catalogue.ts'
import { CHEMINS, cheminAlias, parametresDe } from './chemins.ts'
import { repondre, type DepsRoutes, type Schema } from './routes-aide.ts'
import { sortieObjet } from './routes-communs.ts'
import { SortieDecisionRevue, SortieRevues } from './routes-revues-sorties.ts'

// Revues d'engagement (UX-E21-R4, LLD § 8.10) : chemins en anglais, gestes à l'infinitif en dernier segment. Les use cases viennent de `composerRevues` : ils entreront dans
// `composerUseCases` (composition.ts, réservé à la refonte d'API, § 8.11) ; ces deux assistants sont alors remplacés par `commande` et `lecture` de routes-aide.ts.

type Cas = UseCasesRevues

const commandeRevue = <E extends Schema, S>(
  serveur: FastifyInstance, deps: DepsRoutes, nom: keyof Cas & Action, entree: E, sortie: z.ZodType<S>, appeler: (cas: Cas, e: z.infer<E>) => Promise<Result<unknown, ErreurCommande>>,
): void => {
  const cible = CHEMINS[nom]
  if (cible === undefined) throw new Error(`chemin manquant pour ${nom}`)
  const alias = cheminAlias(nom)
  decrire(serveur, { methode: cible.methode, chemin: cible.chemin, operation: nom, nature: 'commande', action: nom in PERMISSIONS ? nom : null, entree, sortie, alias })
  const gerer = (parametres: readonly string[], ancien: boolean) => async (req: FastifyRequest, reponse: FastifyReply): Promise<FastifyReply> => {
    const params = req.params as Record<string, string>
    const corps = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as object
    const lu = entree.safeParse(parametres.length === 0 ? req.body : { ...corps, ...Object.fromEntries(parametres.map((p) => [p, params[p]])) })
    if (!lu.success) {
      const [p] = lu.error.issues
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' } })
    }
    if (ancien) {
      compterAlias(serveur, alias)
      reponse.header('deprecation', 'true').header('link', `<${cible.chemin.replaceAll(/:([A-Za-z_]+)/g, '{$1}')}>; rel="successor-version"`)
    }
    const cas = composerRevues({ ...deps, identite: req.identite })
    return repondre(reponse, await appeler(cas, lu.data), sortie, 200, deps.extensions)
  }
  serveur.route({ method: cible.methode, url: cible.chemin, handler: gerer(parametresDe(cible.chemin), false) })
  serveur.post(alias, gerer([], true))
}

const lectureRevue = <E extends Schema, S>(
  serveur: FastifyInstance, deps: DepsRoutes, chemin: string, entree: E, sortie: z.ZodType<S>, appeler: (cas: Cas, e: z.infer<E>) => Promise<Result<unknown, ErreurCommande>>,
): void => {
  const nom = actionLue(appeler as (cas: never, e: never) => unknown)
  decrire(serveur, { methode: 'GET', chemin, nature: 'lecture', action: nom !== null && nom in PERMISSIONS ? (nom as Action) : null, entree, sortie })
  serveur.get(chemin, async (req, reponse) => {
    const lu = entree.safeParse({ ...(req.query as object), ...(req.params as object) })
    if (!lu.success) {
      const [p] = lu.error.issues
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' } })
    }
    const cas = composerRevues({ ...deps, identite: req.identite })
    return repondre(reponse, await appeler(cas, lu.data), sortie, 200, deps.extensions)
  })
}

const SortieResultatRevue = z.object({ revue: RevueEngagement, regularisation: z.boolean() })
const SortieRevueRetiree = z.object({ revue: RevueIniId })
const SortieAttendu = z.object({ revue: RevueIniId, code: z.string() })

export const enregistrerRoutesRevues = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  lectureRevue(serveur, deps, '/initiatives/:id/reviews', z.object({ id: IniId }), SortieRevues, (c, e) => c.lireRevues(e))
  commandeRevue(serveur, deps, 'preparerRevue', EntreePreparerRevue, SortieResultatRevue, (c, e) => c.preparerRevue(e))
  commandeRevue(serveur, deps, 'modifierRevue', EntreeModifierRevue, SortieResultatRevue, (c, e) => c.modifierRevue(e))
  commandeRevue(serveur, deps, 'retirerRevue', EntreeRetirerRevue, SortieRevueRetiree, (c, e) => c.retirerRevue(e))
  commandeRevue(serveur, deps, 'renseignerAttenduRevue', EntreeRenseignerAttenduRevue, SortieAttendu, (c, e) => c.renseignerAttenduRevue(e))
  commandeRevue(serveur, deps, 'forcerAttendu', EntreeForcerAttendu, SortieAttendu, (c, e) => c.forcerAttendu(e))
  commandeRevue(serveur, deps, 'demanderAvisArchitectureRevue', EntreeDemanderAvisRevue, sortieObjet, (c, e) => c.demanderAvisArchitectureRevue(e))
  commandeRevue(serveur, deps, 'proposerDecisionRevue', EntreeProposerDecisionRevue, sortieObjet, (c, e) => c.proposerDecisionRevue(e))
}

/** Décisions de comité liées à une revue (options, document, lecture, décision rendue). */
export const enregistrerRoutesDecisionsRevue = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  lectureRevue(serveur, deps, '/decisions/committee/:decision/review', z.object({ decision: DecisionId }), SortieDecisionRevue, (c, e) => c.lireDecisionRevue(e))
  commandeRevue(serveur, deps, 'definirOptionsDecision', EntreeDefinirOptionsDecision, sortieObjet, (c, e) => c.definirOptionsDecision(e))
  commandeRevue(serveur, deps, 'definirDocumentDecision', EntreeDefinirDocumentDecision, sortieObjet, (c, e) => c.definirDocumentDecision(e))
  commandeRevue(serveur, deps, 'rendreDecisionRevue', EntreeRendreDecisionRevue, sortieObjet, (c, e) => c.rendreDecisionRevue(e))
}
