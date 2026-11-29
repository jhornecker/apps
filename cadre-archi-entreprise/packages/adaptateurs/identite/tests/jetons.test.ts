import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type CryptoKey, type JWK } from 'jose'
import { beforeAll, describe, expect, it } from 'vitest'
import { creerVerificateurJetons, IdentiteOidc, rolesDepuisGroupes, type ConfigurationJetons } from '../src/index.ts'

const CONFIG: ConfigurationJetons = {
  emetteur: 'https://idp.exemple.test/realms/cadre',
  audience: 'cadre-api',
  claimGroupes: 'groups',
  groupes: { architecte: ['g-arch'], decideur: ['g-dec'], porteur: ['g-por'], lecteur: ['g-lec'] },
}

let cle: CryptoKey
let autre: CryptoKey
let verifier: (j: string) => Promise<unknown>

const signer = (claims: Record<string, unknown>, o: { iss?: string; aud?: string; exp?: string | number; cle?: CryptoKey; sub?: string | null } = {}) => {
  let jwt = new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuedAt().setExpirationTime(o.exp ?? '5m')
  jwt = jwt.setIssuer(o.iss ?? CONFIG.emetteur).setAudience(o.aud ?? CONFIG.audience)
  if (o.sub !== null) jwt = jwt.setSubject(o.sub ?? 'u-1')
  return jwt.sign(o.cle ?? cle)
}

beforeAll(async () => {
  const paire = await generateKeyPair('RS256')
  cle = paire.privateKey
  autre = (await generateKeyPair('RS256')).privateKey
  const jwk: JWK = { ...(await exportJWK(paire.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }
  verifier = creerVerificateurJetons(CONFIG, { cles: createLocalJWKSet({ keys: [jwk] }) })
})

describe('vérification des jetons', () => {
  it('accepte un jeton valide et en tire l\'utilisateur et ses rôles', async () => {
    expect(await verifier(await signer({ groups: ['g-arch', 'g-lec', 'inconnu'] }))).toEqual({ id: 'u-1', roles: ['architecte', 'lecteur'] })
  })

  it('sans groupe reconnu, l\'utilisateur est authentifié mais n\'a aucun rôle', async () => {
    expect(await verifier(await signer({ groups: ['autre'] }))).toEqual({ id: 'u-1', roles: [] })
    expect(await verifier(await signer({}))).toEqual({ id: 'u-1', roles: [] })
  })

  it('refuse mauvais émetteur, mauvaise audience, jeton expiré et sujet absent', async () => {
    expect(await verifier(await signer({}, { iss: 'https://evil.test' }))).toBeUndefined()
    expect(await verifier(await signer({}, { aud: 'autre-api' }))).toBeUndefined()
    expect(await verifier(await signer({}, { exp: Math.floor(Date.now() / 1000) - 60 }))).toBeUndefined()
    expect(await verifier(await signer({}, { sub: null }))).toBeUndefined()
  })

  it('refuse une signature d\'une autre clé et un jeton altéré', async () => {
    expect(await verifier(await signer({}, { cle: autre }))).toBeUndefined()
    const bon = await signer({ groups: ['g-lec'] })
    const [h, , s] = bon.split('.')
    const charge = Buffer.from(JSON.stringify({ sub: 'u-1', groups: ['g-arch'], iss: CONFIG.emetteur, aud: CONFIG.audience, exp: 9999999999 })).toString('base64url')
    expect(await verifier(`${h}.${charge}.${s}`)).toBeUndefined()
  })

  it('refuse alg none et HS256 (confusion de clé)', async () => {
    const entete = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url')
    const charge = Buffer.from(JSON.stringify({ sub: 'u', iss: CONFIG.emetteur, aud: CONFIG.audience, exp: 9999999999, groups: ['g-arch'] })).toString('base64url')
    expect(await verifier(`${entete}.${charge}.`)).toBeUndefined()
    const hs = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject('u').setIssuer(CONFIG.emetteur).setAudience(CONFIG.audience).setExpirationTime('5m').sign(new TextEncoder().encode('x'.repeat(32)))
    expect(await verifier(hs)).toBeUndefined()
    expect(await verifier('pas-un-jeton')).toBeUndefined()
  })

  it('refuse un document de découverte dont l\'émetteur diffère', async () => {
    const v = creerVerificateurJetons(CONFIG, { fetchJson: async () => ({ issuer: 'https://evil.test', jwks_uri: 'https://evil.test/jwks' }) })
    expect(await v(await signer({}))).toBeUndefined()
  })

  it('découvre le JWKS de l\'émetteur ; un IdP injoignable donne un refus, pas une exception', async () => {
    const v = creerVerificateurJetons(CONFIG, { fetchJson: async () => { throw new Error('réseau') } })
    expect(await v(await signer({}))).toBeUndefined()
  })
})

describe('rôles depuis les groupes', () => {
  it('accepte un groupe unique sous forme de texte et ignore les types inattendus', () => {
    expect(rolesDepuisGroupes('g-dec', CONFIG)).toEqual(['decideur'])
    expect(rolesDepuisGroupes([1, null, 'g-por'], CONFIG)).toEqual(['porteur'])
    expect(rolesDepuisGroupes({ 'g-arch': true }, CONFIG)).toEqual([])
  })
  it('IdentiteOidc expose l\'utilisateur vérifié', () => {
    expect(new IdentiteOidc({ id: 'u', roles: [] }).utilisateur()).toEqual({ id: 'u', roles: [] })
    expect(new IdentiteOidc(undefined).utilisateur()).toBeUndefined()
  })
})
