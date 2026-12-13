import type { Descripteur } from './descripteur.ts'
import type { NomSecret, Secrets } from './secrets.ts'

/**
 * Variables d'environnement de chaque brique, construites UNE fois pour les deux pilotes (compose et kubernetes).
 * Les valeurs sont brutes : l'échappement propre à un format (`$` de l'interpolation Compose) et la façon de
 * référencer un secret (`${NOM}` du `.env`, `secretKeyRef` d'un Secret) sont l'affaire de chaque rendu.
 * Fonctions pures ; aucun secret en clair : seulement des références (`RefSecret`).
 */

export const PORT_API = 4000
export const PORT_RENDU = 8000
export const PORT_FRONT = 3000
export const PORT_MCP = 4100

/** Référence à un secret du client : obligatoire (le démarrage doit échouer sans lui) ou facultative. */
export type RefSecret = { readonly secret: NomSecret; readonly obligatoire: boolean }
export type ValeurEnv = string | RefSecret
export type EnvAbstrait = Record<string, ValeurEnv>

/** Adresses internes des briques entre elles : dépendent du pilote (noms de services) et de la topologie (localhost). */
export type Adresses = { readonly api: string; readonly rendu: string }

export const estRefSecret = (v: ValeurEnv): v is RefSecret => typeof v !== 'string'

/** Ajoute `nom` seulement si la valeur est définie (les variables vides laissent jouer les défauts de l'application). */
const si = (env: EnvAbstrait, nom: string, valeur: string | number | boolean | undefined): void => {
  if (valeur !== undefined) env[nom] = String(valeur)
}

const secretObligatoire = (secret: NomSecret): RefSecret => ({ secret, obligatoire: true })
const secretFacultatif = (secret: NomSecret): RefSecret => ({ secret, obligatoire: false })

const variablesOidcCommunes = (d: Descripteur): EnvAbstrait => ({ CADRE_OIDC_ISSUER: d.idp.issuer })

const variablesGroupes = (d: Descripteur): EnvAbstrait => ({
  CADRE_OIDC_CLAIM_GROUPES: d.idp.claim_groupes,
  CADRE_GROUPES_ARCHITECTE: d.idp.groupes.architecte.join(','),
  CADRE_GROUPES_DECIDEUR: d.idp.groupes.decideur.join(','),
  CADRE_GROUPES_PORTEUR: d.idp.groupes.porteur.join(','),
  CADRE_GROUPES_LECTEUR: d.idp.groupes.lecteur.join(','),
  CADRE_GROUPES_RESPONSABLE_PRODUCTION: d.idp.groupes.responsable_production.join(','),
})

/** Hub d'administration (UX-E15-F06) : URL à appeler et jeton propre au client. Consommées par UX-E15-F07, à venir. */
export type LienHub = { readonly url: string }

/**
 * Domaines toujours admis, pour TOUS les clients (CADRE_DOMAINES_OPERATEUR du spawner) : ceux de l'opérateur, pour
 * administrer ou dépanner chaque stack. Ajoutés à CADRE_DOMAINES_AUTORISES, jamais écrits dans client.yaml.
 */
export const unirDomaines = (client: readonly string[], operateur: readonly string[] = []): string[] => [...new Set([...client, ...operateur])]

export const variablesApi = (d: Descripteur, secrets: Secrets, adresses: Adresses, hub?: LienHub, domainesOperateur: readonly string[] = [], chargement: 'actif' | 'inactif' = 'inactif'): EnvAbstrait => {
  const { assistant: a, notifications: n, transcriptions: t } = d.offre
  const env: EnvAbstrait = {
    CADRE_REFERENTIEL: '/data/referentiel',
    CADRE_PREPARATION: '/data/preparation',
    // Index SQLite : dérivé et reconstruit à chaque démarrage, donc dans /tmp (seul dossier inscriptible).
    CADRE_INDEX: '/tmp/index.db',
    ...variablesOidcCommunes(d),
    CADRE_OIDC_AUDIENCE: d.idp.audience,
    ...variablesGroupes(d),
    CADRE_RENDU_URL: adresses.rendu,
    CADRE_RENDU_LANGUE: d.langue,
    CADRE_RENDU_CLIENT: d.code,
    CADRE_EXTENSIONS: d.offre.extensions.join(','),
    CADRE_LICENCE_PALIERS: d.offre.licence_paliers.join(','),
    CADRE_FUSEAU_HORAIRE: d.fuseau,
    CADRE_DOMAINES_AUTORISES: unirDomaines(d.domaines_autorises, domainesOperateur).join(','),
    // Verrou du chargement d'un jeu de données (réglage de l'opérateur, jamais du client) : inactif par défaut.
    CADRE_CHARGEMENT: chargement,
    CADRE_ASSISTANT_FOURNISSEUR: a.fournisseur,
  }
  if (secrets.CADRE_ASSISTANT_CLE !== undefined) env['CADRE_ASSISTANT_CLE'] = secretFacultatif('CADRE_ASSISTANT_CLE')
  si(env, 'CADRE_ASSISTANT_URL', a.url)
  si(env, 'CADRE_ASSISTANT_MODELE', a.modele)
  si(env, 'CADRE_ASSISTANT_MODELE_SIMPLE', a.modele_simple)
  si(env, 'CADRE_ASSISTANT_MODELE_ORCHESTRATION', a.modele_orchestration)
  si(env, 'CADRE_ASSISTANT_MODELE_ANALYSE', a.modele_analyse)
  si(env, 'CADRE_ASSISTANT_DELAI_MS', a.delai_ms)
  si(env, 'CADRE_ASSISTANT_MAX_JETONS', a.max_jetons)
  si(env, 'CADRE_ASSISTANT_REFLEXION', a.reflexion)
  env['CADRE_TRACES_IA'] = '/data/traces/ia.jsonl'
  env['CADRE_CONVERSATIONS'] = '/data/conversations'
  // Lots d'écriture par le MCP (UX-E14) : rangés avec les conversations, volume propre au client, purgés à 90 jours par l'application.
  env['CADRE_LOTS'] = '/data/conversations/lots'
  env['CADRE_CHAT_CONTEXTE_JETONS'] = String(a.chat_contexte_jetons)
  env['CADRE_CHAT_CONSERVATION_JOURS'] = String(a.chat_conservation_jours)
  env['CADRE_URL_PUBLIQUE'] = d.url
  env['CADRE_NOTIFICATION_MODE'] = n.mode
  si(env, 'CADRE_NOTIFICATION_EXPEDITEUR', n.expediteur)
  env['CADRE_NOTIFICATIONS_LANGUE'] = n.langue ?? d.langue
  env['CADRE_NOTIFICATIONS_INTERVALLE_MIN'] = String(n.intervalle_min)
  si(env, 'CADRE_GRAPH_TENANT', n.graph_tenant)
  si(env, 'CADRE_GRAPH_CLIENT_ID', n.graph_client_id)
  if (secrets.CADRE_GRAPH_CLIENT_SECRET !== undefined) env['CADRE_GRAPH_CLIENT_SECRET'] = secretFacultatif('CADRE_GRAPH_CLIENT_SECRET')
  env['CADRE_TRANSCRIPTIONS_DEFAUT'] = t.defaut
  si(env, 'CADRE_TEAMS_TENANT', t.teams_tenant)
  si(env, 'CADRE_TEAMS_CLIENT_ID', t.teams_client_id)
  if (secrets.CADRE_TEAMS_CLIENT_SECRET !== undefined) env['CADRE_TEAMS_CLIENT_SECRET'] = secretFacultatif('CADRE_TEAMS_CLIENT_SECRET')
  si(env, 'CADRE_TEAMS_ORGANISATEUR', t.teams_organisateur)
  si(env, 'CADRE_PLAUD_MCP_URL', t.plaud_url)
  if (secrets.CADRE_PLAUD_MCP_JETON !== undefined) env['CADRE_PLAUD_MCP_JETON'] = secretFacultatif('CADRE_PLAUD_MCP_JETON')
  si(env, 'CADRE_PLAUD_MCP_OUTIL', t.plaud_outil)
  si(env, 'CADRE_SMTP_HOTE', n.smtp_hote)
  si(env, 'CADRE_SMTP_PORT', n.smtp_port)
  si(env, 'CADRE_SMTP_TLS_IMPLICITE', n.smtp_tls_implicite)
  si(env, 'CADRE_SMTP_UTILISATEUR', n.smtp_utilisateur)
  if (secrets.CADRE_SMTP_MOT_DE_PASSE !== undefined) env['CADRE_SMTP_MOT_DE_PASSE'] = secretFacultatif('CADRE_SMTP_MOT_DE_PASSE')
  // Nom d'affichage du client (écran Paramétrage > Utilisateurs, UX-E15-F07) ; l'annuaire des personnes passe par le hub quand il est joignable.
  env['CADRE_CLIENT_NOM'] = d.nom
  env['CADRE_ANNUAIRE'] = hub === undefined ? 'aucun' : 'hub'
  if (hub !== undefined) {
    env['CADRE_HUB_URL'] = hub.url
    // Essai sur un poste : hub en http sur la machine hôte, joint depuis Docker Desktop (refusé par l'API sans ce drapeau).
    if (hub.url.startsWith('http://host.docker.internal')) env['CADRE_HUB_HTTP_DEV'] = 'oui'
    if (secrets.CADRE_HUB_JETON !== undefined) env['CADRE_HUB_JETON'] = secretFacultatif('CADRE_HUB_JETON')
  }
  return env
}

export const variablesFront = (d: Descripteur, adresses: Adresses): EnvAbstrait => {
  const env: EnvAbstrait = {
    NUXT_API_URL: adresses.api,
    CADRE_URL_PUBLIQUE: d.url,
    ...variablesOidcCommunes(d),
    CADRE_OIDC_CLIENT_ID: d.idp.client_id,
    CADRE_OIDC_CLIENT_SECRET: secretObligatoire('CADRE_OIDC_CLIENT_SECRET'),
    CADRE_OIDC_SCOPES: d.idp.scopes,
    CADRE_SESSION_CLE: secretObligatoire('CADRE_SESSION_CLE'),
  }
  si(env, 'CADRE_SESSION_DUREE', d.session_duree_s)
  return env
}

export const variablesMcp = (d: Descripteur): EnvAbstrait => {
  const m = d.offre.mcp
  const env: EnvAbstrait = {
    CADRE_MCP_AUDIENCE: m.audience ?? '',
    CADRE_MCP_URL: m.url ?? `${d.url.replace(/\/+$/, '')}/mcp`,
    CADRE_EXTENSIONS: d.offre.extensions.join(','),
    // Même IdP et mêmes groupes que l'API ; l'audience de l'API ne sert qu'à vérifier que celle du MCP en est distincte.
    ...variablesOidcCommunes(d),
    CADRE_OIDC_AUDIENCE: d.idp.audience,
    ...variablesGroupes(d),
  }
  si(env, 'CADRE_MCP_SCOPES', m.scopes)
  si(env, 'CADRE_MCP_ORIGINES', m.origines)
  si(env, 'CADRE_MCP_DEBIT_MAX', m.debit_max)
  si(env, 'CADRE_MCP_DEBIT_FENETRE_S', m.debit_fenetre_s)
  si(env, 'CADRE_MCP_REINDEX_S', m.reindex_s)
  return env
}

/** Rendu : gabarits propres au client (montés par le pilote sur `/gabarits`), sinon ceux de l'image. */
export const variablesRendu = (d: Descripteur): EnvAbstrait => (d.offre.gabarits_rendu ? { CADRE_RENDU_GABARITS: '/gabarits' } : {})
