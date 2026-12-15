import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { describe, expect, it } from 'vitest'
import { annuaireEntra, type ClientHttp, type RequeteHttp } from './annuaire/entra-external-id.ts'
import { ErreurAnnuaire } from './annuaire/port.ts'
import { creerBanc, poserClient, sansScriptHub, SECRET_IA, toutLeContenu, type Banc } from './essais/outils.ts'

/** Graph factice : aucun réseau. Chaque appel est enregistré ; `echec` force un statut pour un appel donné. */
const OBJ = 'aaaaaaaa-0000-4000-8000-000000000001'
const APP = 'bbbbbbbb-0000-4000-8000-000000000002'
const SP = 'cccccccc-0000-4000-8000-000000000003'
const SECRET_GENERE = 'secret-genere-par-entra-xyz-4821'
const ARCHITECTE = 'j.martin@acme.exemple'

type Faux = {
  readonly appels: RequeteHttp[]
  readonly http: ClientHttp
  /** Appels « utiles » (sans jeton), `METHODE chemin`. */
  readonly traces: () => string[]
  readonly corps: (methode: string, chemin: RegExp) => Record<string, unknown>
  readonly attentes: number[]
  tags: string[]
  compteAbsent: boolean
  /** appId d'une application qui porte déjà le tag du client (doublon). */
  existante: string | undefined
  echec: (methode: string, chemin: string, essai: number) => { statut: number; corps?: unknown } | undefined
}

type Scope = { id: string; value: string; type: string; isEnabled: boolean }
type CorpsApp = {
  displayName: string
  signInAudience: string
  web: unknown
  api: { requestedAccessTokenVersion: number; oauth2PermissionScopes: Scope[] }
  appRoles: { id: string; value: string }[]
  optionalClaims: unknown
  requiredResourceAccess: unknown
  tags: string[]
}
type CorpsPatch = { identifierUris: string[]; api: { oauth2PermissionScopes: Scope[]; preAuthorizedApplications: unknown } }

const chemin = (url: string): string => url.replace('https://graph.microsoft.com/v1.0', '')

const fauxGraph = (): Faux => {
  const appels: RequeteHttp[] = []
  const vus = new Map<string, number>()
  const faux: Faux = {
    appels,
    attentes: [],
    tags: ['cadre', 'cadre-client:acme'],
    compteAbsent: false,
    existante: undefined,
    echec: () => undefined,
    traces: () => appels.filter((a) => !a.url.includes('/oauth2/')).map((a) => `${a.methode} ${decodeURIComponent(chemin(a.url)).split('?')[0] ?? ''}`),
    corps: (methode, motif) => {
      const a = appels.find((x) => x.methode === methode && motif.test(chemin(x.url)))
      return a?.corps !== undefined ? (JSON.parse(a.corps) as Record<string, unknown>) : {}
    },
    http: (r) => {
      appels.push(r)
      if (r.url.includes('/oauth2/')) return Promise.resolve({ statut: 200, corps: { access_token: 'jeton-graph-essai', expires_in: 3600 } })
      const p = chemin(r.url)
      const cle = `${r.methode} ${p.split('?')[0] ?? ''}`
      const essai = (vus.get(cle) ?? 0) + 1
      vus.set(cle, essai)
      const e = faux.echec(r.methode, p, essai)
      if (e !== undefined) return Promise.resolve({ statut: e.statut, corps: e.corps })
      if (r.methode === 'POST' && p === '/applications') return Promise.resolve({ statut: 201, corps: { id: OBJ, appId: APP } })
      if (r.methode === 'PATCH') return Promise.resolve({ statut: 204, corps: undefined })
      if (p.endsWith('/addPassword')) return Promise.resolve({ statut: 200, corps: { secretText: SECRET_GENERE, endDateTime: '2028-12-11T14:32:00Z' } })
      if (r.methode === 'POST' && p === '/servicePrincipals') return Promise.resolve({ statut: 201, corps: { id: SP } })
      if (r.methode === 'GET' && p.startsWith('/users')) return Promise.resolve({ statut: 200, corps: { value: faux.compteAbsent ? [] : [{ id: 'u-1', displayName: 'J. Martin', mail: /mail eq '([^']+)'/.exec(decodeURIComponent(p))?.[1] ?? ARCHITECTE }] } })
      if (r.methode === 'POST' && p.endsWith('/appRoleAssignedTo')) return Promise.resolve({ statut: 201, corps: {} })
      if (r.methode === 'GET' && p.startsWith('/applications?')) return Promise.resolve({ statut: 200, corps: { value: faux.existante !== undefined ? [{ appId: faux.existante }] : [] } })
      if (r.methode === 'GET' && p.startsWith(`/applications/${OBJ}`)) return Promise.resolve({ statut: 200, corps: { id: OBJ, tags: faux.tags } })
      if (r.methode === 'DELETE') return Promise.resolve({ statut: 204, corps: undefined })
      return Promise.resolve({ statut: 500, corps: undefined })
    },
  }
  return faux
}

const cfgEntra = { tenant: 'tenant-essai', clientId: 'hub-essai', clientSecret: 'secret-hub-essai-0001', emetteur: 'essai.onmicrosoft.com' }
const adaptateur = (f: Faux): ReturnType<typeof annuaireEntra> => annuaireEntra(cfgEntra, f.http, () => Date.parse('2026-12-11T14:32:00Z'), (ms) => (f.attentes.push(ms), Promise.resolve()))

const ENV_ENTRA = {
  CADRE_HUB_ANNUAIRE: 'entra-external-id',
  CADRE_HUB_ENTRA_TENANT: cfgEntra.tenant,
  CADRE_HUB_ENTRA_CLIENT_ID: cfgEntra.clientId,
  CADRE_HUB_ENTRA_CLIENT_SECRET: cfgEntra.clientSecret,
  CADRE_HUB_ENTRA_EMETTEUR: cfgEntra.emetteur,
}

const bancGraph = async (f: Faux, sopsEchoue = false): Promise<Banc> => creerBanc(ENV_ENTRA, undefined, { applications: adaptateur(f), sopsEchoue })

const formAuto = (surcharge: Record<string, string | string[]> = {}): Record<string, string | readonly string[]> => ({
  act: 'creer',
  appli: 'auto',
  nom: 'ACME Industrie',
  code: 'acme',
  url: 'https://acme.cadre.exemple.fr',
  fuseau: 'Europe/Paris',
  langue: 'fr',
  domaine: ['acme.exemple'],
  domaine_nouveau: '',
  premierArchitecte: ARCHITECTE,
  architecture: '1',
  palier: ['25'],
  mcp: '0',
  assistantFournisseur: 'anthropic',
  assistantModele: 'claude-sonnet',
  donneesDepart: 'aucun',
  pilote: 'compose',
  topologie: 'separee',
  secretAssistant: SECRET_IA,
  ...surcharge,
})

const journalDe = (b: Banc): string => {
  try {
    return readFileSync(join(b.racine, 'journal', 'hub.jsonl'), 'utf8')
  } catch {
    return ''
  }
}

describe('adaptateur Graph : création de l\'application', () => {
  it('appels dans l\'ordre, avec le réglage exact du README § 2', async () => {
    const f = fauxGraph()
    const a = adaptateur(f)
    const r = await a.creerApplication({ code: 'acme', nom: 'ACME Industrie', url: 'https://acme.cadre.exemple.fr/' })
    expect(r).toMatchObject({ appId: APP, objectId: OBJ, nom: 'Cadre ACME Industrie (acme)', secret: SECRET_GENERE })
    expect(r.secretExpire).toBe('2028-12-11T14:32:00.000Z')
    expect(f.traces()).toEqual(['POST /applications', `PATCH /applications/${OBJ}`, `POST /applications/${OBJ}/addPassword`, 'POST /servicePrincipals'])

    const c = f.corps('POST', /^\/applications$/) as CorpsApp
    expect(c.displayName).toBe('Cadre ACME Industrie (acme)')
    expect(c.signInAudience).toBe('AzureADMyOrg')
    expect(c.web).toEqual({ redirectUris: ['https://acme.cadre.exemple.fr/auth/retour'] })
    expect(c.api.requestedAccessTokenVersion).toBe(2)
    const scope = c.api.oauth2PermissionScopes[0]
    expect(scope).toMatchObject({ value: 'acces', type: 'Admin', isEnabled: true })
    expect(c.appRoles.map((x) => x.value)).toEqual(['architecte', 'decideur', 'responsable_production', 'porteur', 'lecteur'])
    for (const role of c.appRoles) expect(role).toMatchObject({ allowedMemberTypes: ['User'], isEnabled: true })
    expect(new Set([scope?.id, ...c.appRoles.map((x) => x.id)]).size).toBe(6)
    expect(c.optionalClaims).toEqual({ accessToken: [{ name: 'email' }] })
    expect(c.requiredResourceAccess).toEqual([
      {
        resourceAppId: '00000003-0000-0000-c000-000000000000',
        resourceAccess: ['37f7f235-527c-4136-accd-4a02d197296e', '14dad69e-099b-42c9-810b-d002981feec1', '64a6cdd6-aab1-4aaf-94b8-3cc8405e90d0', '7427e0e9-2fba-42fe-b0c0-848c9e6a8182'].map((id) => ({ id, type: 'Scope' })),
      },
    ])
    expect(c.tags).toEqual(['cadre', 'cadre-client:acme'])

    const patch = f.corps('PATCH', /^\/applications\//) as CorpsPatch
    expect(patch.identifierUris).toEqual([`api://${APP}`])
    expect(patch.api.oauth2PermissionScopes).toEqual([scope]) // renvoyés : un PATCH d'api remplace l'objet
    expect(patch.api.preAuthorizedApplications).toEqual([{ appId: APP, delegatedPermissionIds: [scope?.id] }])
    expect(f.corps('POST', /addPassword$/)).toHaveProperty('passwordCredential.endDateTime', '2028-12-11T14:32:00.000Z')
    expect(f.corps('POST', /^\/servicePrincipals$/)).toEqual({ appId: APP, appRoleAssignmentRequired: true, tags: ['WindowsAzureActiveDirectoryIntegratedApp'] })

    // premier architecte : appels 6 puis 8, sans relire les rôles
    await a.attribuerPremierArchitecte({ code: 'acme', appId: APP, adresse: ARCHITECTE })
    const attribution = f.corps('POST', /appRoleAssignedTo$/)
    expect(attribution).toMatchObject({ principalId: 'u-1', resourceId: SP, appRoleId: c.appRoles[0]?.id })
    expect(f.traces().slice(4)).toEqual(['GET /users', `POST /servicePrincipals/${SP}/appRoleAssignedTo`])
  })

  it('premier architecte : 5 essais espacés (réplication), puis abandon', async () => {
    const f = fauxGraph()
    f.echec = (m, p, essai) => (m === 'POST' && p.endsWith('/appRoleAssignedTo') && essai < 3 ? { statut: 404 } : undefined)
    const a = adaptateur(f)
    await a.creerApplication({ code: 'acme', nom: 'ACME', url: 'https://acme.cadre.exemple.fr' })
    await a.attribuerPremierArchitecte({ code: 'acme', appId: APP, adresse: ARCHITECTE })
    expect(f.attentes).toEqual([2000, 4000])
    expect(f.traces().filter((t) => t.endsWith('/appRoleAssignedTo'))).toHaveLength(3)

    const g = fauxGraph()
    g.echec = (m, p) => (m === 'POST' && p.endsWith('/appRoleAssignedTo') ? { statut: 404 } : undefined)
    const b = adaptateur(g)
    await b.creerApplication({ code: 'acme', nom: 'ACME', url: 'https://acme.cadre.exemple.fr' })
    await expect(b.attribuerPremierArchitecte({ code: 'acme', appId: APP, adresse: ARCHITECTE })).rejects.toBeInstanceOf(ErreurAnnuaire)
    expect(g.traces().filter((t) => t.endsWith('/appRoleAssignedTo'))).toHaveLength(5)
  })

  it('réplication : PATCH, addPassword et principal de service réessayés sur 404 / 400 juste après la création', async () => {
    const f = fauxGraph()
    f.echec = (m, p, essai) =>
      (m === 'PATCH' && essai < 2) || (p.endsWith('/addPassword') && essai < 3) || (p === '/servicePrincipals' && m === 'POST' && essai < 2)
        ? { statut: m === 'POST' && p === '/servicePrincipals' ? 400 : 404 }
        : undefined
    const cree = await adaptateur(f).creerApplication({ code: 'acme', nom: 'ACME', url: 'https://acme.cadre.exemple.fr' })
    expect(cree.appId).toBe(APP)
    expect(f.attentes).toEqual([2000, 2000, 4000, 2000])
    expect(f.traces().some((t) => t.startsWith('DELETE'))).toBe(false)
  })

  it('réplication : 403 au PATCH juste après la création (hub pas encore propriétaire) → réessayé, création réussie', async () => {
    const f = fauxGraph()
    f.echec = (m, _p, essai) => (m === 'PATCH' && essai < 3 ? { statut: 403, corps: { error: { code: 'Authorization_RequestDenied' } } } : undefined)
    const cree = await adaptateur(f).creerApplication({ code: 'acme', nom: 'ACME', url: 'https://acme.cadre.exemple.fr' })
    expect(cree.appId).toBe(APP)
    expect(f.traces().filter((t) => t.startsWith('PATCH'))).toHaveLength(3)
  })

  it('réplication : 404 persistant au PATCH → abandon après 7 essais, puis compensation', async () => {
    const f = fauxGraph()
    f.echec = (m) => (m === 'PATCH' ? { statut: 404 } : undefined)
    await expect(adaptateur(f).creerApplication({ code: 'acme', nom: 'ACME', url: 'https://acme.cadre.exemple.fr' })).rejects.toBeInstanceOf(ErreurAnnuaire)
    expect(f.traces().filter((t) => t.startsWith('PATCH'))).toHaveLength(7)
    expect(f.traces().at(-1)).toBe(`DELETE /applications/${OBJ}`)
  })

  it('échec à l\'addPassword : DELETE de l\'application, erreur sans secret', async () => {
    const f = fauxGraph()
    f.echec = (_m, p) => (p.endsWith('/addPassword') ? { statut: 403, corps: { error: { code: 'Authorization_RequestDenied' } } } : undefined)
    const a = adaptateur(f)
    const e = await a.creerApplication({ code: 'acme', nom: 'ACME', url: 'https://acme.cadre.exemple.fr' }).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ErreurAnnuaire)
    expect(String((e as Error).message)).toContain('Authorization_RequestDenied')
    expect(f.traces().at(-1)).toBe(`DELETE /applications/${OBJ}`)
    expect(f.traces()).not.toContain('POST /servicePrincipals')
  })

  it('échec de la toute première création : rien à compenser (pas de DELETE)', async () => {
    const f = fauxGraph()
    f.echec = (m, p) => (m === 'POST' && p === '/applications' ? { statut: 500 } : undefined)
    await expect(adaptateur(f).creerApplication({ code: 'acme', nom: 'ACME', url: 'https://acme.cadre.exemple.fr' })).rejects.toBeInstanceOf(ErreurAnnuaire)
    expect(f.traces().some((t) => t.startsWith('DELETE'))).toBe(false)
  })

  it('suppression : refusée sans le tag cadre-client:<code>, acceptée avec', async () => {
    const f = fauxGraph()
    f.tags = ['cadre', 'cadre-client:autre']
    const a = adaptateur(f)
    await expect(a.supprimerApplication({ code: 'acme', objectId: OBJ })).rejects.toMatchObject({ code: 'refuse' })
    expect(f.traces()).toEqual([`GET /applications/${OBJ}`])
    f.tags = []
    await expect(a.supprimerApplication({ code: 'acme', objectId: OBJ })).rejects.toMatchObject({ code: 'refuse' })
    f.tags = ['cadre', 'cadre-client:acme']
    await a.supprimerApplication({ code: 'acme', objectId: OBJ })
    expect(f.traces().at(-1)).toBe(`DELETE /applications/${OBJ}`)
    await expect(a.supprimerApplication({ code: 'acme', objectId: '../../x' })).rejects.toBeInstanceOf(ErreurAnnuaire)
  })
})

describe('création d\'un client : application Entra automatique', () => {
  it('consentement : déclaré par l\'opérateur, la fiche passe à « donné » et le bandeau de création disparaît', async () => {
    const f = fauxGraph()
    const b = await bancGraph(f)
    await b.post('/clients', formAuto())
    expect((await b.get('/clients/acme?appli=creee')).body).toContain("J'ai donné le consentement")
    const r = await b.post('/clients/acme/consentement', {})
    expect(r.statusCode).toBe(302)
    const appli = JSON.parse(readFileSync(join(b.racine, 'clients', 'acme', 'appli-entra.json'), 'utf8')) as { consentementLe?: string }
    expect(appli.consentementLe).toBeDefined()
    const fiche = (await b.get('/clients/acme?appli=creee')).body
    expect(fiche).toContain('donné le')
    expect(fiche).not.toContain('Application Entra créée.')
  })

  it('auto : application créée, descripteur rempli, secret chiffré, appli-entra.json sans secret, fiche avec consentement', async () => {
    const f = fauxGraph()
    const b = await bancGraph(f)
    const r = await b.post('/clients', formAuto({ mcp: '1' }))
    expect(r.statusCode).toBe(302)
    expect(r.headers.location).toBe('/clients/acme?appli=creee')
    expect(f.traces().filter((t) => !t.startsWith('GET /users'))).toEqual(['GET /applications', 'POST /applications', `PATCH /applications/${OBJ}`, `POST /applications/${OBJ}/addPassword`, 'POST /servicePrincipals', `POST /servicePrincipals/${SP}/appRoleAssignedTo`])

    const d = parse(readFileSync(join(b.racine, 'clients', 'acme', 'client.yaml'), 'utf8')) as { idp: Record<string, string>; offre: { mcp: { audience: string } } }
    expect(d.idp['client_id']).toBe(APP)
    expect(d.idp['audience']).toBe(APP)
    expect(d.idp['scopes']).toBe(`openid profile email offline_access api://${APP}/acces`)
    expect(d.offre.mcp.audience).toBe(`api://${APP}/mcp`)

    const appli = JSON.parse(readFileSync(join(b.racine, 'clients', 'acme', 'appli-entra.json'), 'utf8')) as Record<string, unknown>
    expect(appli).toEqual({ appId: APP, objectId: OBJ, nom: 'Cadre ACME Industrie (acme)', creeeLe: '2026-12-11T14:32:00.000Z', secretExpire: '2028-12-11T14:32:00.000Z', premierArchitecte: ARCHITECTE, creeeParHub: true })

    // le secret généré n'est chiffré que par un fichier temporaire de sops ; nulle part en clair
    const sops = b.appels.filter((x) => x.commande === 'sops')
    expect(sops).toHaveLength(1)
    expect(sops[0]?.options?.entree).toContain(`CADRE_OIDC_CLIENT_SECRET: ${SECRET_GENERE}`)
    expect(toutLeContenu(b.racine)).not.toContain(SECRET_GENERE)

    const fiche = await b.get('/clients/acme?appli=creee')
    expect(fiche.body).toContain('Application Entra créée.')
    expect(fiche.body).toContain('Cadre ACME Industrie (acme)')
    expect(fiche.body).toContain('bbbb…0002')
    expect(fiche.body).toContain('par le hub, le 11/12/2026 15:32')
    expect(fiche.body).toContain('expire le 11/12/2028')
    expect(fiche.body).toContain('à donner')
    expect(fiche.body).toContain(ARCHITECTE)
    expect(fiche.body).toContain(`https://login.microsoftonline.com/tenant-essai/adminconsent?client_id=${APP}`)
    expect(fiche.body).toContain(`https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/~/Overview/appId/${APP}`)
    expect(fiche.body).not.toContain(SECRET_GENERE)

    const j = journalDe(b)
    for (const action of ['appli_creee', 'premier_architecte', 'creation']) expect(j).toContain(`"action":"${action}"`)
    expect(j).toContain(APP)
    expect(j).not.toContain(SECRET_GENERE)
    expect(j).not.toContain(ARCHITECTE) // adresse masquée
  })

  it('échec à l\'addPassword : application supprimée, rien dans le registre, bandeau d\'erreur, secret absent', async () => {
    const f = fauxGraph()
    f.echec = (_m, p) => (p.endsWith('/addPassword') ? { statut: 500 } : undefined)
    const b = await bancGraph(f)
    const r = await b.post('/clients', formAuto())
    expect(r.statusCode).toBe(502)
    expect(r.body).toContain('La création de l&#39;application Entra a échoué.')
    expect(r.body).toContain('Rien n&#39;a été créé, ni dans Entra ni dans le registre.')
    expect(f.traces().at(-1)).toBe(`DELETE /applications/${OBJ}`)
    expect(existsSync(join(b.racine, 'clients'))).toBe(false)
    expect(b.appels.filter((x) => x.commande === 'sops')).toEqual([])
    const j = journalDe(b)
    expect(j).toContain('"action":"appli_echec"')
    expect(j).not.toContain(SECRET_GENERE)
    expect(r.body).not.toContain(SECRET_GENERE)
  })

  it('échec de l\'attribution du premier architecte : application supprimée, rien dans le registre', async () => {
    const f = fauxGraph()
    f.echec = (m, p) => (m === 'POST' && p.endsWith('/appRoleAssignedTo') ? { statut: 400 } : undefined)
    const b = await creerBanc(ENV_ENTRA, undefined, { applications: adaptateur(f) })
    const r = await b.post('/clients', formAuto())
    expect(r.statusCode).toBe(502)
    expect(f.traces().at(-1)).toBe(`DELETE /applications/${OBJ}`)
    expect(existsSync(join(b.racine, 'clients'))).toBe(false)
    expect(journalDe(b)).toContain('"action":"appli_supprimee"')
  })

  it('échec du chiffrement après la création : application supprimée (compensation)', async () => {
    const f = fauxGraph()
    const b = await bancGraph(f, true)
    const r = await b.post('/clients', formAuto())
    expect(r.statusCode).toBe(500)
    expect(r.body).toContain('Chiffrement des secrets impossible')
    expect(f.traces().at(-1)).toBe(`DELETE /applications/${OBJ}`)
    expect(existsSync(join(b.racine, 'clients', 'acme'))).toBe(false)
    expect(r.body).not.toContain(SECRET_GENERE)
  })

  it('403 Authorization_RequestDenied : le bandeau nomme le droit manquant, le détail va en console', async () => {
    const f = fauxGraph()
    f.echec = (m, p) => (m === 'POST' && p === '/applications' ? { statut: 403, corps: { error: { code: 'Authorization_RequestDenied' } } } : undefined)
    const b = await bancGraph(f)
    const r = await b.post('/clients', formAuto())
    expect(r.statusCode).toBe(502)
    expect(r.body).toContain('droit manquant : Application.ReadWrite.OwnedBy sur l&#39;application du hub')
    expect(r.body).toContain('Le détail technique est dans la console du hub.')
    expect(existsSync(join(b.racine, 'clients'))).toBe(false)
  })

  it('premier architecte hors des domaines, absent ou invalide : refusé sous le champ, aucun appel Graph', async () => {
    const f = fauxGraph()
    const b = await bancGraph(f)
    for (const adresse of ['paul@autre.exemple', '', 'pas-une-adresse']) {
      const r = await b.post('/clients', formAuto({ premierArchitecte: adresse }))
      expect(r.statusCode).toBe(422)
      expect(r.body).toMatch(/Adresse du premier architecte requise|doit être dans les domaines|Adresse de courriel invalide/)
    }
    expect(f.appels).toEqual([])
    // sous-domaine : accepté
    const ok = await b.post('/clients', formAuto({ premierArchitecte: 'x@it.acme.exemple' }))
    expect(ok.statusCode).toBe(302)
  })

  it('premier architecte d\'un domaine de l\'opérateur (CADRE_DOMAINES_OPERATEUR) : accepté pour tout client', async () => {
    const f = fauxGraph()
    const b = await creerBanc({ ...ENV_ENTRA, CADRE_DOMAINES_OPERATEUR: 'operateur.exemple' }, undefined, { applications: adaptateur(f) })
    const r = await b.post('/clients', formAuto({ premierArchitecte: 'moi@operateur.exemple' }))
    expect(r.statusCode).toBe(302)
  })

  it('doublon : une application porte déjà le tag du code → refus 409, aucune création ; deux envois simultanés → une seule application', async () => {
    const f = fauxGraph()
    f.existante = 'dddddddd-0000-4000-8000-000000000009'
    const b = await bancGraph(f)
    const r = await b.post('/clients', formAuto())
    expect(r.statusCode).toBe(409)
    expect(r.body).toMatch(/application Entra existe déjà pour ce code/i)
    expect(f.traces()).not.toContain('POST /applications')

    const g = fauxGraph()
    const c = await bancGraph(g)
    const [r1, r2] = await Promise.all([c.post('/clients', formAuto()), c.post('/clients', formAuto())])
    expect([r1.statusCode, r2.statusCode].sort()).toEqual([302, 409])
    expect(g.traces().filter((t) => t === 'POST /applications')).toHaveLength(1)
  })

  it('compte du premier architecte introuvable dans le tenant : refus AVANT la création de l\'application', async () => {
    const f = fauxGraph()
    f.compteAbsent = true
    const b = await bancGraph(f)
    const r = await b.post('/clients', formAuto())
    expect(r.statusCode).toBe(422)
    expect(r.body).toContain('Aucun compte avec cette adresse dans le tenant')
    expect(f.traces().some((t) => t === 'POST /applications')).toBe(false)
  })

  it('« application existante » : aucun appel Entra ; client_id = audience, scopes déduits ; le secret saisi est chiffré', async () => {
    const f = fauxGraph()
    const b = await bancGraph(f)
    const id = '22222222-2222-2222-2222-222222222222'
    const r = await b.post('/clients', formAuto({ appli: 'existante', idpClientId: id, secretOidc: 'secret-saisi-par-operateur-55', premierArchitecte: '' }))
    expect(r.statusCode).toBe(302)
    expect(r.headers.location).toBe('/clients/acme?demande=creer')
    expect(f.appels).toEqual([])
    const d = parse(readFileSync(join(b.racine, 'clients', 'acme', 'client.yaml'), 'utf8')) as { idp: Record<string, string> }
    expect(d.idp).toMatchObject({ client_id: id, audience: id, scopes: `openid profile email offline_access api://${id}/acces` })
    expect(existsSync(join(b.racine, 'clients', 'acme', 'appli-entra.json'))).toBe(false)
    expect(b.appels.find((x) => x.commande === 'sops')?.options?.entree).toContain('secret-saisi-par-operateur-55')
    const fiche = await b.get('/clients/acme')
    expect(fiche.body).not.toContain('Application Entra</h2>')
    // existante : client_id et secret requis
    const sans = await b.post('/clients', formAuto({ code: 'autre', domaine: ['autre.exemple'], appli: 'existante', idpClientId: '', secretOidc: '' }))
    expect(sans.statusCode).toBe(422)
    expect(sans.body).toContain('Secret de l&#39;application requis')
  })

  it('formulaire : choix auto par défaut, champ Audience supprimé, secret de l\'appli seulement dans « existante »', async () => {
    const b = await creerBanc()
    const r = await b.get('/clients/nouveau')
    expect(r.body).toContain('Créer l&#39;application dans Entra (recommandé)')
    expect(r.body).toMatch(/name="appli" value="auto" checked/)
    expect(r.body).toContain('Premier architecte')
    expect(r.body).toContain('Application qui sera créée')
    expect(r.body).not.toContain('idpAudience')
    expect(r.body).not.toContain('>Audience<')
    expect(r.body).toContain('Application existante')
    expect(r.body).toContain('Application (client_id)')
    expect(sansScriptHub(r.body)).not.toMatch(/style="|<script/)
    // un seul champ de secret d'application, dans la section 3 (avant « Offre »)
    expect(r.body.indexOf('id="secretOidc"')).toBeLessThan(r.body.indexOf('<span class="n">4</span>'))
  })

  it('mode mémoire : création simulée, consentement désactivé, aucun secret fictif visible', async () => {
    const b = await creerBanc()
    const r = await b.post('/clients', formAuto())
    expect(r.statusCode).toBe(302)
    const appli = JSON.parse(readFileSync(join(b.racine, 'clients', 'acme', 'appli-entra.json'), 'utf8')) as { appId: string }
    const fiche = await b.get('/clients/acme?appli=creee')
    expect(fiche.body).toContain('Application Entra')
    expect(fiche.body).toContain('aria-disabled="true"')
    expect(fiche.body).not.toContain('adminconsent')
    expect(fiche.body).toContain(appli.appId.slice(0, 4))
    expect(toutLeContenu(b.racine)).not.toContain('secret-fictif')
    expect(journalDe(b)).not.toContain('secret-fictif')
  })
})

describe('suppression du client : application Entra', () => {
  const creer = async (f: Faux): Promise<Banc> => {
    const b = await bancGraph(f)
    expect((await b.post('/clients', formAuto())).statusCode).toBe(302)
    f.appels.length = 0
    return b
  }

  it('supprime aussi l\'application créée par le hub (après la demande au spawner)', async () => {
    const f = fauxGraph()
    const b = await creer(f)
    const r = await b.post('/clients/acme/supprimer', { confirmation: 'acme' })
    expect(r.headers.location).toBe('/?demande=supprimer-appli')
    expect(f.traces()).toEqual([`GET /applications/${OBJ}`, `DELETE /applications/${OBJ}`])
    expect(journalDe(b)).toContain('"action":"appli_supprimee"')
  })

  it('un échec Entra est journalisé et affiché, la suppression de la stack est quand même demandée', async () => {
    const f = fauxGraph()
    const b = await creer(f)
    f.echec = (m) => (m === 'DELETE' ? { statut: 500 } : undefined)
    const r = await b.post('/clients/acme/supprimer', { confirmation: 'acme' })
    expect(r.headers.location).toBe('/?demande=supprimer-appli-echec')
    expect(journalDe(b)).toContain('"action":"appli_echec"')
    expect(journalDe(b)).toContain('"action":"suppression"')
    const liste = await b.get('/?demande=supprimer-appli-echec')
    expect(liste.body).toContain('la suppression de l&#39;application Entra a échoué')
  })

  it('application sans le tag du client : suppression refusée côté Graph (jamais de DELETE) mais la stack part', async () => {
    const f = fauxGraph()
    const b = await creer(f)
    f.tags = ['cadre', 'cadre-client:ailleurs']
    const r = await b.post('/clients/acme/supprimer', { confirmation: 'acme' })
    expect(r.headers.location).toBe('/?demande=supprimer-appli-echec')
    expect(f.traces()).toEqual([`GET /applications/${OBJ}`])
  })

  it('application « existante » (pas créée par le hub) : jamais touchée', async () => {
    const f = fauxGraph()
    const b = await bancGraph(f)
    poserClient(b.racine, 'acme', ['acme.exemple'])
    const r = await b.post('/clients/acme/supprimer', { confirmation: 'acme' })
    expect(r.headers.location).toBe('/?demande=supprimer')
    expect(f.appels).toEqual([])
  })
})
