import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type CryptoKey, type JWK } from 'jose'
import { beforeAll, describe, expect, it } from 'vitest'
import { creerVerificateurJetons, IdentiteOidc, rolesDepuisGroupes, type ConfigurationJetons, type DiagnosticJeton } from '../src/index.ts'

const CONFIG: ConfigurationJetons = {
  emetteur: 'https://idp.exemple.test/realms/cadre',
  audience: 'cadre-api',
  claimGroupes: 'groups',
  groupes: { architecte: ['g-arch'], decideur: ['g-dec'], porteur: ['g-por'], lecteur: ['g-lec'], responsable_production: ['g-prod'] },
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

describe('diagnostic des jetons (développement)', () => {
  const avecDiagnostic = async () => {
    const vus: DiagnosticJeton[] = []
    const paire = await generateKeyPair('RS256')
    const jwk: JWK = { ...(await exportJWK(paire.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }
    const v = creerVerificateurJetons(CONFIG, { cles: createLocalJWKSet({ keys: [jwk] }), diagnostic: (d) => vus.push(d) })
    return { v, vus, cle: paire.privateKey }
  }

  it('mauvaise audience : la raison, la revendication en cause et ce qui était attendu, sans le jeton', async () => {
    const { v, vus, cle: k } = await avecDiagnostic()
    const jeton = await signer({ groups: ['g-arch'], oid: 'o-1', ver: '2.0', scp: 'access_as_user', nom: 'Anne Durand', email: 'a@x.fr' }, { aud: 'autre-api', cle: k })
    expect(await v(jeton)).toBeUndefined()
    const d = vus[0]
    expect(d).toMatchObject({ resultat: 'refuse', raison: 'ERR_JWT_CLAIM_VALIDATION_FAILED', revendicationEnCause: 'aud', attendu: { aud: 'cadre-api', iss: CONFIG.emetteur, revendicationDesRoles: 'groups' } })
    expect(d?.revendications).toMatchObject({ aud: 'autre-api', oid: 'o-1', ver: '2.0', scp: 'access_as_user', groups: ['g-arch'] })
    expect(d?.enTete).toMatchObject({ alg: 'RS256', kid: 'k1' })
    const sortie = JSON.stringify(d)
    expect(sortie).not.toContain(jeton.split('.')[2] as string)
    expect(sortie).not.toContain('Anne Durand')
    expect(sortie).not.toContain('a@x.fr')
  })

  it('jeton accepté sans rôle : le diagnostic montre la valeur lue dans la revendication des rôles', async () => {
    const { v, vus, cle: k } = await avecDiagnostic()
    expect(await v(await signer({ groups: ['inconnu'] }, { cle: k }))).toEqual({ id: 'u-1', roles: [] })
    expect(vus[0]).toMatchObject({ resultat: 'accepte', roles: [], revendications: { groups: ['inconnu'] } })
  })

  it('jeton expiré, signature fausse, texte quelconque : raison distincte, rien ne plante', async () => {
    const { v, vus, cle: k } = await avecDiagnostic()
    await v(await signer({}, { exp: Math.floor(Date.now() / 1000) - 600, cle: k }))
    await v(await signer({}, { cle: autre }))
    await v('pas un jeton')
    expect(vus.map((d) => d.raison)).toEqual(['ERR_JWT_EXPIRED', 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED', 'ERR_JWS_INVALID'])
    expect(vus[0]?.revendications).toMatchObject({ exp_iso: expect.any(String) })
    expect(vus[2]?.revendications).toBeUndefined()
  })

  it('un diagnostic qui lève ne change pas la décision ; sans diagnostic, comportement inchangé', async () => {
    const paire = await generateKeyPair('RS256')
    const jwk: JWK = { ...(await exportJWK(paire.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }
    const v = creerVerificateurJetons(CONFIG, { cles: createLocalJWKSet({ keys: [jwk] }), diagnostic: () => { throw new Error('boum') } })
    expect(await v(await signer({ groups: ['g-lec'] }, { cle: paire.privateKey }))).toEqual({ id: 'u-1', roles: ['lecteur'] })
    expect(await v(await signer({}, { aud: 'x', cle: paire.privateKey }))).toBeUndefined()
  })
})
