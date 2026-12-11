import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { domainToASCII } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { adresseDansDomaines, normaliserAdresse } from './annuaire/domaines.ts'
import { annuaireEntra, type ClientHttp, type RequeteHttp } from './annuaire/entra-external-id.ts'
import { ErreurAnnuaire } from './annuaire/port.ts'
import { masquerAdresse } from './journal.ts'
import { creerBanc, poserClient, type Banc } from './essais/outils.ts'
import { ouvrir, sceller } from './session.ts'

const entete = (jeton: string): Record<string, string> => ({ authorization: `Bearer ${jeton}` })

type Reponse = { statusCode: number; json: () => Record<string, unknown> }
const api = async (b: Banc, methode: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, jeton: string | undefined, corps?: unknown): Promise<Reponse> =>
  b.app.inject({ method: methode, url, headers: jeton !== undefined ? entete(jeton) : {}, ...(corps !== undefined ? { payload: corps as object } : {}) }) as unknown as Promise<Reponse>

type Monde = { banc: Banc; jetonAcme: string; jetonHelianthe: string; paul: string; anne: string; lea: string; intrus: string; autreClient: string }

const monde = async (): Promise<Monde> => {
  const banc = await creerBanc()
  const jetonAcme = poserClient(banc.racine, 'acme', ['acme.exemple'])
  const jetonHelianthe = poserClient(banc.racine, 'helianthe', ['helianthe.exemple'])
  const acme = { appId: 'cadre-acme' }
  const paul = banc.annuaire.semer({ adresse: 'paul.leroy@acme.exemple', nom: 'Paul Leroy' }, { ...acme, role: 'architecte' })
  const anne = banc.annuaire.semer({ adresse: 'anne.durand@it.acme.exemple', nom: 'Anne Durand' }, { ...acme, role: 'architecte' })
  const lea = banc.annuaire.semer({ adresse: 'lea.bernard@acme.exemple', nom: 'Léa Bernard' }) // arrivée par le SSO, sans rôle
  const intrus = banc.annuaire.semer({ adresse: 'intrus@pasacme.exemple', nom: 'Intrus' }, { ...acme, role: 'lecteur' })
  const autreClient = banc.annuaire.semer({ adresse: 'zoe@helianthe.exemple', nom: 'Zoé' }, { appId: 'cadre-helianthe', role: 'architecte' })
  return { banc, jetonAcme, jetonHelianthe, paul, anne, lea, intrus, autreClient }
}

describe('route /api/clients/:code/personnes : jeton propre au client', () => {
  it('sans jeton, avec un jeton inconnu ou mal formé : 401', async () => {
    const m = await monde()
    expect((await api(m.banc, 'GET', '/api/clients/acme/personnes', undefined)).statusCode).toBe(401)
    expect((await api(m.banc, 'GET', '/api/clients/acme/personnes', 'a'.repeat(43))).statusCode).toBe(401)
    expect((await api(m.banc, 'GET', '/api/clients/acme/personnes', 'court')).statusCode).toBe(401)
    expect((await m.banc.app.inject({ method: 'GET', url: '/api/clients/acme/personnes', headers: { authorization: `Basic ${m.jetonAcme}` } })).statusCode).toBe(401)
  })

  it('le jeton d\'acme sur /clients/helianthe est refusé (403), pour les quatre méthodes', async () => {
    const m = await monde()
    for (const [methode, url, corps] of [
      ['GET', '/api/clients/helianthe/personnes', undefined],
      ['POST', '/api/clients/helianthe/personnes', { adresse: 'x@helianthe.exemple', nom: 'X', role: 'lecteur', par: 'p' }],
      ['PATCH', `/api/clients/helianthe/personnes/${m.autreClient}`, { role: 'lecteur', par: 'p' }],
      ['DELETE', `/api/clients/helianthe/personnes/${m.autreClient}?par=p`, undefined],
    ] as const) {
      const r = await api(m.banc, methode, url, m.jetonAcme, corps)
      expect(r.statusCode, `${methode} ${url}`).toBe(403)
    }
    const pris = await api(m.banc, 'GET', '/api/clients/helianthe/personnes', m.jetonHelianthe)
    expect(pris.statusCode).toBe(200)
    // et rien n'a bougé chez helianthe
    expect((await m.banc.annuaire.obtenir({ code: 'helianthe', appId: 'cadre-helianthe' }, m.autreClient))?.role).toBe('architecte')
  })

  it('liste : seulement les comptes des domaines du client (sous-domaines compris), avec rôle ou « sans rôle »', async () => {
    const m = await monde()
    const r = await api(m.banc, 'GET', '/api/clients/acme/personnes', m.jetonAcme)
    expect(r.statusCode).toBe(200)
    const { personnes } = r.json() as { personnes: { adresse: string; role: string | null }[] }
    expect(personnes.map((p) => p.adresse).sort()).toEqual(['anne.durand@it.acme.exemple', 'lea.bernard@acme.exemple', 'paul.leroy@acme.exemple'])
    expect(personnes.find((p) => p.adresse.startsWith('lea.'))?.role).toBeNull()
    expect(personnes.find((p) => p.adresse.startsWith('paul.'))?.role).toBe('architecte')
  })

  it('inviter : domaine hors liste → 422 domaine_non_autorise (même avec un suffixe qui ressemble) ; refus journalisé', async () => {
    const m = await monde()
    for (const adresse of ['x@gmail.com', 'x@pasacme.exemple', 'x@acme.exemple.evil.fr', 'x@helianthe.exemple']) {
      const r = await api(m.banc, 'POST', '/api/clients/acme/personnes', m.jetonAcme, { adresse, nom: 'X', role: 'lecteur', par: m.paul })
      expect(r.statusCode, adresse).toBe(422)
      expect(r.json()['erreur']).toBe('domaine_non_autorise')
    }
    const journal = readFileSync(join(m.banc.racine, 'journal', 'hub.jsonl'), 'utf8')
    expect(journal).toContain('personne.refus')
    expect(journal).not.toContain('x@gmail.com')
  })

  it('inviter : crée, qualifie une personne arrivée par SSO, refuse un doublon et les saisies invalides', async () => {
    const m = await monde()
    const ok = await api(m.banc, 'POST', '/api/clients/acme/personnes', m.jetonAcme, { adresse: 'Sophie.Martin@RH.Acme.exemple', nom: 'Sophie Martin', role: 'lecteur', par: m.paul })
    expect(ok.statusCode).toBe(201)
    expect((ok.json()['personne'] as { adresse: string; role: string }).adresse).toBe('sophie.martin@rh.acme.exemple')
    const sso = await api(m.banc, 'POST', '/api/clients/acme/personnes', m.jetonAcme, { adresse: 'lea.bernard@acme.exemple', nom: 'Léa Bernard', role: 'porteur', par: m.paul })
    expect(sso.statusCode).toBe(201)
    expect((sso.json()['personne'] as { role: string }).role).toBe('porteur')
    expect((await api(m.banc, 'POST', '/api/clients/acme/personnes', m.jetonAcme, { adresse: 'lea.bernard@acme.exemple', nom: 'Léa', role: 'lecteur', par: m.paul })).json()['erreur']).toBe('deja_present')
    expect((await api(m.banc, 'POST', '/api/clients/acme/personnes', m.jetonAcme, { adresse: 'pas une adresse', nom: 'X', role: 'lecteur', par: m.paul })).json()['erreur']).toBe('adresse_invalide')
    expect((await api(m.banc, 'POST', '/api/clients/acme/personnes', m.jetonAcme, { adresse: 'a@acme.exemple', nom: 'X', role: 'root', par: m.paul })).json()['erreur']).toBe('role_invalide')
    expect((await api(m.banc, 'POST', '/api/clients/acme/personnes', m.jetonAcme, { adresse: 'a@acme.exemple', nom: '', role: 'lecteur', par: m.paul })).json()['erreur']).toBe('nom_invalide')
    const sansPar = await api(m.banc, 'POST', '/api/clients/acme/personnes', m.jetonAcme, { adresse: 'a@acme.exemple', nom: 'A', role: 'lecteur' })
    expect(sansPar.statusCode).toBe(400)
    // journal : qui = par, adresse masquée, rôle ; jamais l'adresse entière
    const journal = readFileSync(join(m.banc.racine, 'journal', 'hub.jsonl'), 'utf8')
    expect(journal).toContain(`"qui":{"type":"cadre","id":"${m.paul}"}`)
    expect(journal).toContain('"action":"personne.inviter"')
    expect(journal).toContain('so***@rh.acme.exemple · rôle : lecteur')
    expect(journal).not.toContain('sophie.martin@rh.acme.exemple')
  })

  it('changer le rôle : refuse de rétrograder le dernier architecte (409) ; propre rôle (409) ; accepte sinon', async () => {
    const m = await monde()
    // deux architectes : Paul se rétrograde lui-même → propre_role
    const propre = await api(m.banc, 'PATCH', `/api/clients/acme/personnes/${m.paul}`, m.jetonAcme, { role: 'lecteur', par: m.paul })
    expect(propre.statusCode).toBe(409)
    expect(propre.json()['erreur']).toBe('propre_role')
    // Paul rétrograde Anne : permis (il en reste un)
    const ok = await api(m.banc, 'PATCH', `/api/clients/acme/personnes/${m.anne}`, m.jetonAcme, { role: 'decideur', par: m.paul })
    expect(ok.statusCode).toBe(200)
    expect((ok.json()['personne'] as { role: string }).role).toBe('decideur')
    // Paul est maintenant le dernier : rétrogradé par quelqu'un d'autre → dernier_architecte
    const dernier = await api(m.banc, 'PATCH', `/api/clients/acme/personnes/${m.paul}`, m.jetonAcme, { role: 'lecteur', par: m.anne })
    expect(dernier.statusCode).toBe(409)
    expect(dernier.json()['erreur']).toBe('dernier_architecte')
    expect((await m.banc.annuaire.obtenir({ code: 'acme', appId: 'cadre-acme' }, m.paul))?.role).toBe('architecte')
    // promouvoir quelqu'un, puis le même rôle : sans effet
    expect((await api(m.banc, 'PATCH', `/api/clients/acme/personnes/${m.lea}`, m.jetonAcme, { role: 'architecte', par: m.paul })).statusCode).toBe(200)
    expect((await api(m.banc, 'PATCH', `/api/clients/acme/personnes/${m.paul}`, m.jetonAcme, { role: 'architecte', par: m.paul })).statusCode).toBe(200)
  })

  it('retirer l\'accès : même règles ; 204 sinon ; une personne d\'un autre domaine ou client est « inconnue » (404)', async () => {
    const m = await monde()
    expect((await api(m.banc, 'DELETE', `/api/clients/acme/personnes/${m.paul}?par=${m.paul}`, m.jetonAcme)).json()['erreur']).toBe('propre_role')
    expect((await api(m.banc, 'DELETE', `/api/clients/acme/personnes/${m.anne}`, m.jetonAcme)).statusCode).toBe(400) // par requis
    const ok = await api(m.banc, 'DELETE', `/api/clients/acme/personnes/${m.anne}?par=${m.paul}`, m.jetonAcme)
    expect(ok.statusCode).toBe(204)
    expect((await m.banc.annuaire.obtenir({ code: 'acme', appId: 'cadre-acme' }, m.anne))?.role).toBeNull() // le compte reste, sans rôle
    const dernier = await api(m.banc, 'DELETE', `/api/clients/acme/personnes/${m.paul}?par=${m.lea}`, m.jetonAcme)
    expect(dernier.json()['erreur']).toBe('dernier_architecte')
    for (const id of [m.intrus, m.autreClient, 'inexistant', '../../x']) {
      expect((await api(m.banc, 'DELETE', `/api/clients/acme/personnes/${encodeURIComponent(id)}?par=${m.paul}`, m.jetonAcme)).statusCode, id).toBe(404)
      expect((await api(m.banc, 'PATCH', `/api/clients/acme/personnes/${encodeURIComponent(id)}`, m.jetonAcme, { role: 'lecteur', par: m.paul })).statusCode, id).toBe(404)
    }
    expect((await m.banc.annuaire.obtenir({ code: 'helianthe', appId: 'cadre-helianthe' }, m.autreClient))?.role).toBe('architecte')
    const journal = readFileSync(join(m.banc.racine, 'journal', 'hub.jsonl'), 'utf8')
    expect(journal).toContain('personne.retirer')
    expect(journal).not.toContain('anne.durand@it.acme.exemple')
  })

  it('un client supprimé ou inconnu n\'a pas d\'annuaire ; le jeton d\'un client supprimé cesse de marcher', async () => {
    const m = await monde()
    const jeton = poserClient(m.banc.racine, 'ancien', ['ancien.exemple'], { extra: 'etat: supprime\n' })
    expect((await api(m.banc, 'GET', '/api/clients/ancien/personnes', jeton)).statusCode).toBe(404)
  })
})

describe('règles de domaines et utilitaires', () => {
  it('domaine exact ou sous-domaine, sans casse, IDN en punycode ; jamais un simple suffixe de texte', () => {
    const d = ['bricodepot.fr', 'bricodepot.com']
    expect(adresseDansDomaines('a@bricodepot.fr', d)).toBe(true)
    expect(adresseDansDomaines('A@IT.BricoDepot.COM', d)).toBe(true)
    expect(adresseDansDomaines('a@notbricodepot.fr', d)).toBe(false)
    expect(adresseDansDomaines('a@bricodepot.fr.evil.com', d)).toBe(false)
    expect(adresseDansDomaines('a@b@bricodepot.fr', d)).toBe(false)
    expect(adresseDansDomaines('a@bricodépôt.fr', [domainToASCII('bricodépôt.fr')])).toBe(true)
    expect(adresseDansDomaines('a@it.bricodépôt.fr', [domainToASCII('bricodépôt.fr')])).toBe(true)
    expect(normaliserAdresse(' X@Acme.EXEMPLE ')).toBe('x@acme.exemple')
    expect(normaliserAdresse('pas une adresse')).toBeUndefined()
    expect(masquerAdresse('sophie.martin@acme.exemple')).toBe('so***@acme.exemple')
    expect(masquerAdresse('ab@acme.exemple')).toBe('a***@acme.exemple')
  })

  it('le cookie scellé est chiffré, authentifié et lié à sa clé', () => {
    const cle = Buffer.alloc(32, 7)
    const v = sceller({ sub: 'secret-identite' }, cle)
    expect(v).not.toContain('secret-identite')
    expect(Buffer.from(v.slice(3), 'base64url').toString('utf8')).not.toContain('secret-identite')
    expect(ouvrir(v, cle)).toEqual({ sub: 'secret-identite' })
    expect(ouvrir(v, Buffer.alloc(32, 8))).toBeUndefined()
    const abime = `${v.slice(0, 40)}${v[40] === 'A' ? 'B' : 'A'}${v.slice(41)}`
    expect(ouvrir(abime, cle)).toBeUndefined()
    expect(ouvrir(undefined, cle)).toBeUndefined()
  })
})

// ---------- Adaptateur Entra External ID, avec un client HTTP factice (aucun réseau) ----------

const SECRET_HUB = 'secret-graph-du-hub-essai-4b2e'
const CFG = { tenant: 'tenant-essai', clientId: 'app-hub-essai', clientSecret: SECRET_HUB, emetteur: 'essai.onmicrosoft.com' }
const R = { arch: 'r-arch', dec: 'r-dec', por: 'r-por', lec: 'r-lec', resp: 'r-resp' }
const APP = { code: 'acme', appId: 'app-acme' }

type Etat = {
  attributions: { id: string; principalId: string; appRoleId: string; principalType: string }[]
  utilisateurs: Record<string, unknown>[]
}

const graphFactice = (e: Etat, options: { pages?: boolean; statutJeton?: number; erreur?: number; suivantEtranger?: boolean; avecResponsable?: boolean } = {}) => {
  const appels: RequeteHttp[] = []
  const http: ClientHttp = (r) => {
    appels.push(r)
    const url = decodeURIComponent(r.url)
    const rep = (statut: number, corps: unknown): Promise<{ statut: number; corps: unknown }> => Promise.resolve({ statut, corps })
    if (r.url.startsWith('https://login.microsoftonline.com/')) return rep(options.statutJeton ?? 200, { access_token: 'jeton-graph-essai', expires_in: 3600 })
    if (options.erreur !== undefined) return rep(options.erreur, { error: { code: 'Boom', message: `contient ${SECRET_HUB}` } })
    if (r.methode === 'GET' && url.includes('/servicePrincipals?')) {
      return rep(200, { value: [{ id: 'sp-1', appRoles: [{ id: R.arch, value: 'architecte' }, { id: R.dec, value: 'decideur' }, { id: R.por, value: 'porteur' }, ...(options.avecResponsable === true ? [{ id: R.resp, value: 'responsable_production' }] : []), { id: R.lec, value: 'lecteur' }, { id: 'r-defaut', value: null }] }] })
    }
    if (r.methode === 'GET' && url.includes('/appRoleAssignedTo')) {
      if (options.pages === true && !url.includes('page=2')) return rep(200, { value: e.attributions.slice(0, 1), '@odata.nextLink': 'https://graph.microsoft.com/v1.0/servicePrincipals/sp-1/appRoleAssignedTo?page=2' })
      if (options.pages === true) return rep(200, { value: e.attributions.slice(1) })
      return rep(200, { value: e.attributions, ...(options.suivantEtranger === true ? { '@odata.nextLink': 'https://evil.exemple/vol' } : {}) })
    }
    if (r.methode === 'POST' && url.endsWith('/appRoleAssignedTo')) {
      const c = JSON.parse(r.corps ?? '{}') as { principalId: string; appRoleId: string }
      e.attributions.push({ id: `a${String(e.attributions.length + 10)}`, principalId: c.principalId, appRoleId: c.appRoleId, principalType: 'User' })
      return rep(201, { id: 'nouvelle' })
    }
    if (r.methode === 'DELETE') {
      const id = url.split('/').at(-1)
      e.attributions = e.attributions.filter((a) => a.id !== id)
      return rep(204, undefined)
    }
    if (r.methode === 'POST' && url.endsWith('/directoryObjects/getByIds')) {
      const ids = (JSON.parse(r.corps ?? '{}') as { ids: string[] }).ids
      return rep(200, { value: e.utilisateurs.filter((u) => ids.includes(u['id'] as string)) })
    }
    if (r.methode === 'POST' && url.endsWith('/users')) {
      const c = JSON.parse(r.corps ?? '{}') as { displayName: string; identities: { issuerAssignedId: string }[] }
      const u = { id: 'u-nouveau', displayName: c.displayName, mail: null, identities: [{ signInType: 'emailAddress', issuerAssignedId: c.identities[0]?.issuerAssignedId }] }
      e.utilisateurs.push(u)
      return rep(201, u)
    }
    if (r.methode === 'GET' && /\/users\/[^?]+\?/.test(url)) {
      const u = e.utilisateurs.find((x) => url.includes(`/users/${x['id'] as string}?`))
      return u === undefined ? rep(404, { error: { code: 'Request_ResourceNotFound' } }) : rep(200, u)
    }
    if (r.methode === 'GET' && url.includes('/users?')) {
      // Comme Graph : `identities/any` ne se combine pas avec d'autres propriétés par « or » (Request_UnsupportedQuery).
      const clair = decodeURIComponent(url)
      if (clair.includes('identities/any') && clair.includes('mail')) return rep(400, { error: { code: 'Request_UnsupportedQuery' } })
      const egal = /(mail|userPrincipalName) eq '([^']+)'/.exec(clair)
      if (egal !== null) return rep(200, { value: e.utilisateurs.filter((u) => u[egal[1] as string] === egal[2] || (u['otherMails'] as string[] | undefined)?.includes(egal[2] as string) === true) })
      if (url.includes('identities/any')) {
        const a = /issuerAssignedId eq '([^']+)'/.exec(url)?.[1]
        return rep(200, { value: e.utilisateurs.filter((u) => (u['identities'] as { issuerAssignedId: string }[] | undefined)?.some((i) => i.issuerAssignedId === a) === true || u['mail'] === a) })
      }
      return rep(200, { value: e.utilisateurs.filter((u) => typeof u['mail'] === 'string' && (u['mail'].endsWith('@acme.exemple') || u['mail'].endsWith('.acme.exemple'))) })
    }
    return rep(500, undefined)
  }
  return { http, appels }
}

const base = (): Etat => ({
  attributions: [
    { id: 'a1', principalId: 'u-paul', appRoleId: R.arch, principalType: 'User' },
    { id: 'a2', principalId: 'u-sans-mail', appRoleId: R.lec, principalType: 'User' },
  ],
  utilisateurs: [
    { id: 'u-paul', displayName: 'Paul Leroy', mail: 'paul.leroy@acme.exemple' },
    { id: 'u-lea', displayName: 'Léa Bernard', mail: 'lea.bernard@it.acme.exemple' },
    { id: 'u-sans-mail', displayName: 'Marc Local', mail: null, otherMails: ['marc@acme.exemple'] },
    { id: 'u-autre', displayName: 'Autre', mail: 'autre@pasacme.exemple' },
  ],
})

describe('adaptateur entra-external-id (client HTTP factice)', () => {
  it('liste : jeton client credentials mis en cache, filtre par domaine, rôles d\'application → rôles Cadre, comptes sans mail retrouvés', async () => {
    const { http, appels } = graphFactice(base())
    const a = annuaireEntra(CFG, http, () => 1_000_000)
    const p = await a.lister(APP, ['acme.exemple'])
    expect(p.map((x) => [x.adresse, x.role])).toEqual([
      ['lea.bernard@it.acme.exemple', null],
      ['marc@acme.exemple', 'lecteur'],
      ['paul.leroy@acme.exemple', 'architecte'],
    ])
    await a.lister(APP, ['acme.exemple'])
    const jetons = appels.filter((r) => r.url.includes('login.microsoftonline.com'))
    expect(jetons).toHaveLength(1) // en cache
    expect(jetons[0]?.url).toBe('https://login.microsoftonline.com/tenant-essai/oauth2/v2.0/token')
    expect(jetons[0]?.corps).toContain('grant_type=client_credentials')
    expect(jetons[0]?.corps).toContain('scope=https%3A%2F%2Fgraph.microsoft.com%2F.default')
    const graph = appels.filter((r) => r.url.startsWith('https://graph.microsoft.com/v1.0/'))
    expect(graph.length).toBeGreaterThan(3)
    for (const r of graph) {
      expect(r.entetes['authorization']).toBe('Bearer jeton-graph-essai')
      expect(r.url).not.toContain(SECRET_HUB)
      expect(r.corps ?? '').not.toContain(SECRET_HUB)
    }
    const users = graph.find((r) => decodeURIComponent(r.url).includes('/users?'))
    expect(users?.entetes['consistencylevel']).toBe('eventual')
    expect(decodeURIComponent(users?.url ?? '')).toContain("endsWith(mail,'@acme.exemple') or endsWith(mail,'.acme.exemple')")
    expect(decodeURIComponent(graph[0]?.url ?? '')).toContain("appId eq 'app-acme'")
  })

  it('liste : suit la pagination de Graph, jamais un lien vers un autre hôte (le jeton ne part pas)', async () => {
    const { http } = graphFactice(base(), { pages: true })
    expect((await annuaireEntra(CFG, http).lister(APP, ['acme.exemple'])).find((p) => p.adresse === 'paul.leroy@acme.exemple')?.role).toBe('architecte')
    const { http: http2, appels } = graphFactice(base(), { suivantEtranger: true })
    await expect(annuaireEntra(CFG, http2).lister(APP, ['acme.exemple'])).rejects.toBeInstanceOf(ErreurAnnuaire)
    expect(appels.some((r) => r.url.startsWith('https://evil.exemple'))).toBe(false)
  })

  it('recherche d\'un compte par adresse : trois requêtes Graph séparées, correspondance exacte seulement (Request_UnsupportedQuery évité)', async () => {
    const { http, appels } = graphFactice(base())
    const a = annuaireEntra(CFG, http)
    expect(await a.compteExiste('Paul.Leroy@acme.exemple')).toBe(true)
    expect(await a.compteExiste('inconnu@acme.exemple')).toBe(false)
    // Aucune requête n'a combiné identities/any avec mail (refus 400 de Graph).
    expect(appels.some((r) => { const u = decodeURIComponent(r.url); return u.includes('identities/any') && u.includes('mail eq') })).toBe(false)
    expect(appels.filter((r) => decodeURIComponent(r.url).includes("userPrincipalName eq 'inconnu@acme.exemple'"))).toHaveLength(1)
  })

  it('inviter un nouvel utilisateur : compte local (identité emailAddress) puis attribution du rôle d\'application ; mot de passe jamais renvoyé', async () => {
    const e = base()
    const { http, appels } = graphFactice(e)
    const p = await annuaireEntra(CFG, http).inviter(APP, { adresse: 'sophie@acme.exemple', nom: 'Sophie Martin', role: 'porteur' })
    expect(p).toEqual({ id: 'u-nouveau', adresse: 'sophie@acme.exemple', nom: 'Sophie Martin', role: 'porteur' })
    const creation = appels.find((r) => r.methode === 'POST' && r.url.endsWith('/users'))
    const corps = JSON.parse(creation?.corps ?? '{}') as { identities: { signInType: string; issuer: string; issuerAssignedId: string }[]; passwordProfile: { password: string } }
    expect(corps.identities).toEqual([{ signInType: 'emailAddress', issuer: 'essai.onmicrosoft.com', issuerAssignedId: 'sophie@acme.exemple' }])
    expect(corps.passwordProfile.password.length).toBeGreaterThanOrEqual(24)
    expect(JSON.stringify(p)).not.toContain(corps.passwordProfile.password)
    const attribution = appels.find((r) => r.methode === 'POST' && r.url.endsWith('/servicePrincipals/sp-1/appRoleAssignedTo'))
    expect(JSON.parse(attribution?.corps ?? '{}')).toEqual({ principalId: 'u-nouveau', resourceId: 'sp-1', appRoleId: R.por })
  })

  it('inviter une personne déjà dans le CIAM (fédérée) : pas de création, seulement l\'attribution', async () => {
    const e = base()
    const { http, appels } = graphFactice(e)
    await annuaireEntra(CFG, http).inviter(APP, { adresse: 'lea.bernard@it.acme.exemple', nom: 'Léa Bernard', role: 'decideur' })
    expect(appels.some((r) => r.methode === 'POST' && r.url.endsWith('/users'))).toBe(false)
    expect(e.attributions.some((a) => a.principalId === 'u-lea' && a.appRoleId === R.dec)).toBe(true)
  })

  it('changer le rôle : attribue le nouveau PUIS retire l\'ancien ; retirer l\'accès : supprime les attributions Cadre', async () => {
    const e = base()
    const { http, appels } = graphFactice(e)
    const a = annuaireEntra(CFG, http)
    const p = await a.changerRole(APP, 'u-paul', 'decideur')
    expect(p.role).toBe('decideur')
    const ordre = appels.filter((r) => r.url.includes('appRoleAssignedTo') && r.methode !== 'GET').map((r) => r.methode)
    expect(ordre).toEqual(['POST', 'DELETE'])
    expect(e.attributions.filter((x) => x.principalId === 'u-paul').map((x) => x.appRoleId)).toEqual([R.dec])
    await a.retirerAcces(APP, 'u-paul')
    expect(e.attributions.some((x) => x.principalId === 'u-paul')).toBe(false)
    expect(appels.some((r) => r.methode === 'DELETE' && r.url.includes('/users/'))).toBe(false) // le compte n'est jamais supprimé
    expect(await a.obtenir(APP, 'inconnu')).toBeUndefined()
  })

  it('responsable_production : facultatif dans le CIAM (absent : on signale, on ne bloque pas) ; présent : attribué, de priorité entre decideur et porteur', async () => {
    const avertir = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const e = base()
    const sans = graphFactice(e)
    const a = annuaireEntra(CFG, sans.http)
    await expect(a.lister(APP, ['acme.exemple'])).resolves.toBeDefined()
    expect(avertir).toHaveBeenCalledTimes(1)
    await expect(a.changerRole(APP, 'u-lea', 'responsable_production')).rejects.toMatchObject({ code: 'mal_configure' })
    const e2 = base()
    e2.attributions.push({ id: 'a-x', principalId: 'u-lea', appRoleId: R.resp, principalType: 'User' }, { id: 'a-y', principalId: 'u-lea', appRoleId: R.por, principalType: 'User' })
    const avec = annuaireEntra(CFG, graphFactice(e2, { avecResponsable: true }).http)
    expect((await avec.obtenir(APP, 'u-lea'))?.role).toBe('responsable_production')
    const p = await avec.changerRole(APP, 'u-lea', 'responsable_production')
    expect(p.role).toBe('responsable_production')
    avertir.mockRestore()
  })

  it('erreurs : application absente → mal_configure ; Graph en panne ou refus → erreur sans secret ni corps Graph', async () => {
    const vide = graphFactice(base())
    const sansApp: ClientHttp = (r) => (r.url.includes('/servicePrincipals?') ? Promise.resolve({ statut: 200, corps: { value: [] } }) : vide.http(r))
    await expect(annuaireEntra(CFG, sansApp).lister(APP, ['acme.exemple'])).rejects.toMatchObject({ code: 'mal_configure' })
    const panne = graphFactice(base(), { erreur: 503 })
    const e1 = await annuaireEntra(CFG, panne.http).lister(APP, ['acme.exemple']).catch((x: unknown) => x)
    expect(e1).toMatchObject({ code: 'indisponible' })
    const refus = graphFactice(base(), { erreur: 403 })
    const e2 = await annuaireEntra(CFG, refus.http).lister(APP, ['acme.exemple']).catch((x: unknown) => x)
    expect(e2).toMatchObject({ code: 'refuse' })
    for (const e of [e1, e2]) {
      expect(String((e as Error).message)).not.toContain(SECRET_HUB)
      expect(String((e as Error).message)).not.toContain('contient')
    }
    const jetonRefuse = graphFactice(base(), { statutJeton: 401 })
    const e3 = await annuaireEntra(CFG, jetonRefuse.http).lister(APP, ['acme.exemple']).catch((x: unknown) => x)
    expect(e3).toMatchObject({ code: 'indisponible' })
    expect(String((e3 as Error).message)).not.toContain(SECRET_HUB)
  })

  it('un identifiant d\'application ou de personne douteux n\'est jamais envoyé à Graph', async () => {
    const { http, appels } = graphFactice(base())
    const a = annuaireEntra(CFG, http)
    await expect(a.lister({ code: 'x', appId: "x' or 1 eq 1 or appId eq '" }, ['acme.exemple'])).rejects.toMatchObject({ code: 'mal_configure' })
    expect(await a.obtenir(APP, "../../me")).toBeUndefined()
    expect(appels.some((r) => decodeURIComponent(r.url).includes('1 eq 1'))).toBe(false)
  })
})
