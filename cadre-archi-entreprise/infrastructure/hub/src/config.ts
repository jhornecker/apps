import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { ErreurCertificat, lireCertificat, type CertificatHub } from './annuaire/assertion.ts'
import { domainesOperateur } from './spawner.ts'

/** Réglages du hub, lus dans l'environnement (jamais de valeur par défaut pour un secret). */

export class ErreurConfig extends Error {}

const lireDomainesOperateur = (brut: string | undefined): string[] => {
  try {
    return domainesOperateur(brut)
  } catch (e) {
    throw new ErreurConfig(e instanceof Error ? e.message : 'CADRE_DOMAINES_OPERATEUR invalide')
  }
}

export type ConfigOidc = {
  readonly issuer: string
  readonly clientId: string
  readonly clientSecret: string
  /** Revendication qui porte le rôle ou les groupes (défaut `groups`). */
  readonly claim: string
  /** Valeur qui désigne un opérateur (défaut `cadre-operateurs`). */
  readonly role: string
  readonly scopes: string
}

export type ConfigEntra = {
  readonly tenant: string
  readonly clientId: string
  /** Identification du hub auprès d'Entra : secret client, ou certificat (recommandé : `CADRE_HUB_ENTRA_CERTIFICAT`). Jamais les deux. */
  readonly clientSecret?: string
  readonly certificat?: CertificatHub
  /** Émetteur des identités locales du tenant externe (ex. `contoso.onmicrosoft.com`), à vérifier sur le tenant. */
  readonly emetteur: string
}

export type Config = {
  readonly racine: string
  readonly port: number
  readonly hote: string
  readonly urlPublique: string
  readonly auth: 'oidc' | 'dev'
  readonly production: boolean
  readonly oidc: ConfigOidc | undefined
  /** Clé de 32 octets dérivée du secret de session (chiffrement AES-256-GCM du cookie). */
  readonly cleSession: Buffer
  readonly sessionDureeS: number
  /** Domaine générique pour proposer l'URL d'un client (`<code>.<domaine>`). */
  readonly domaineBase: string
  /** Version recommandée des images : propose « Mettre à jour vers X » sur les fiches en retard. */
  readonly versionCible: string | undefined
  /** Émetteur OIDC du CIAM (Entra External ID), identique pour tous les clients : une application par client. */
  readonly ciamIssuer: string | undefined
  readonly annuaire: 'memoire' | 'entra-external-id'
  readonly entra: ConfigEntra | undefined
  /** Domaines de l'opérateur (CADRE_DOMAINES_OPERATEUR), admis chez TOUS les clients en plus des leurs ; jamais dans client.yaml. */
  readonly domainesOperateur: readonly string[]
}

/** Domaines du client + domaines de l'opérateur : la liste effectivement admise par l'annuaire. */
export const domainesAdmis = (config: Pick<Config, 'domainesOperateur'>, client: readonly string[]): string[] => [...new Set([...client, ...config.domainesOperateur])]

type Env = Readonly<Record<string, string | undefined>>

const texte = (env: Env, nom: string): string | undefined => {
  const v = env[nom]
  return v !== undefined && v.trim() !== '' ? v.trim() : undefined
}

const exiger = (env: Env, nom: string): string => {
  const v = texte(env, nom)
  if (v === undefined) throw new ErreurConfig(`Variable ${nom} requise`)
  return v
}

const entier = (env: Env, nom: string, defaut: number, min: number, max: number): number => {
  const v = texte(env, nom)
  if (v === undefined) return defaut
  const n = Number(v)
  if (!Number.isInteger(n) || n < min || n > max) throw new ErreurConfig(`${nom} : entier entre ${String(min)} et ${String(max)} attendu`)
  return n
}

/** Écoute limitée à la machine : seule écoute admise pour le mode dev (opérateur fictif sans authentification). */
const HOTES_LOCAUX: ReadonlySet<string> = new Set(['127.0.0.1', '::1', 'localhost'])

/** Secret OU certificat (chemin d'un PEM : clé privée + certificat) ; le certificat est lu au démarrage, une erreur arrête le hub. */
const identificationEntra = (env: Env): { clientSecret: string } | { certificat: CertificatHub } => {
  const secret = texte(env, 'CADRE_HUB_ENTRA_CLIENT_SECRET')
  const chemin = texte(env, 'CADRE_HUB_ENTRA_CERTIFICAT')
  if (secret !== undefined && chemin !== undefined) throw new ErreurConfig('CADRE_HUB_ENTRA_CLIENT_SECRET et CADRE_HUB_ENTRA_CERTIFICAT : choisir l\'un ou l\'autre')
  if (chemin === undefined) return { clientSecret: exiger(env, 'CADRE_HUB_ENTRA_CLIENT_SECRET') }
  let pem: string
  try {
    pem = readFileSync(chemin, 'utf8')
  } catch {
    throw new ErreurConfig('CADRE_HUB_ENTRA_CERTIFICAT : fichier illisible')
  }
  try {
    return { certificat: lireCertificat(pem) }
  } catch (e) {
    throw new ErreurConfig(`CADRE_HUB_ENTRA_CERTIFICAT : ${e instanceof ErreurCertificat ? e.message : 'fichier invalide'}`)
  }
}

export const lireConfig = (env: Env): Config => {
  const production = env['NODE_ENV'] === 'production'
  const auth = texte(env, 'CADRE_HUB_AUTH') ?? 'oidc'
  if (auth !== 'oidc' && auth !== 'dev') throw new ErreurConfig('CADRE_HUB_AUTH : « oidc » ou « dev » attendu')
  // Le mode dev donne un opérateur fictif à quiconque atteint le hub : jamais en production.
  if (auth === 'dev' && production) throw new ErreurConfig('CADRE_HUB_AUTH=dev est refusé quand NODE_ENV=production')
  const port = entier(env, 'CADRE_HUB_PORT', 3100, 1, 65535)
  const hote = texte(env, 'CADRE_HUB_HOTE') ?? '127.0.0.1'
  // Ni en production, ni joignable depuis le réseau : en mode dev, toute machine qui atteint le hub serait opérateur. Ouverture au réseau seulement sur demande explicite.
  if (auth === 'dev' && !HOTES_LOCAUX.has(hote) && texte(env, 'CADRE_HUB_DEV_RESEAU') !== 'oui')
    throw new ErreurConfig('CADRE_HUB_AUTH=dev exige CADRE_HUB_HOTE=127.0.0.1 (ou ::1, localhost) ; pour l\'ouvrir au réseau malgré tout, CADRE_HUB_DEV_RESEAU=oui')
  const urlPublique = texte(env, 'CADRE_HUB_URL_PUBLIQUE') ?? `http://localhost:${String(port)}`
  const secretSession = texte(env, 'CADRE_HUB_SESSION_CLE')
  if (secretSession === undefined && auth === 'oidc') throw new ErreurConfig('Variable CADRE_HUB_SESSION_CLE requise (32 caractères au moins)')
  if (secretSession !== undefined && secretSession.length < 32) throw new ErreurConfig('CADRE_HUB_SESSION_CLE : 32 caractères au moins')
  const cleSession = createHash('sha256').update(secretSession ?? randomBytes(32)).digest()

  const oidc: ConfigOidc | undefined =
    auth === 'oidc'
      ? {
          issuer: exiger(env, 'CADRE_HUB_OIDC_ISSUER'),
          clientId: exiger(env, 'CADRE_HUB_OIDC_CLIENT_ID'),
          clientSecret: exiger(env, 'CADRE_HUB_OIDC_CLIENT_SECRET'),
          claim: texte(env, 'CADRE_HUB_OIDC_CLAIM') ?? 'groups',
          role: texte(env, 'CADRE_HUB_OIDC_ROLE') ?? 'cadre-operateurs',
          scopes: texte(env, 'CADRE_HUB_OIDC_SCOPES') ?? 'openid profile email',
        }
      : undefined
  if (oidc !== undefined && !oidc.issuer.startsWith('https://')) throw new ErreurConfig('CADRE_HUB_OIDC_ISSUER : URL https attendue')

  const annuaire = texte(env, 'CADRE_HUB_ANNUAIRE') ?? (production ? 'entra-external-id' : 'memoire')
  if (annuaire !== 'memoire' && annuaire !== 'entra-external-id') throw new ErreurConfig('CADRE_HUB_ANNUAIRE : « memoire » ou « entra-external-id » attendu')
  if (annuaire === 'memoire' && production) throw new ErreurConfig('CADRE_HUB_ANNUAIRE=memoire est refusé quand NODE_ENV=production')
  const entra: ConfigEntra | undefined =
    annuaire === 'entra-external-id'
      ? {
          tenant: exiger(env, 'CADRE_HUB_ENTRA_TENANT'),
          clientId: exiger(env, 'CADRE_HUB_ENTRA_CLIENT_ID'),
          ...identificationEntra(env),
          emetteur: exiger(env, 'CADRE_HUB_ENTRA_EMETTEUR'),
        }
      : undefined

  return {
    racine: texte(env, 'CADRE_SPAWNER_RACINE') ?? '/srv/cadre',
    port,
    hote,
    urlPublique,
    auth,
    production,
    oidc,
    cleSession,
    sessionDureeS: entier(env, 'CADRE_HUB_SESSION_DUREE_S', 8 * 3600, 60, 7 * 24 * 3600),
    domaineBase: texte(env, 'CADRE_DOMAINE_BASE') ?? 'cadre.exemple.fr',
    versionCible: texte(env, 'CADRE_HUB_VERSION_CIBLE') ?? (auth === 'dev' ? '2026.12.18' : undefined),
    ciamIssuer: texte(env, 'CADRE_HUB_CIAM_ISSUER') ?? (auth === 'dev' ? 'https://login.exemple/ciam/v2.0' : undefined),
    annuaire,
    entra,
    domainesOperateur: lireDomainesOperateur(env['CADRE_DOMAINES_OPERATEUR']),
  }
}
