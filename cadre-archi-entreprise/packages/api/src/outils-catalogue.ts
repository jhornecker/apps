import { PERMISSIONS, plafonnerResultat } from '@cadre/application'
import type { Role } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { catalogueDe, type EntreeCatalogue } from './catalogue.ts'
import { naturePermise, type Provenance, type ReglageProvenanceAutre } from './provenance.ts'

// UX-E18-F06 : le catalogue de tools est dérivé du catalogue d'API. Deux tools de découverte (`chercher_operation`, `appeler_operation`) atteignent toute lecture
// que l'appelant a le droit de faire ; `rechercher` est le tool de recherche globale. L'appel passe par la route (`inject`) avec le jeton de l'appelant :
// les droits, les refus et les 404 sont ceux de l'API, rien n'est décidé ici sauf « ce qui n'est jamais offert aux modèles ».

/** Domaines jamais offerts à un modèle (conversations du chat, administration du référentiel, périmètres) : figés par un test. */
export const DOMAINES_JAMAIS_EXPOSES: readonly string[] = ['chat', 'administration', 'perimetres']
/** Préfixes de chemin jamais offerts (annuaire des personnes, identité). */
export const CHEMINS_JAMAIS_EXPOSES: readonly string[] = ['/parametrage/', '/moi', '/sante']

export type ContexteOutils = {
  readonly roles: readonly Role[]
  readonly provenance: Provenance
  readonly reglageAutre: ReglageProvenanceAutre
  /** En-têtes à rejouer sur la route : le jeton de l'appelant (et l'en-tête interne pour l'assistant). */
  readonly entetes: Readonly<Record<string, string>>
}

const roleAutorise = (e: EntreeCatalogue, roles: readonly Role[]): boolean => {
  if (e.action === null) return false
  const permis: readonly string[] = PERMISSIONS[e.action]
  return roles.some((r) => permis.includes(r))
}

/** Une opération est visible si : hors listes « jamais exposés », sans fichier en sortie, nature permise à la provenance, rôle autorisé, et **lecture ou aperçu** (les commandes passent par F08). */
export const operationVisible = (e: EntreeCatalogue, ctx: Pick<ContexteOutils, 'roles' | 'provenance' | 'reglageAutre'>): boolean => {
  if (DOMAINES_JAMAIS_EXPOSES.includes(e.domaine)) return false
  if (CHEMINS_JAMAIS_EXPOSES.some((p) => e.chemin.startsWith(p))) return false
  if (e.sortie === 'fichier' || e.sortie === 'flux') return false
  if (e.nature === 'commande') return false
  if (!naturePermise(ctx.provenance, e.nature, ctx.reglageAutre)) return false
  return roleAutorise(e, ctx.roles)
}

export const operationsVisibles = (serveur: FastifyInstance, ctx: ContexteOutils): readonly EntreeCatalogue[] =>
  catalogueDe(serveur).filter((e) => operationVisible(e, ctx))

export type Outil = { readonly name: string; readonly description: string; readonly inputSchema: Record<string, unknown> }

export const OUTILS: readonly Outil[] = [
  {
    name: 'rechercher',
    description: "Recherche globale en plein texte dans tous les objets de Cadre (initiatives, applications, décisions, enjeux…). Sert à savoir « de quoi parle-t-on » : rend au plus 50 résultats avec identifiant, type et titre. Exemple : rechercher({ texte: \"CRM\" }), puis lire les objets trouvés avec appeler_operation.",
    inputSchema: { type: 'object', properties: { texte: { type: 'string', minLength: 1, maxLength: 200, description: 'Mot ou expression à chercher.' } }, required: ['texte'], additionalProperties: false },
  },
  {
    name: 'chercher_operation',
    description: "Découvre les lectures de Cadre que vous avez le droit de faire. Filtre par mot (ex. « lots », « budget », « agenda ») ; rend le nom de l'opération, son résumé et les paramètres attendus. Appelez ensuite appeler_operation avec ce nom.",
    inputSchema: { type: 'object', properties: { texte: { type: 'string', maxLength: 100, description: 'Mot à retrouver dans le nom ou le résumé (facultatif).' } }, additionalProperties: false },
  },
  {
    name: 'appeler_operation',
    description: "Appelle une lecture trouvée par chercher_operation. `parametres` porte les valeurs du chemin (ex. id) et de la requête. Les droits sont ceux de votre utilisateur : une partie refusée l'est aussi ici.",
    inputSchema: {
      type: 'object',
      properties: { operation: { type: 'string', maxLength: 100 }, parametres: { type: 'object', additionalProperties: { type: ['string', 'number', 'boolean'] } } },
      required: ['operation'],
      additionalProperties: false,
    },
  },
]

export type ResultatOutil = { readonly texte: string; readonly erreur: boolean; readonly statut: 'ok' | 'refuse' | 'erreur' | 'invalide' | 'inconnu' }

/** Délimite une donnée rendue à un client MCP externe (le chat de Cadre pose déjà ses propres balises). */
export const delimiter = (texte: string): string => `<donnee>${plafonnerResultat(texte).replaceAll('</donnee>', '<\\/donnee>')}</donnee>`
const ARGS_RECHERCHER = z.strictObject({ texte: z.string().min(1).max(200) })
const ARGS_CHERCHER = z.strictObject({ texte: z.string().max(100).optional() })
const ARGS_APPELER = z.strictObject({ operation: z.string().min(1).max(100), parametres: z.record(z.string(), z.union([z.string().max(500), z.number(), z.boolean()])).optional() })

const decrireEntree = (e: EntreeCatalogue): { operation: string; resume: string; domaine: string; parametres?: unknown } => {
  let parametres: unknown
  if (e.entree !== undefined) {
    try {
      const schema = z.toJSONSchema(e.entree, { io: 'input', unrepresentable: 'any', target: 'draft-2020-12' }) as Record<string, unknown>
      parametres = schema['properties']
    } catch { parametres = undefined }
  }
  return { operation: e.operation, resume: e.resume, domaine: e.domaine, ...(parametres === undefined ? {} : { parametres }) }
}

const appelerRoute = async (serveur: FastifyInstance, e: EntreeCatalogue, parametres: Record<string, string | number | boolean>, ctx: ContexteOutils): Promise<ResultatOutil> => {
  const restants = new Map(Object.entries(parametres))
  const chemin = e.chemin.replace(/:([A-Za-z_]+)/g, (_m, nom: string) => {
    const v = restants.get(nom)
    restants.delete(nom)
    return encodeURIComponent(String(v ?? ''))
  })
  const requete = new URLSearchParams([...restants].map(([k, v]): [string, string] => [k, String(v)]))
  const url = requete.size === 0 ? chemin : `${chemin}?${requete.toString()}`
  const r = await serveur.inject({ method: e.methode, url, headers: { ...ctx.entetes } })
  if (r.statusCode === 401 || r.statusCode === 403) return { texte: 'non_autorise', erreur: true, statut: 'refuse' }
  if (r.statusCode === 404) return { texte: 'objet_introuvable', erreur: true, statut: 'erreur' }
  if (r.statusCode >= 400) return { texte: r.statusCode >= 500 ? 'erreur_interne' : `requete_refusee_${String(r.statusCode)}`, erreur: true, statut: 'erreur' }
  return { texte: plafonnerResultat(r.body), erreur: false, statut: 'ok' }
}

/** Exécute un tool. Jamais d'exception ni de détail technique : un code court, comme l'API. */
export const appelerOutil = async (serveur: FastifyInstance, nom: string, args: unknown, ctx: ContexteOutils): Promise<ResultatOutil> => {
  if (nom === 'rechercher') {
    const a = ARGS_RECHERCHER.safeParse(args ?? {})
    if (!a.success) return { texte: 'arguments_invalides', erreur: true, statut: 'invalide' }
    const e = catalogueDe(serveur).find((x) => x.methode === 'GET' && x.chemin === '/recherche')
    if (e === undefined || !operationVisible(e, ctx)) return { texte: 'outil_inconnu', erreur: true, statut: 'inconnu' }
    return appelerRoute(serveur, e, { texte: a.data.texte }, ctx)
  }
  if (nom === 'chercher_operation') {
    const a = ARGS_CHERCHER.safeParse(args ?? {})
    if (!a.success) return { texte: 'arguments_invalides', erreur: true, statut: 'invalide' }
    const mot = a.data.texte?.toLowerCase()
    const liste = operationsVisibles(serveur, ctx)
      .filter((e) => mot === undefined || mot === '' || `${e.operation} ${e.resume} ${e.domaine}`.toLowerCase().includes(mot))
      .slice(0, 40)
      .map(decrireEntree)
    return { texte: plafonnerResultat(JSON.stringify(liste)), erreur: false, statut: 'ok' }
  }
  if (nom === 'appeler_operation') {
    const a = ARGS_APPELER.safeParse(args ?? {})
    if (!a.success) return { texte: 'arguments_invalides', erreur: true, statut: 'invalide' }
    // Opération inconnue, non exposée ou hors droits : même réponse, aucune fuite sur ce qui existe.
    const e = operationsVisibles(serveur, ctx).find((x) => x.operation === a.data.operation)
    if (e === undefined) return { texte: 'operation_inconnue', erreur: true, statut: 'inconnu' }
    return appelerRoute(serveur, e, a.data.parametres ?? {}, ctx)
  }
  return { texte: 'outil_inconnu', erreur: true, statut: 'inconnu' }
}
