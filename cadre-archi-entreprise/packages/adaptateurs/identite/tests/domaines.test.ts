import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type CryptoKey, type JWK } from 'jose'
import { ErreurDomaineNonAutorise } from '@cadre/application'
import { beforeAll, describe, expect, it } from 'vitest'
import { controlerDomaineDuJeton, creerVerificateurJetons, type ConfigurationJetons, type RefusDomaine } from '../src/index.ts'

const BASE: ConfigurationJetons = {
  emetteur: 'https://idp.exemple.test/realms/cadre',
  audience: 'cadre-api',
  claimGroupes: 'groups',
  groupes: { architecte: ['g-arch'], decideur: [], porteur: [], lecteur: [], responsable_production: [] },
}

let cle: CryptoKey
let jwks: ReturnType<typeof createLocalJWKSet>
const signer = (claims: Record<string, unknown>) =>
  new SignJWT({ groups: ['g-arch'], ...claims }).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuedAt().setExpirationTime('5m').setIssuer(BASE.emetteur).setAudience(BASE.audience).setSubject('u-1').sign(cle)

beforeAll(async () => {
  const paire = await generateKeyPair('RS256')
  cle = paire.privateKey
  jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(paire.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' } as JWK] })
})

const verificateur = (domainesAutorises?: readonly string[]) => {
  const refus: RefusDomaine[] = []
  const v = creerVerificateurJetons({ ...BASE, ...(domainesAutorises === undefined ? {} : { domainesAutorises }) }, { cles: jwks, refusDomaine: (r) => refus.push(r) })
  return { v, refus }
}

describe('filtre des domaines à la connexion (UX-E15-F08)', () => {
  it('refuse une adresse gmail, même avec un rôle valide : code neutre, journal sans l\'adresse', async () => {
    const { v, refus } = verificateur(['acme.exemple'])
    await expect(v(await signer({ email: 'jean.secret@gmail.com' }))).rejects.toBeInstanceOf(ErreurDomaineNonAutorise)
    expect(refus).toEqual([{ raison: 'domaine_non_autorise', domaine: 'gmail.com' }])
    expect(JSON.stringify(refus)).not.toContain('secret')
    expect(JSON.stringify(refus)).not.toContain('jean')
  })

  it('accepte le domaine exact et un sous-domaine, sans casse', async () => {
    const { v } = verificateur(['acme.exemple'])
    expect(await v(await signer({ email: 'x@acme.exemple' }))).toEqual({ id: 'u-1', roles: ['architecte'] })
    expect(await v(await signer({ email: 'X@IT.Acme.Exemple' }))).toEqual({ id: 'u-1', roles: ['architecte'] })
  })

  it('refuse un simple suffixe de texte (pasacme.exemple)', async () => {
    const { v } = verificateur(['acme.exemple'])
    await expect(v(await signer({ email: 'x@pasacme.exemple' }))).rejects.toBeInstanceOf(ErreurDomaineNonAutorise)
  })

  it('refuse email_verified faux (booléen ou texte), même dans un bon domaine', async () => {
    const { v, refus } = verificateur(['acme.exemple'])
    await expect(v(await signer({ email: 'x@acme.exemple', email_verified: false }))).rejects.toBeInstanceOf(ErreurDomaineNonAutorise)
    await expect(v(await signer({ email: 'x@acme.exemple', email_verified: 'false' }))).rejects.toBeInstanceOf(ErreurDomaineNonAutorise)
    expect(refus.map((r) => r.raison)).toEqual(['email_non_verifie', 'email_non_verifie'])
    expect(await v(await signer({ email: 'x@acme.exemple', email_verified: true }))).toBeDefined()
  })

  it('se rabat sur preferred_username sans email ; refuse un jeton sans adresse', async () => {
    const { v, refus } = verificateur(['acme.exemple'])
    expect(await v(await signer({ preferred_username: 'x@acme.exemple' }))).toBeDefined()
    await expect(v(await signer({ preferred_username: 'x@gmail.com' }))).rejects.toBeInstanceOf(ErreurDomaineNonAutorise)
    await expect(v(await signer({}))).rejects.toBeInstanceOf(ErreurDomaineNonAutorise)
    await expect(v(await signer({ preferred_username: 'pas-une-adresse' }))).rejects.toBeInstanceOf(ErreurDomaineNonAutorise)
    expect(refus.map((r) => r.raison)).toEqual(['domaine_non_autorise', 'adresse_absente', 'adresse_absente'])
  })

  it('sans domaines (variable absente ou vide) : comportement inchangé, même sans adresse ni email_verified', async () => {
    for (const domaines of [undefined, []] as const) {
      const { v, refus } = verificateur(domaines)
      expect(await v(await signer({}))).toEqual({ id: 'u-1', roles: ['architecte'] })
      expect(await v(await signer({ email: 'x@gmail.com', email_verified: false }))).toBeDefined()
      expect(refus).toEqual([])
    }
  })

  it('un jeton invalide reste refusé sans lever (undefined), domaines ou non', async () => {
    const { v } = verificateur(['acme.exemple'])
    expect(await v('pas.un.jeton')).toBeUndefined()
  })

  it('un journal qui échoue ne change pas la décision', async () => {
    const v = creerVerificateurJetons({ ...BASE, domainesAutorises: ['acme.exemple'] }, { cles: jwks, refusDomaine: () => { throw new Error('panne') } })
    await expect(v(await signer({ email: 'x@gmail.com' }))).rejects.toBeInstanceOf(ErreurDomaineNonAutorise)
  })

  it('controlerDomaineDuJeton est pur', () => {
    expect(controlerDomaineDuJeton({ email: 'x@acme.exemple' }, ['acme.exemple'])).toBeUndefined()
    expect(controlerDomaineDuJeton({ email: 'x@autre.exemple' }, ['acme.exemple'])).toEqual({ raison: 'domaine_non_autorise', domaine: 'autre.exemple' })
  })
})

describe('jeton sans rôle (diagnostic)', () => {
  it('signale les revendications reçues, sans sub ni oid, quand aucun rôle ne correspond', async () => {
    const vus: { revendications: Record<string, unknown>; noms: readonly string[] }[] = []
    const v = creerVerificateurJetons(BASE, { cles: jwks, sansRole: (d) => vus.push(d) })
    const u = await v(await signer({ groups: ['autre'], oid: 'o-1', scp: 'acces' }))
    expect(u?.roles).toEqual([])
    expect(vus).toHaveLength(1)
    expect(vus[0]?.noms).toContain('groups')
    expect(JSON.stringify(vus[0]?.revendications)).not.toContain('o-1')
    expect(vus[0]?.revendications).not.toHaveProperty('sub')
  })

  it('ne signale rien quand un rôle correspond', async () => {
    const vus: unknown[] = []
    const v = creerVerificateurJetons(BASE, { cles: jwks, sansRole: (d) => vus.push(d) })
    await v(await signer({}))
    expect(vus).toEqual([])
  })
})
