import { execFileSync } from 'node:child_process'
import { createPublicKey, verify, X509Certificate } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertionClient, ErreurCertificat, lireCertificat } from './annuaire/assertion.ts'
import { annuaireEntra, type ClientHttp, type RequeteHttp } from './annuaire/entra-external-id.ts'
import { ErreurConfig, lireConfig } from './config.ts'

/** Clé et certificat FACTICES générés à la volée (rien dans le dépôt) ; ignoré si openssl manque, comme les essais helm. */
const openssl = (() => {
  try {
    execFileSync('openssl', ['version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})()
const generer = (dossier: string, nom: string): string => {
  const cle = join(dossier, `${nom}.key`)
  const crt = join(dossier, `${nom}.crt`)
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', cle, '-out', crt, '-days', '1', '-subj', '/CN=cadre-hub-essai'], { stdio: 'ignore' })
  const pem = join(dossier, `${nom}.pem`)
  writeFileSync(pem, readFileSync(cle, 'utf8') + readFileSync(crt, 'utf8'))
  return pem
}

describe.skipIf(!openssl)('connexion du hub à Graph par certificat', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'cadre-cert-'))
  const pem = openssl ? generer(dossier, 'hub') : ''
  const autre = openssl ? generer(dossier, 'autre') : ''

  it('lit clé et certificat, refuse une clé qui ne correspond pas ou un fichier sans certificat', () => {
    expect(lireCertificat(readFileSync(pem, 'utf8')).empreinteS256).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const melange = readFileSync(pem, 'utf8').split('-----BEGIN CERTIFICATE-----')[0] + '-----BEGIN CERTIFICATE-----' + readFileSync(autre, 'utf8').split('-----BEGIN CERTIFICATE-----')[1]
    expect(() => lireCertificat(melange)).toThrow(/ne correspond pas/)
    expect(() => lireCertificat(readFileSync(pem, 'utf8').split('-----BEGIN CERTIFICATE-----')[0] ?? '')).toThrow(ErreurCertificat)
  })

  it('assertion RS256 vérifiable avec le certificat, en-tête x5t#S256, audience = point de jeton, valable 5 minutes', () => {
    const c = lireCertificat(readFileSync(pem, 'utf8'))
    const jwt = assertionClient(c, 'app-hub', 'https://login.microsoftonline.com/t/oauth2/v2.0/token', 1_000_000)
    const [h, p, s] = jwt.split('.') as [string, string, string]
    const cert = new X509Certificate(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/.exec(readFileSync(pem, 'utf8'))?.[0] ?? '')
    expect(verify('sha256', Buffer.from(`${h}.${p}`), createPublicKey(cert.publicKey.export({ type: 'spki', format: 'pem' })), Buffer.from(s, 'base64url'))).toBe(true)
    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'RS256', typ: 'JWT', 'x5t#S256': c.empreinteS256 })
    expect(JSON.parse(Buffer.from(p, 'base64url').toString())).toMatchObject({ aud: 'https://login.microsoftonline.com/t/oauth2/v2.0/token', iss: 'app-hub', sub: 'app-hub', nbf: 1_000_000, exp: 1_000_300 })
  })

  it('la demande de jeton porte l\'assertion et jamais de secret ; la configuration refuse secret ET certificat', async () => {
    const appels: RequeteHttp[] = []
    const http: ClientHttp = (r) => {
      appels.push(r)
      return Promise.resolve(r.url.includes('/oauth2/') ? { statut: 200, corps: { access_token: 'j', expires_in: 3600 } } : { statut: 200, corps: { value: [] } })
    }
    const a = annuaireEntra({ tenant: 't', clientId: 'app-hub', certificat: lireCertificat(readFileSync(pem, 'utf8')), emetteur: 'essai.onmicrosoft.com' }, http)
    await a.lister({ code: 'acme', appId: 'app-acme' }, ['acme.exemple']).catch(() => undefined)
    const corps = new URLSearchParams(appels[0]?.corps ?? '')
    expect(corps.get('client_assertion_type')).toBe('urn:ietf:params:oauth:client-assertion-type:jwt-bearer')
    expect(corps.get('client_assertion')?.split('.')).toHaveLength(3)
    expect(corps.has('client_secret')).toBe(false)
    const env = { CADRE_HUB_ANNUAIRE: 'entra-external-id', CADRE_HUB_ENTRA_TENANT: 't', CADRE_HUB_ENTRA_CLIENT_ID: 'c', CADRE_HUB_ENTRA_EMETTEUR: 'e', CADRE_HUB_AUTH: 'dev' }
    expect(lireConfig({ ...env, CADRE_HUB_ENTRA_CERTIFICAT: pem }).entra?.certificat).toBeDefined()
    expect(() => lireConfig({ ...env, CADRE_HUB_ENTRA_CERTIFICAT: pem, CADRE_HUB_ENTRA_CLIENT_SECRET: 's' })).toThrow(ErreurConfig)
    expect(() => lireConfig({ ...env, CADRE_HUB_ENTRA_CERTIFICAT: join(dossier, 'absent.pem') })).toThrow(/illisible/)
  })
})
