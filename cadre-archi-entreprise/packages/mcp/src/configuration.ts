import { decrireErreurConfiguration, lireParametres, type Configuration } from '@cadre/application'
import { lireDomainesMessagerie, EXTENSIONS, EXTENSIONS_PAR_DEFAUT, ROLES, type Extension, type Role } from '@cadre/domaine'

export type ConfigurationMcp = {
  readonly hote: string
  readonly port: number
  readonly racineReferentiel: string
  /** Index SQLite propre au serveur MCP (dérivé, jetable, reconstruit depuis les fichiers du référentiel). */
  readonly fichierIndex: string
  /** Intervalle de reconstruction de l'index, en secondes (fraîcheur des données face aux écritures de l'API). */
  readonly reindexationS: number
  /** Extensions actives (même réglage que l'API) : une extension inactive ne laisse aucune trace dans les réponses. */
  readonly extensions: readonly Extension[]
  /** URL publique du point d'accès MCP. */
  readonly url: string
  /** Audience attendue dans les jetons : **distincte** de celle de l'API. */
  readonly audience: string
  readonly emetteur: string
  readonly claimGroupes: string
  readonly groupes: Readonly<Record<Role, readonly string[]>>
  /** Scopes annoncés aux clients (métadonnées de la ressource) : informatifs, le rôle vient des groupes. */
  readonly scopes: readonly string[]
  readonly origines: readonly string[]
  readonly debit: { readonly max: number; readonly fenetreMs: number }
  /** Domaines de messagerie autorisés (UX-E15-F08, même variable que l'API) : vide = aucun filtre. */
  readonly domainesAutorises: readonly string[]
}

/** Le serveur est actif seulement si ses réglages d'identité sont renseignés : sinon il le dit et s'arrête sans erreur. */
export type EtatMcp =
  | { readonly actif: true; readonly configuration: ConfigurationMcp }
  | { readonly actif: false; readonly raison: 'audience_absente' | 'url_absente' | 'emetteur_absent' }

/** Erreur de démarrage : message lisible, aucune valeur de paramètre. */
export class ErreurDemarrageMcp extends Error {}

const entierEntre = (min: number, max: number) => (v: string) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min && n <= max ? undefined : `entier entre ${String(min)} et ${String(max)} attendu`
}

const urlSure = (v: string): string | undefined => {
  try {
    const u = new URL(v)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
    return u.protocol === 'https:' || (local && u.protocol === 'http:') ? undefined : 'URL https attendue'
  } catch {
    return 'URL attendue'
  }
}

/** Point d'accès : https (ou localhost), sans identifiants, sans paramètres ni fragment. */
const urlMcp = (v: string): string | undefined => {
  const base = urlSure(v)
  if (base !== undefined) return base
  const u = new URL(v)
  return u.username === '' && u.password === '' && u.search === '' && u.hash === '' ? undefined : 'URL sans identifiants, paramètres ni fragment attendue'
}

const liste = (v: string | undefined): readonly string[] => (v ?? '').split(',').map((g) => g.trim()).filter((g) => g !== '')

const origine = (v: string): string | undefined => {
  try {
    const u = new URL(v)
    return u.origin === v ? undefined : 'origines (schéma, hôte, port) séparées par des virgules attendues'
  } catch {
    return 'origines (schéma, hôte, port) séparées par des virgules attendues'
  }
}

/**
 * Lit la configuration du serveur MCP. Sans audience, sans URL publique ou sans émetteur, le serveur est **inactif** (la raison
 * est rendue) ; une valeur présente mais invalide refuse le démarrage (exception), comme l'API.
 */
export const lireConfigurationMcp = async (source: Configuration): Promise<EtatMcp> => {
  if ((await source.lire('CADRE_MCP_AUDIENCE')) === undefined) return { actif: false, raison: 'audience_absente' }
  if ((await source.lire('CADRE_MCP_URL')) === undefined) return { actif: false, raison: 'url_absente' }
  if ((await source.lire('CADRE_OIDC_ISSUER')) === undefined) return { actif: false, raison: 'emetteur_absent' }
  const r = await lireParametres(source, [
    { nom: 'CADRE_MCP_HOTE', defaut: '127.0.0.1' },
    { nom: 'CADRE_MCP_PORT', defaut: '4100', valider: entierEntre(1, 65535) },
    { nom: 'CADRE_REFERENTIEL', defaut: './referentiel-local' },
    { nom: 'CADRE_MCP_INDEX', defaut: './index-mcp-local/index.db' },
    { nom: 'CADRE_MCP_REINDEX_S', defaut: '60', valider: entierEntre(5, 86400) },
    { nom: 'CADRE_EXTENSIONS', defaut: EXTENSIONS_PAR_DEFAUT.join(',') },
    { nom: 'CADRE_MCP_URL', obligatoire: true, valider: urlMcp },
    { nom: 'CADRE_MCP_AUDIENCE', obligatoire: true },
    { nom: 'CADRE_MCP_SCOPES', defaut: '' },
    { nom: 'CADRE_MCP_ORIGINES', defaut: '' },
    { nom: 'CADRE_OIDC_ISSUER', obligatoire: true, valider: urlSure },
    { nom: 'CADRE_OIDC_AUDIENCE' },
    { nom: 'CADRE_OIDC_CLAIM_GROUPES', defaut: 'groups' },
    ...ROLES.map((role) => ({ nom: `CADRE_GROUPES_${role.toUpperCase()}` })),
    { nom: 'CADRE_MCP_DEBIT_MAX', defaut: '60', valider: entierEntre(1, 100000) },
    { nom: 'CADRE_MCP_DEBIT_FENETRE_S', defaut: '60', valider: entierEntre(1, 3600) },
    { nom: 'CADRE_DOMAINES_AUTORISES', valider: (v: string) => (lireDomainesMessagerie(v) === undefined ? 'domaines de messagerie séparés par des virgules attendus' : undefined) },
  ])
  if (!r.ok) throw new ErreurDemarrageMcp(decrireErreurConfiguration(r.erreur))
  const p = r.valeur
  const origines = liste(p.optionnel('CADRE_MCP_ORIGINES'))
  if (origines.some((o) => origine(o) !== undefined)) throw new ErreurDemarrageMcp('CADRE_MCP_ORIGINES : origines (schéma, hôte, port) séparées par des virgules attendues')
  // Un jeton émis pour l'API ne doit jamais ouvrir le serveur MCP : les deux audiences sont distinctes.
  if (p.optionnel('CADRE_OIDC_AUDIENCE') === p.texte('CADRE_MCP_AUDIENCE')) {
    throw new ErreurDemarrageMcp('CADRE_MCP_AUDIENCE doit être distincte de CADRE_OIDC_AUDIENCE (un jeton de l’API ne doit pas servir au serveur MCP)')
  }
  return {
    actif: true,
    configuration: {
      hote: p.texte('CADRE_MCP_HOTE'),
      port: Number(p.texte('CADRE_MCP_PORT')),
      racineReferentiel: p.texte('CADRE_REFERENTIEL'),
      fichierIndex: p.texte('CADRE_MCP_INDEX'),
      reindexationS: Number(p.texte('CADRE_MCP_REINDEX_S')),
      extensions: liste(p.texte('CADRE_EXTENSIONS')).filter((e): e is Extension => (EXTENSIONS as readonly string[]).includes(e)),
      url: p.texte('CADRE_MCP_URL'),
      audience: p.texte('CADRE_MCP_AUDIENCE'),
      emetteur: p.texte('CADRE_OIDC_ISSUER'),
      claimGroupes: p.texte('CADRE_OIDC_CLAIM_GROUPES'),
      groupes: {
        architecte: liste(p.optionnel('CADRE_GROUPES_ARCHITECTE')),
        decideur: liste(p.optionnel('CADRE_GROUPES_DECIDEUR')),
        porteur: liste(p.optionnel('CADRE_GROUPES_PORTEUR')),
        lecteur: liste(p.optionnel('CADRE_GROUPES_LECTEUR')),
        responsable_production: liste(p.optionnel('CADRE_GROUPES_RESPONSABLE_PRODUCTION')),
      },
      scopes: liste(p.optionnel('CADRE_MCP_SCOPES')),
      origines,
      debit: { max: Number(p.texte('CADRE_MCP_DEBIT_MAX')), fenetreMs: Number(p.texte('CADRE_MCP_DEBIT_FENETRE_S')) * 1000 },
      domainesAutorises: lireDomainesMessagerie(p.optionnel('CADRE_DOMAINES_AUTORISES')) ?? [],
    },
  }
}

/** Ligne de démarrage (même forme que `assistant_actif` / `assistant_inactif`). */
export const evenementDemarrage = (etat: EtatMcp, outils: readonly string[]): Record<string, string | number | boolean | readonly string[]> =>
  etat.actif ? { evenement: 'mcp_actif', outils, lecture_seule: true } : { evenement: 'mcp_inactif', raison: etat.raison }
