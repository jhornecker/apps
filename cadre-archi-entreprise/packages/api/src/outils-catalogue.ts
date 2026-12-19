import { parametresDe } from './chemins.ts'
import { PERMISSIONS, plafonnerResultat } from '@cadre/application'
import { JoursValorises, NatureTjm, type Role } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { catalogueDe, type EntreeCatalogue } from './catalogue.ts'
import { ARGS_CHERCHER_AGREGAT, ARGS_LIRE, chercherAgregat, lireGrappes, NOMS_AGREGATS, type Lecteur } from './agregats.ts'
import { trimestresEnCode, trimestresLisibles } from './trimestres-lisibles.ts'
import { paginerReponse, type DemandePage } from './pagination-outil.ts'
import { naturePermise, type Provenance, type ReglageProvenanceAutre } from './provenance.ts'

// UX-E18-F06 : le catalogue de tools est dérivé du catalogue d'API. Deux tools de découverte (`chercher_operation`, `appeler_operation`) atteignent toute lecture
// que l'appelant a le droit de faire ; `rechercher` est le tool de recherche globale. L'appel passe par la route (`inject`) avec le jeton de l'appelant :
// les droits, les refus et les 404 sont ceux de l'API, rien n'est décidé ici sauf « ce qui n'est jamais offert aux modèles ».

/** Domaines jamais offerts à un modèle (conversations du chat, administration du référentiel, périmètres) : figés par un test. */
export const DOMAINES_JAMAIS_EXPOSES: readonly string[] = ['chat', 'administration', 'perimetres']
/** Préfixes de chemin jamais offerts (annuaire des personnes, identité). */
export const CHEMINS_JAMAIS_EXPOSES: readonly string[] = ['/settings/', '/me', '/sante']

/** Restent lisibles en REST pour un client MCP (qui suis-je, l'API répond-elle), mais ne sont pas offerts comme tools. */
const CHEMINS_REST_LIBRES: readonly string[] = ['/me', '/sante']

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

/** Route fermée aux modèles et aux clients externes (provenances `autre` et `assistant`) : domaine ou chemin jamais exposé, ou sortie en fichier ou en flux. Le hook de provenance de l'API l'applique aussi aux appels REST directs, pas seulement aux tools. */
export const routeFermeeAuxModeles = (e: Pick<EntreeCatalogue, 'domaine' | 'chemin' | 'sortie'>): boolean =>
  // `/me` (sa propre identité) et `/sante` restent lisibles en REST : un client MCP s'en sert pour savoir qui il est ; les tools, eux, ne les offrent pas (voir `operationVisible`).
  DOMAINES_JAMAIS_EXPOSES.includes(e.domaine) || (!CHEMINS_REST_LIBRES.includes(e.chemin) && CHEMINS_JAMAIS_EXPOSES.some((p) => e.chemin.startsWith(p))) || e.sortie === 'fichier' || e.sortie === 'flux'

/** Une opération est visible si : hors listes « jamais exposés », sans fichier en sortie, nature permise à la provenance, rôle autorisé, et **lecture ou aperçu** (les commandes passent par F08). */
export const operationVisible = (e: EntreeCatalogue, ctx: Pick<ContexteOutils, 'roles' | 'provenance' | 'reglageAutre'>): boolean => {
  if (routeFermeeAuxModeles(e) || CHEMINS_JAMAIS_EXPOSES.some((p) => e.chemin.startsWith(p))) return false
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
    description: "Recherche globale en plein texte dans tous les objets de Cadre (initiatives, applications, décisions, enjeux…). Sert à savoir « de quoi parle-t-on » : rend au plus 50 résultats avec identifiant, type et titre. Les synonymes déclarés par le client (ex. « base client », « V360 » pour CRM) sont cherchés aussi : un résultat trouvé ainsi porte `via` (ex. \"V360 → CRM\"). Exemple : rechercher({ texte: \"CRM\" }), puis lire les objets trouvés avec appeler_operation.",
    inputSchema: { type: 'object', properties: { texte: { type: 'string', minLength: 1, maxLength: 200, description: 'Mot ou expression à chercher.' } }, required: ['texte'], additionalProperties: false },
  },
  {
    name: 'lire',
    description: "Lit d'un coup un à cinq objets par leur identifiant (INI-, APP-, ADR-/DEC-, ENJ-, G- pour un gap, CAP-, INS-, EXE-, REG-, NC-, TEC-, PTF:<code> pour un portefeuille, ex. PTF:soins) : la fiche et tout ce qui s'y rattache (pour une initiative : lots, totaux, dépendances, adhérences avec les autres initiatives, gouvernance, alertes). Les totaux d'une initiative (demandé avec accompagnement, accordé, CAPEX, OPEX, run, période) et le budget d'un portefeuille (enveloppe, arbitré, reste ou dépassement, équipes, initiatives par statut) sont calculés par Cadre : citez-les tels quels, ne les additionnez jamais vous-même. Pour un exercice (EXE-AAAA), la partie `synthese` donne le total unique (enveloppe globale, disponible, arbitré, engagé, reste à affecter) avec `definitions` : ne sommez pas les portefeuilles ; le disponible n'est pas la somme des enveloppes de portefeuille (la différence est la réserve non affectée). La fin de support d'une application est `finDeSupport` dans sa fiche (date, niveau, technologie qui la fixe : la même que la liste) ; l'année `finSupport` de l'objet n'est qu'une note saisie, ne la donnez pas comme date de fin de support. Les valeurs codées portent leur libellé à côté (etatLibelle, niveauLibelle) : citez le libellé, jamais le code. L'écart équipes d'un portefeuille (`equipes.ecart`) est ANNUEL ; `equipes.ecartTrimestre` est celui du trimestre `equipes.trimestre` (ce que le Flash montre) : ne divisez jamais vous-même, dites de quelle période est le chiffre. Si l'identifiant demandé n'existe pas (réponse introuvable), dites-le d'abord, puis proposez la liste avec chercher. Les parties sont résumées ; `detail` nomme celles à développer (ex. [\"documents\", \"historique\"]). Une partie que votre utilisateur n'a pas le droit de voir sort avec l'état « non_autorise » : dites-le, ne l'inventez pas. Exemple : lire({ ids: [\"APP-010\", \"INI-078\"] }).",
    inputSchema: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 5 }, detail: { type: 'array', items: { type: 'string' }, description: 'Parties à développer.' } }, required: ['ids'], additionalProperties: false },
  },
  {
    name: 'chercher',
    description: `Liste les objets d'un agrégat (${NOMS_AGREGATS.join(', ')}) qui répondent à des critères : statut, enjeu servi, texte contenu dans l'identifiant, le titre ou une colonne (recherche: "postgre" trouve PostgreSQL 14 ; pour une technologie, les produits proches de la liste endoflife.date sont rendus dans « produitsEndoflife »), égalité sur une colonne de la liste (egalite: { domaine: "Finance" }), plage sur une colonne (plages: [{ colonne: "echeance", a: "2026-12-31" }]), tags, signal calculé par le serveur (signal: "en_retard", initiatives seulement : échéance dépassée ou lot non livré dont la fin est passée, hors initiatives closes ou abandonnées ; chaque ligne porte signaux avec le motif, le lot et le trimestre depuis lequel elle est en retard : ne comparez jamais les dates vous-même ; signal: "porte_bloquee", initiatives dont la porte attend une décision ou un avis (motif : ajournee, decision_bloquante avec la décision, avis_manquant) ; signal: "hors_support" pour les applications hors support, finSupportAvant: "2027-12-31" pour celles dont la fin de support tombe au plus tard ce jour-là, fin déjà atteinte comprise : chaque ligne porte finSupport avec la date, si la fin est atteinte et la technologie qui la fixe). Initiatives : chaque ligne porte aussi « coutTotal » (coût total demandé, accompagnement compris) et « montantAccorde » (nul tant que rien n'est arbitré), calculés par Cadre ; elles servent au tri et aux plages (tri: { colonne: "coutTotal", ordre: "desc" } pour « les plus chères »), sans ouvrir les fiches une par une. Rend identifiant, titre, statut et colonnes ; au plus 50 lignes. L'agrégat portefeuille rend une ligne par portefeuille (id PTF:<code>, titre = libellé, statut = dedans / depasse / sans_enveloppe, colonnes = chiffres calculés par Cadre ; citez colonnes.etatLibelle (« dans l'enveloppe », « au-dessus de l'enveloppe », « sans enveloppe »), jamais le code) : chercher({ agregat: "portefeuille", criteres: { egalite: { titre: "Finance" } } }). Ensuite, lire les objets utiles avec lire. Exemple : chercher({ agregat: "initiative", criteres: { statut: "en_cours" } }).`,
    inputSchema: {
      type: 'object',
      properties: {
        agregat: { type: 'string', enum: [...NOMS_AGREGATS] },
        criteres: { type: 'object', properties: { recherche: { type: 'string', maxLength: 80 }, statut: { type: 'string' }, enjeu: { type: 'string' }, signal: { type: 'string', enum: ['en_retard', 'hors_support', 'porte_bloquee', 'sans_initiative_active'] }, statutBudget: { type: 'string', enum: ['entrant_roadmap', 'qualifiee', 'engagee', 'non_retenue', 'aucun'] }, finSupportAvant: { type: 'string', description: 'AAAA-MM-JJ : applications dont la fin de support tombe au plus tard ce jour-là.' }, egalite: { type: 'object', additionalProperties: { type: 'string' } }, plages: { type: 'array', items: { type: 'object', properties: { colonne: { type: 'string' }, de: { type: 'string' }, a: { type: 'string' } }, required: ['colonne'] } }, tags: { type: 'array', items: { type: 'string' } } } },
        tri: { type: 'object', properties: { colonne: { type: 'string' }, ordre: { type: 'string', enum: ['asc', 'desc'] } }, required: ['colonne'] },
        limite: { type: 'integer', minimum: 1, maximum: 50 },
      },
      required: ['agregat'],
      additionalProperties: false,
    },
  },
  {
    name: 'chercher_operation',
    description: "Découvre les lectures de Cadre que vous avez le droit de faire. Filtre par mot (ex. « lots », « budget », « agenda ») ; rend le nom de l'opération, son résumé et les paramètres attendus. Appelez ensuite appeler_operation avec ce nom.",
    inputSchema: { type: 'object', properties: { texte: { type: 'string', maxLength: 100, description: 'Mot à retrouver dans le nom ou le résumé (facultatif).' } }, additionalProperties: false },
  },
  {
    name: 'appeler_operation',
    description: "Appelle une lecture trouvée par chercher_operation. `parametres` porte les valeurs du chemin (ex. id) et de la requête. Les droits sont ceux de votre utilisateur : une partie refusée l'est aussi ici. Une réponse trop longue est paginée, jamais coupée : elle sort `{ pagination, donnees }` où pagination dit la liste découpée, le total, le nombre de lignes rendues et ce qui reste (`reste`) ; pour la suite, rappelez avec `decalage` = pagination.suivant (et `limite`, 200 au plus). Dites toujours à l'utilisateur combien de lignes restent.",
    inputSchema: {
      type: 'object',
      properties: { operation: { type: 'string', maxLength: 100 }, limite: { type: 'integer', minimum: 1, maximum: 200, description: 'Lignes par page (25 par défaut quand la réponse est longue).' }, decalage: { type: 'integer', minimum: 0, description: 'Nombre de lignes à sauter (page suivante : pagination.suivant).' }, parametres: { type: 'object', additionalProperties: { type: ['string', 'number', 'boolean'] } } },
      required: ['operation'],
      additionalProperties: false,
    },
  },
  {
    name: 'valoriser_charge',
    description: "Valorise une charge en jours en euros avec le TJM (tarif journalier moyen) saisi dans le Paramétrage du client : « 120 jours au tarif moyen des externes », « combien coûtent 40 jours internes sur Finance ». Arguments : `jours` (positif, deux décimales au plus), `nature` (`interne` ou `externe`), et facultativement `portefeuille` ou `equipe` (code ou libellé) ; le TJM le plus précis s'applique (équipe, puis portefeuille, puis global). Le montant est calculé par Cadre : citez-le avec son origine (`origineLibelle`, ex. « TJM externe du portefeuille Finance »), ne multipliez jamais vous-même. Résultat `tjm_non_renseigne` : dites que le TJM de cette nature n'est pas saisi dans le Paramétrage et n'en supposez aucun. `portefeuille_inconnu` ou `equipe_inconnue` : dites que le nom n'existe pas. Lecture seule : rien n'est écrit. Exemple : valoriser_charge({ jours: 120, nature: \"externe\" }).",
    inputSchema: {
      type: 'object',
      properties: {
        jours: { type: 'number', exclusiveMinimum: 0, maximum: 100000, description: 'Nombre de jours (deux décimales au plus).' },
        nature: { type: 'string', enum: ['interne', 'externe'] },
        portefeuille: { type: 'string', maxLength: 120, description: 'Code ou libellé du portefeuille (facultatif).' },
        equipe: { type: 'string', maxLength: 120, description: "Code ou libellé de l'équipe (facultatif)." },
      },
      required: ['jours', 'nature'],
      additionalProperties: false,
    },
  },
]

const ROUTE_DE_OUTIL: Readonly<Record<string, string>> = { rechercher: '/search', lire: '/objects/:id', chercher: '/objects', valoriser_charge: '/daily-rates/valuation' }

/** Tools offerts à cet appelant : un tool qui porte une lecture n'est listé que si cette lecture lui est visible (rôle et provenance). */
export const outilsOfferts = (serveur: FastifyInstance, ctx: Pick<ContexteOutils, 'roles' | 'provenance' | 'reglageAutre'>): readonly Outil[] =>
  OUTILS.filter((o) => {
    const chemin = ROUTE_DE_OUTIL[o.name]
    if (chemin === undefined) return true
    const e = catalogueDe(serveur).find((x) => x.methode === 'GET' && x.chemin === chemin)
    return e !== undefined && operationVisible(e, ctx)
  })

export type ResultatOutil = { readonly texte: string; readonly erreur: boolean; readonly statut: 'ok' | 'refuse' | 'erreur' | 'invalide' | 'inconnu' }

/** Délimite une donnée rendue à un client MCP externe (le chat de Cadre pose déjà ses propres balises). */
export const delimiter = (texte: string): string => `<donnee>${plafonnerResultat(texte).replaceAll('</donnee>', '<\\/donnee>')}</donnee>`
const ARGS_RECHERCHER = z.strictObject({ texte: z.string().min(1).max(200) })
const ARGS_CHERCHER = z.strictObject({ texte: z.string().max(100).optional() })
const ARGS_VALORISER = z.strictObject({ jours: JoursValorises, nature: NatureTjm, portefeuille: z.string().trim().min(1).max(120).optional(), equipe: z.string().trim().min(1).max(120).optional() })
const ARGS_APPELER = z.strictObject({ operation: z.string().min(1).max(100), limite: z.number().int().min(1).max(200).optional(), decalage: z.number().int().min(0).max(100_000).optional(), parametres: z.record(z.string(), z.union([z.string().max(500), z.number(), z.boolean()])).optional() })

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

/** `.` et `..` sont des segments de chemin que l'URL résout (`/objets/../x` devient `/x`) : un argument du modèle ne doit pas changer de route. */
const SEGMENT_POINT = /^\.{1,2}$/

const appelerRoute = async (serveur: FastifyInstance, e: EntreeCatalogue, parametres: Record<string, string | number | boolean>, ctx: ContexteOutils, page?: DemandePage): Promise<ResultatOutil> => {
  const nomsChemin = parametresDe(e.chemin)
  if (nomsChemin.some((n) => SEGMENT_POINT.test(String(parametres[n ?? ''] ?? '')))) return { texte: 'arguments_invalides', erreur: true, statut: 'invalide' }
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
  return { texte: page === undefined ? plafonnerResultat(r.body) : paginerReponse(r.body, page), erreur: false, statut: 'ok' }
}

/** Un refus métier de la valorisation (`tjm_non_renseigne`, `portefeuille_inconnu`, `equipe_inconnue`) est rendu par son code : le modèle doit pouvoir le dire. */
const appelerValorisation = async (serveur: FastifyInstance, e: EntreeCatalogue, a: z.infer<typeof ARGS_VALORISER>, ctx: ContexteOutils): Promise<ResultatOutil> => {
  const requete = new URLSearchParams({ jours: String(a.jours), nature: a.nature })
  if (a.portefeuille !== undefined) requete.set('portefeuille', a.portefeuille)
  if (a.equipe !== undefined) requete.set('equipe', a.equipe)
  const r = await serveur.inject({ method: e.methode, url: `${e.chemin}?${requete.toString()}`, headers: { ...ctx.entetes } })
  if (r.statusCode === 401 || r.statusCode === 403) return { texte: 'non_autorise', erreur: true, statut: 'refuse' }
  if (r.statusCode === 400 || r.statusCode === 422) {
    const code = codeDeRefus(r.body)
    return { texte: code ?? `requete_refusee_${String(r.statusCode)}`, erreur: true, statut: 'erreur' }
  }
  if (r.statusCode >= 400) return { texte: r.statusCode >= 500 ? 'erreur_interne' : `requete_refusee_${String(r.statusCode)}`, erreur: true, statut: 'erreur' }
  return { texte: plafonnerResultat(r.body), erreur: false, statut: 'ok' }
}

const CODES_VALORISATION: readonly string[] = ['tjm_non_renseigne', 'portefeuille_inconnu', 'equipe_inconnue']
const codeDeRefus = (corps: string): string | undefined => {
  try {
    const e = (JSON.parse(corps) as { erreur?: { code?: unknown; detail?: unknown } }).erreur
    return [e?.detail, e?.code].find((c): c is string => typeof c === 'string' && CODES_VALORISATION.includes(c))
  } catch { return undefined }
}

const lecteurDe = (serveur: FastifyInstance, ctx: ContexteOutils): Lecteur => async (chemin) => {
  const r = await serveur.inject({ method: 'GET', url: chemin, headers: { ...ctx.entetes } })
  return { statut: r.statusCode, corps: r.body }
}

/** Exécute un tool. Jamais d'exception ni de détail technique : un code court, comme l'API. */
export const appelerOutil = async (serveur: FastifyInstance, nom: string, args: unknown, ctx: ContexteOutils): Promise<ResultatOutil> => {
  const r = await appelerOutilBrut(serveur, nom, nom === 'chercher' ? trimestresEnCode(args) : args, ctx)
  return r.statut === 'ok' ? { ...r, texte: trimestresLisibles(r.texte) } : r
}

const appelerOutilBrut = async (serveur: FastifyInstance, nom: string, args: unknown, ctx: ContexteOutils): Promise<ResultatOutil> => {
  if (nom === 'rechercher') {
    const a = ARGS_RECHERCHER.safeParse(args ?? {})
    if (!a.success) return { texte: 'arguments_invalides', erreur: true, statut: 'invalide' }
    const e = catalogueDe(serveur).find((x) => x.methode === 'GET' && x.chemin === '/search')
    if (e === undefined || !operationVisible(e, ctx)) return { texte: 'outil_inconnu', erreur: true, statut: 'inconnu' }
    return appelerRoute(serveur, e, { texte: a.data.texte }, ctx)
  }
  if (nom === 'lire' || nom === 'chercher') {
    // Lire et chercher s'appuient sur les lectures de fiche et de liste : visibles, sinon l'outil n'existe pas pour cet appelant.
    const base = catalogueDe(serveur).find((x) => x.methode === 'GET' && x.chemin === (nom === 'lire' ? '/objects/:id' : '/objects'))
    if (base === undefined || !operationVisible(base, ctx)) return { texte: 'outil_inconnu', erreur: true, statut: 'inconnu' }
    if (nom === 'lire') {
      const a = ARGS_LIRE.safeParse(args ?? {})
      if (!a.success) return { texte: 'arguments_invalides', erreur: true, statut: 'invalide' }
      return { texte: await lireGrappes(a.data, lecteurDe(serveur, ctx)), erreur: false, statut: 'ok' }
    }
    const a = ARGS_CHERCHER_AGREGAT.safeParse(args ?? {})
    if (!a.success) return { texte: 'arguments_invalides', erreur: true, statut: 'invalide' }
    const r = await chercherAgregat(a.data, lecteurDe(serveur, ctx))
    return { texte: r.texte, erreur: r.statut !== 'ok', statut: r.statut }
  }
  if (nom === 'valoriser_charge') {
    const a = ARGS_VALORISER.safeParse(args ?? {})
    if (!a.success) return { texte: 'arguments_invalides', erreur: true, statut: 'invalide' }
    const e = catalogueDe(serveur).find((x) => x.methode === 'GET' && x.chemin === '/daily-rates/valuation')
    if (e === undefined || !operationVisible(e, ctx)) return { texte: 'outil_inconnu', erreur: true, statut: 'inconnu' }
    return appelerValorisation(serveur, e, a.data, ctx)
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
    return appelerRoute(serveur, e, a.data.parametres ?? {}, ctx, { limite: a.data.limite, decalage: a.data.decalage })
  }
  return { texte: 'outil_inconnu', erreur: true, statut: 'inconnu' }
}
