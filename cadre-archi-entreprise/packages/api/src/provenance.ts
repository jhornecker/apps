import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { Role, type Role as RoleType } from '@cadre/domaine'
import type { Utilisateur } from '@cadre/application'
import { ErreurDemarrage } from './configuration.ts'
import type { NatureRoute } from './catalogue.ts'

// UX-E18-F05 : la provenance dit par quel canal arrive l'appel. Elle est calculée par le hook d'authentification à partir de la preuve (jamais d'un en-tête
// ni d'un argument du modèle). `interface` = jeton OIDC de l'API ; `assistant` = jeton interne signé par l'API ; `autre` = jeton OIDC d'audience du MCP.

export type Provenance = 'interface' | 'assistant' | 'autre'
export type ReglageProvenanceAutre = 'lecture' | 'apercu' | 'tout'

export const AUDIENCE_ASSISTANT = 'cadre-assistant'
const EMETTEUR_INTERNE = 'cadre-api'
export const DUREE_JETON_ASSISTANT_S = 300
/** En-tête réservé aux appels internes (`inject`) : valeur secrète du processus. Une requête réseau ne la connaît pas. */
export const ENTETE_INTERNE = 'x-cadre-interne'

const b64 = (o: object): string => Buffer.from(JSON.stringify(o)).toString('base64url')
const signer = (donnees: string, cle: Buffer): string => createHmac('sha256', cle).update(donnees).digest('base64url')

/** Secret de processus : clé de signature et valeur de l'en-tête interne. Générés au démarrage, jamais écrits, jamais journalisés. */
export type SecretsInternes = { readonly cle: Buffer; readonly entete: string }
/** Compare l'en-tête interne reçu à la valeur secrète en temps constant ; un en-tête répété (tableau) est refusé. */
export const enteteInterneValide = (secrets: SecretsInternes, recu: string | string[] | undefined): boolean => {
  if (typeof recu !== 'string') return false
  const a = Buffer.from(recu)
  const b = Buffer.from(secrets.entete)
  return a.length === b.length && timingSafeEqual(a, b)
}
export const creerSecretsInternes = (): SecretsInternes => ({ cle: randomBytes(32), entete: randomBytes(24).toString('base64url') })

export const emettreJetonAssistant = (secrets: SecretsInternes, utilisateur: Utilisateur, conversation: string, maintenantS: number): string => {
  const en = b64({ alg: 'HS256', typ: 'JWT' })
  const corps = b64({ iss: EMETTEUR_INTERNE, aud: AUDIENCE_ASSISTANT, sub: utilisateur.id, roles: utilisateur.roles, ...(utilisateur.idAnnuaire === undefined ? {} : { oid: utilisateur.idAnnuaire }), conv: conversation, iat: maintenantS, exp: maintenantS + DUREE_JETON_ASSISTANT_S })
  return `${en}.${corps}.${signer(`${en}.${corps}`, secrets.cle)}`
}

/** `undefined` si le jeton est mal formé, mal signé, expiré ou d'une autre audience. */
export const verifierJetonAssistant = (secrets: SecretsInternes, jeton: string, maintenantS: number): Utilisateur | undefined => {
  const parties = jeton.split('.')
  if (parties.length !== 3) return undefined
  const [en, corps, sig] = parties as [string, string, string]
  const attendu = Buffer.from(signer(`${en}.${corps}`, secrets.cle))
  const recu = Buffer.from(sig)
  if (attendu.length !== recu.length || !timingSafeEqual(attendu, recu)) return undefined
  try {
    const entete = JSON.parse(Buffer.from(en, 'base64url').toString('utf8')) as { alg?: unknown }
    const c = JSON.parse(Buffer.from(corps, 'base64url').toString('utf8')) as { iss?: unknown; aud?: unknown; sub?: unknown; roles?: unknown; oid?: unknown; exp?: unknown }
    if (entete.alg !== 'HS256' || c.iss !== EMETTEUR_INTERNE || c.aud !== AUDIENCE_ASSISTANT) return undefined
    if (typeof c.exp !== 'number' || c.exp <= maintenantS) return undefined
    if (typeof c.sub !== 'string' || c.sub === '' || !Array.isArray(c.roles)) return undefined
    const roles: RoleType[] = []
    for (const r of c.roles) { const v = Role.safeParse(r); if (!v.success) return undefined; roles.push(v.data) }
    return { id: c.sub, roles, ...(typeof c.oid === 'string' ? { idAnnuaire: c.oid } : {}) }
  } catch {
    return undefined
  }
}

/**
 * Natures permises à une provenance. `interface` : toutes. `assistant` : lectures et aperçus seulement : une commande proposée par l'assistant est
 * simulée puis rejouée par la confirmation de l'utilisateur, avec la provenance `interface` (LLD § 5.2) ; l'API refuse donc elle-même qu'un appel de
 * provenance `assistant` écrive (le modèle n'écrit jamais sans le code). `autre` : selon le réglage, lecture par défaut.
 */
export const naturePermise = (provenance: Provenance, nature: NatureRoute, reglageAutre: ReglageProvenanceAutre): boolean => {
  if (provenance === 'interface') return true
  if (provenance === 'assistant') return nature !== 'commande'
  if (reglageAutre === 'tout') return true
  if (nature === 'lecture') return true
  return reglageAutre === 'apercu' && nature === 'apercu'
}

export const lireReglageProvenanceAutre = (env: Readonly<Record<string, string | undefined>>): ReglageProvenanceAutre => {
  const v = env['CADRE_PROVENANCE_AUTRE']
  if (v === undefined || v === '') return 'lecture'
  if (v === 'lecture' || v === 'apercu' || v === 'tout') return v
  throw new ErreurDemarrage('CADRE_PROVENANCE_AUTRE doit valoir lecture, apercu ou tout')
}
