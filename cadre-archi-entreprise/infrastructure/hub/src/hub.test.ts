import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { creerBanc, MAINTENANT, poserClient, sansScriptHub, SECRET_IA, SECRET_OIDC, toutLeContenu, type Banc } from './essais/outils.ts'

const etatActif = (code: string, extra: Record<string, unknown> = {}): unknown => ({
  version: 1,
  code,
  etat: 'actif',
  pilote: 'compose',
  version_installee: '2026.12.11',
  mis_a_jour: MAINTENANT.toISOString(),
  briques: ['front', 'api', 'rendu', 'mcp'].map((nom) => ({ nom, etat: nom === 'mcp' ? 'desactivee' : 'repond', controle: new Date(MAINTENANT.getTime() - 20000).toISOString() })),
  derniere_sauvegarde: { quand: '2026-12-11T01:00:00.000Z', fichier: `referentiel-${code}-20261211T010000Z.tar.gz` },
  ...extra,
})

const demandes = (b: Banc): string[] => {
  try {
    return readdirSync(join(b.racine, 'demandes')).filter((n) => n.endsWith('.json'))
  } catch {
    return []
  }
}

const formulaireValide = (surcharge: Record<string, string | string[]> = {}): Record<string, string | readonly string[]> => ({
  act: 'creer',
  nom: 'Brico Démo',
  code: 'brico-demo',
  url: 'brico-demo.cadre.exemple.fr',
  fuseau: 'Europe/Paris',
  langue: 'fr',
  domaine: ['bricodemo.exemple', 'it.bricodemo.exemple'],
  domaine_nouveau: '',
  appli: 'existante',
  idpClientId: '22222222-2222-2222-2222-222222222222',
  architecture: '1',
  palier: ['25', '50'],
  mcp: '0',
  assistantFournisseur: 'anthropic',
  assistantModele: 'claude-sonnet',
  donneesDepart: 'aucun',
  pilote: 'kubernetes',
  topologie: 'separee',
  secretOidc: SECRET_OIDC,
  secretAssistant: SECRET_IA,
  ...surcharge,
})

describe('pages rendues côté serveur', () => {
  it('liste : clients, états, santé des briques, filtre, bandeau d\'erreur', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    poserClient(b.racine, 'helianthe', ['helianthe.exemple'], {
      etat: etatActif('helianthe', {
        etat: 'en-erreur',
        briques: [
          { nom: 'front', etat: 'repond', controle: MAINTENANT.toISOString() },
          { nom: 'api', etat: 'ne-repond-pas', depuis: '2026-12-11T07:12:00.000Z', controle: MAINTENANT.toISOString(), detail: 'ALB : unhealthy (Target.FailedHealthChecks)' },
          { nom: 'rendu', etat: 'repond', controle: MAINTENANT.toISOString() },
          { nom: 'mcp', etat: 'desactivee', controle: MAINTENANT.toISOString() },
        ],
      }),
    })
    poserClient(b.racine, 'neuf', ['neuf.exemple']) // déposé, jamais remonté par le spawner
    const r = await b.get('/')
    expect(r.statusCode).toBe(200)
    expect(r.body).toContain('Client acme')
    expect(r.body).toContain('3 clients sur ce hub')
    expect(r.body).toContain('Tous (3)')
    expect(r.body).toContain('En erreur (1)')
    expect(r.body).toContain('En attente (1)')
    expect(r.body).toContain('ne répond plus depuis 08:12') // 07:12 UTC = 08:12 à Paris
    expect(r.body).toContain('11 déc. 2026, 02:00')
    const filtre = await b.get('/?etat=en-erreur')
    expect(filtre.body).toContain('Client helianthe')
    expect(filtre.body).not.toContain('Client acme<')
    // La cause remontée par le spawner (santé ALB, raison du pod) s'affiche dans la fiche, sans aller voir la console.
    expect((await b.get('/clients/helianthe')).body).toContain('ALB : unhealthy (Target.FailedHealthChecks)')
  })

  it('fiche : résumé, domaines, personnes, sauvegardes, journal ; sans script ni style en ligne', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    b.annuaire.semer({ adresse: 'paul.leroy@acme.exemple', nom: 'Paul Leroy' }, { appId: 'cadre-acme', role: 'architecte' })
    b.annuaire.semer({ adresse: 'lea.bernard@acme.exemple', nom: 'Léa Bernard' })
    b.annuaire.semer({ adresse: 'intrus@autre.exemple', nom: 'Intrus' })
    const resume = await b.get('/clients/acme')
    expect(resume.statusCode).toBe(200)
    for (const attendu of ['Santé des briques', 'Ressources et hébergement', 'Mettre à jour vers 2026.12.18', 'Zone dangereuse', 'Appliquer / Réessayer', 'cadre-acme', 'il y a 20 s']) expect(resume.body).toContain(attendu)
    expect((await b.get('/clients/acme/domaines')).body).toContain('acme.exemple')
    const personnes = await b.get('/clients/acme/personnes')
    expect(personnes.body).toContain('Paul Leroy')
    expect(personnes.body).toContain('sans rôle')
    expect(personnes.body).not.toContain('Intrus')
    expect((await b.get('/clients/acme/sauvegardes')).body).toContain('Aucune sauvegarde')
    expect((await b.get('/clients/acme/journal')).body).toContain('Le journal ne peut être ni modifié ni effacé depuis le hub.')
    for (const url of ['/', '/clients/nouveau', '/clients/acme', '/clients/acme/supprimer', '/clients/acme/journal']) {
      const p = await b.get(url)
      expect(sansScriptHub(p.body), url).not.toMatch(/<script|\sstyle="|\sonclick=|\sonerror=|javascript:/i)
      expect(p.headers['content-security-policy'], url).toContain("default-src 'self'")
    }
  })

  it('échappe une donnée hostile (nom du client, détail du journal, personne de l\'annuaire)', async () => {
    const b = await creerBanc()
    const hostile = '<img src=x onerror=alert(1)>'
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    writeFileSync(join(b.racine, 'clients', 'acme', 'client.yaml'), readFileSync(join(b.racine, 'clients', 'acme', 'client.yaml'), 'utf8').replace('nom: Client acme', `nom: "${hostile}"`))
    await b.journal.ajouter({ qui: { type: 'operateur', id: 'x', nom: hostile }, client: 'acme', action: 'sauvegarde', detail: '"><script>alert(2)</script>' })
    b.annuaire.semer({ adresse: 'xss@acme.exemple', nom: hostile }, { appId: 'cadre-acme', role: 'lecteur' })
    for (const url of ['/', '/clients/acme', '/clients/acme/journal', '/clients/acme/personnes', '/journal']) {
      const p = await b.get(url)
      expect(p.body, url).not.toContain('<img src=x')
      expect(sansScriptHub(p.body), url).not.toContain('<script')
      expect(p.body, url).toContain('&lt;')
    }
  })

  it('le formulaire a les sept sections de la maquette et la barre fixe', async () => {
    const b = await creerBanc()
    const r = await b.get('/clients/nouveau')
    for (const titre of ['Identité', 'Domaines de messagerie autorisés', 'Connexion (Entra)', 'Offre', 'Données de départ', 'Hébergement', 'Secrets', 'Ce qui va se passer']) expect(r.body).toContain(titre)
    expect(r.body).toContain('class="barre"')
    expect(r.body).toContain('Créer et lancer')
    expect(r.body).not.toContain(SECRET_OIDC)
  })

  it('sert la feuille de style et une page 404 sans fuite', async () => {
    const b = await creerBanc()
    const css = await b.app.inject({ method: 'GET', url: '/hub.css' })
    expect(css.headers['content-type']).toContain('text/css')
    // Script du hub (bouton bloqué + petit rond pendant l'envoi) : même origine, accessible sans session.
    const js = await b.app.inject({ method: 'GET', url: '/hub.js' })
    expect(js.statusCode).toBe(200)
    expect(js.headers['content-type']).toContain('text/javascript')
    expect(js.body).toContain('en-cours')
    expect((await b.get('/clients/inconnu')).statusCode).toBe(404)
    expect((await b.get('/clients/..%2F..%2Fetc')).statusCode).toBe(404)
  })
})

describe('accès et CSRF', () => {
  it('sans session : redirection vers la connexion (GET) ou 401 (POST) ; l\'API de l\'annuaire a sa propre authentification', async () => {
    const b = await creerBanc()
    const get = await b.app.inject({ method: 'GET', url: '/' })
    expect(get.statusCode).toBe(302)
    expect(get.headers.location).toBe('/connexion')
    expect((await b.app.inject({ method: 'POST', url: '/clients/acme/arreter', payload: 'x=1', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).statusCode).toBe(401)
    expect((await b.app.inject({ method: 'GET', url: '/clients/acme/journal' })).statusCode).toBe(302)
    expect((await b.app.inject({ method: 'GET', url: '/api/clients/acme/personnes' })).statusCode).toBe(401)
  })

  it('un cookie falsifié, d\'une autre clé ou expiré ne donne aucun accès', async () => {
    const b = await creerBanc()
    for (const cookie of ['__Host-cadre-hub=v1.AAAA', '__Host-cadre-hub=n-importe-quoi', `${b.cookie.slice(0, 60)}${b.cookie[60] === 'A' ? 'B' : 'A'}${b.cookie.slice(61)}`]) {
      const r = await b.app.inject({ method: 'GET', url: '/', headers: { cookie } })
      expect(r.statusCode).toBe(302)
    }
    const autre = await creerBanc({ CADRE_HUB_SESSION_CLE: 'une-autre-cle-de-session-0123456789-0123456789' })
    expect((await b.app.inject({ method: 'GET', url: '/', headers: { cookie: autre.cookie } })).statusCode).toBe(302)
  })

  it('POST sans jeton CSRF ou avec un mauvais jeton : refusé, rien n\'est déposé', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    expect((await b.post('/clients/acme/arreter', {}, false)).statusCode).toBe(403)
    const mauvais = await b.app.inject({ method: 'POST', url: '/clients/acme/arreter', headers: { cookie: b.cookie, 'content-type': 'application/x-www-form-urlencoded' }, payload: '_csrf=faux' })
    expect(mauvais.statusCode).toBe(403)
    expect((await b.post('/clients', formulaireValide(), false)).statusCode).toBe(403)
    expect((await b.post('/clients/acme/supprimer', { confirmation: 'acme' }, false)).statusCode).toBe(403)
    expect((await b.post('/deconnexion', {}, false)).statusCode).toBe(403)
    expect(demandes(b)).toEqual([])
    expect((await b.post('/clients/acme/arreter', {})).statusCode).toBe(302)
  })

  it('connexion OIDC : un compte hors du groupe opérateurs est refusé (403, aucune session) ; un opérateur reçoit un cookie chiffré HttpOnly Secure SameSite=Lax', async () => {
    const { oidcFactice } = await import('./essais/outils.ts')
    const sans = await creerBanc({}, oidcFactice({ sub: 'u-1', name: 'Pas Opérateur', groups: ['autre-groupe'] }))
    const depart = await sans.app.inject({ method: 'GET', url: '/connexion' })
    expect(depart.statusCode).toBe(302)
    expect(depart.headers.location).toContain('https://idp.exemple/operateurs/authorize')
    const cookieOidc = depart.cookies.find((c) => c.name === '__Host-cadre-hub-oidc')
    expect(cookieOidc?.httpOnly).toBe(true)
    expect(cookieOidc?.secure).toBe(true)
    const refuse = await sans.app.inject({ method: 'GET', url: '/connexion/retour?code=abc&state=s', headers: { cookie: `__Host-cadre-hub-oidc=${cookieOidc?.value ?? ''}` } })
    expect(refuse.statusCode).toBe(403)
    expect(refuse.cookies.some((c) => c.name === '__Host-cadre-hub' && c.value !== '')).toBe(false)

    const avec = await creerBanc({}, oidcFactice({ sub: 'u-2', name: 'Camille Durand', groups: ['cadre-operateurs'] }))
    const d2 = await avec.app.inject({ method: 'GET', url: '/connexion' })
    const pre = d2.cookies.find((c) => c.name === '__Host-cadre-hub-oidc')?.value ?? ''
    const ok = await avec.app.inject({ method: 'GET', url: '/connexion/retour?code=abc&state=s', headers: { cookie: `__Host-cadre-hub-oidc=${pre}` } })
    expect(ok.statusCode).toBe(302)
    const session = ok.cookies.find((c) => c.name === '__Host-cadre-hub')
    expect(session?.httpOnly).toBe(true)
    expect(session?.secure).toBe(true)
    expect(session?.sameSite).toBe('Lax')
    expect(session?.value).not.toContain('Camille')
    expect(Buffer.from((session?.value ?? '').slice(3), 'base64url').toString('utf8')).not.toContain('Camille')
    // le cookie ouvre bien une session
    const page = await avec.app.inject({ method: 'GET', url: '/', headers: { cookie: `__Host-cadre-hub=${session?.value ?? ''}` } })
    expect(page.statusCode).toBe(200)
    expect(page.body).toContain('Opérateur : Camille Durand · groupe cadre-operateurs')
  })

  it('connexion sans cookie de départ ou échec d\'échange : refus propre', async () => {
    const { oidcFactice } = await import('./essais/outils.ts')
    const b = await creerBanc({}, oidcFactice(new Error('état invalide')))
    expect((await b.app.inject({ method: 'GET', url: '/connexion/retour?code=x&state=y' })).statusCode).toBe(400)
    const d = await b.app.inject({ method: 'GET', url: '/connexion' })
    const pre = d.cookies.find((c) => c.name === '__Host-cadre-hub-oidc')?.value ?? ''
    const r = await b.app.inject({ method: 'GET', url: '/connexion/retour?code=x&state=y', headers: { cookie: `__Host-cadre-hub-oidc=${pre}` } })
    expect(r.statusCode).toBe(400)
    expect(r.body).not.toContain('état invalide')
  })
})

describe('création d\'un client', () => {
  it('écrit la fiche, chiffre les secrets (clair par fichier temporaire), dépose la demande ; aucun secret en clair nulle part', async () => {
    const b = await creerBanc()
    const r = await b.post('/clients', formulaireValide())
    expect(r.statusCode).toBe(302)
    expect(r.headers.location).toBe('/clients/brico-demo?demande=creer')
    const fiche = readFileSync(join(b.racine, 'clients', 'brico-demo', 'client.yaml'), 'utf8')
    expect(fiche).toContain('code: brico-demo')
    expect(fiche).toContain('- bricodemo.exemple')
    expect(fiche).toContain('pilote: kubernetes')
    expect(fiche).toContain('claim_groupes: roles')
    expect(readFileSync(join(b.racine, 'clients', 'brico-demo', 'secrets.enc.yaml'), 'utf8')).toContain('ENC[')
    // demande déposée
    const noms = demandes(b)
    expect(noms).toHaveLength(1)
    expect(noms[0]).toMatch(/^20261211T143200000Z-brico-demo-creer\.json$/)
    const d = JSON.parse(readFileSync(join(b.racine, 'demandes', noms[0] ?? ''), 'utf8')) as Record<string, unknown>
    expect(d).toMatchObject({ version: 1, code: 'brico-demo', action: 'creer', par: 'op-1' })
    // le clair n'a voyagé que par un fichier temporaire de sops, jamais en argument
    const sops = b.appels.filter((a) => a.commande === 'sops')
    expect(sops).toHaveLength(1)
    expect(sops[0]?.options?.entree).toContain(SECRET_OIDC)
    expect(sops[0]?.options?.entree).toContain(SECRET_IA)
    expect(sops[0]?.args.join(' ')).not.toContain(SECRET_OIDC)
    // et nulle part sur disque, ni dans le journal, ni dans la réponse
    const tout = toutLeContenu(b.racine)
    expect(tout).not.toContain(SECRET_OIDC)
    expect(tout).not.toContain(SECRET_IA)
    expect(r.body).not.toContain(SECRET_OIDC)
    const journal = readFileSync(join(b.racine, 'journal', 'hub.jsonl'), 'utf8')
    expect(journal).toContain('"action":"creation"')
    expect(journal).toContain('"client":"brico-demo"')
    expect(journal).not.toMatch(new RegExp(`${SECRET_OIDC}|${SECRET_IA}`))
  })

  it('refuse gmail.com : erreur sous le champ, rien d\'écrit, aucune demande', async () => {
    const b = await creerBanc()
    const r = await b.post('/clients', formulaireValide({ domaine: ['bricodemo.exemple', 'gmail.com'] }))
    expect(r.statusCode).toBe(422)
    expect(r.body).toContain('gmail.com : messagerie grand public refusée')
    expect(r.body).toContain('1 erreur à corriger : domaines autorisés.')
    expect(existsSync(join(b.racine, 'clients', 'brico-demo'))).toBe(false)
    expect(demandes(b)).toEqual([])
    expect(b.appels).toEqual([])
    // les secrets saisis ne reviennent pas dans la page
    expect(r.body).not.toContain(SECRET_OIDC)
  })

  it('refuse un domaine déjà pris par un autre client, un code déjà utilisé, un secret manquant', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['bricodemo.exemple'])
    const pris = await b.post('/clients', formulaireValide({ domaine: ['it.bricodemo.exemple'] }))
    expect(pris.statusCode).toBe(422)
    expect(pris.body).toContain('domaine déjà pris par le client acme')
    const code = await b.post('/clients', formulaireValide({ code: 'acme', domaine: ['autre.exemple'] }))
    expect(code.body).toContain('Ce code est déjà utilisé')
    const secret = await b.post('/clients', formulaireValide({ secretOidc: '', domaine: ['autre.exemple'] }))
    expect(secret.body).toContain('Secret de l&#39;application requis')
    const ia = await b.post('/clients', formulaireValide({ secretAssistant: '', domaine: ['autre.exemple'] }))
    expect(ia.body).toContain('Clé du fournisseur requise')
    expect(demandes(b)).toEqual([])
  })

  it('refuse une URL ou une application CIAM déjà prises par un autre client (deux routeurs sur le même hôte, deux clients sur la même appli)', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'])
    const url = await b.post('/clients', formulaireValide({ url: 'ACME.cadre.exemple.fr' }))
    expect(url.statusCode).toBe(422)
    expect(url.body).toContain('URL déjà utilisée par le client acme')
    const appli = await b.post('/clients', formulaireValide({ idpClientId: 'cadre-acme' }))
    expect(appli.statusCode).toBe(422)
    expect(appli.body).toContain('Application déjà utilisée par le client acme')
    expect(demandes(b)).toEqual([])
  })

  it('un échec de chiffrement n\'écrit rien (et ne révèle pas le secret)', async () => {
    const b = await creerBanc()
    const { construireApp } = await import('./app.ts')
    const { executeurFactice } = await import('./essais/outils.ts')
    const app = await construireApp({ config: b.config, executeur: executeurFactice([], true), annuaire: b.annuaire, applications: b.applications, journal: b.journal, maintenant: () => MAINTENANT })
    const p = new URLSearchParams([['_csrf', b.session.csrf], ...Object.entries(formulaireValide()).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : v.map((x) => [k, x])) as [string, string][])])
    const r = await app.inject({ method: 'POST', url: '/clients', headers: { cookie: b.cookie, 'content-type': 'application/x-www-form-urlencoded' }, payload: p.toString() })
    expect(r.statusCode).toBe(500)
    expect(r.body).toContain('rien n&#39;a été écrit')
    expect(r.body).not.toContain(SECRET_OIDC)
    expect(existsSync(join(b.racine, 'clients', 'brico-demo'))).toBe(false)
  })

  it('retirer une puce ou ajouter un domaine ré-affiche le formulaire sans rien enregistrer', async () => {
    const b = await creerBanc()
    const r = await b.post('/clients', formulaireValide({ act: 'retirer:it.bricodemo.exemple' }))
    expect(r.statusCode).toBe(200)
    expect(r.body).toContain('bricodemo.exemple ×')
    expect(r.body).not.toContain('it.bricodemo.exemple ×')
    const a = await b.post('/clients', formulaireValide({ act: 'ajouter', domaine_nouveau: 'rh.bricodemo.exemple, gmail.com' }))
    expect(a.body).toContain('rh.bricodemo.exemple ×')
    expect(existsSync(join(b.racine, 'clients'))).toBe(false)
  })
})

describe('actions et suppression', () => {
  it('arrêter, démarrer, sauvegarder, mettre à jour : une demande par action, journalisée sans secret', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    for (const [chemin, action] of [['arreter', 'arreter'], ['demarrer', 'demarrer'], ['sauvegarder', 'sauvegarder']] as const) {
      const r = await b.post(`/clients/acme/${chemin}`, {})
      expect(r.statusCode).toBe(302)
      expect(r.headers.location).toBe(`/clients/acme?demande=${action}`)
    }
    expect((await b.post('/clients/acme/mettre-a-jour', { version: '2026.12.18' })).statusCode).toBe(302)
    expect((await b.post('/clients/acme/mettre-a-jour', { version: 'v1; reboot' })).statusCode).toBe(400)
    const actions = demandes(b).map((n) => (JSON.parse(readFileSync(join(b.racine, 'demandes', n), 'utf8')) as { action: string; parametres: { version?: string } }))
    expect(actions.map((a) => a.action).sort()).toEqual(['arreter', 'demarrer', 'mettre-a-jour', 'sauvegarder'])
    expect(actions.find((a) => a.action === 'mettre-a-jour')?.parametres.version).toBe('2026.12.18')
    const journal = readFileSync(join(b.racine, 'journal', 'hub.jsonl'), 'utf8')
    expect(journal).toContain('2026.12.11 → 2026.12.18')
  })

  it('hub en Lambda : chaque demande réveille le spawner ; un réveil en échec ne bloque pas l\'action', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    const { construireApp } = await import('./app.ts')
    const { executeurFactice } = await import('./essais/outils.ts')
    let reveils = 0
    const app = await construireApp({
      config: b.config, executeur: executeurFactice([]), annuaire: b.annuaire, applications: b.applications, journal: b.journal, maintenant: () => MAINTENANT,
      reveillerSpawner: () => {
        reveils += 1
        return Promise.reject(new Error('injoignable'))
      },
    })
    const r = await app.inject({ method: 'POST', url: '/clients/acme/arreter', headers: { cookie: b.cookie, 'content-type': 'application/x-www-form-urlencoded' }, payload: new URLSearchParams([['_csrf', b.session.csrf]]).toString() })
    expect(r.statusCode).toBe(302)
    expect(reveils).toBe(1)
    expect(demandes(b)).toHaveLength(1)
  })

  it('suppression sans le code retapé : refusée, rien n\'est déposé ; avec le code : demande « supprimer »', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    expect((await b.post('/clients/acme/supprimer', {})).statusCode).toBe(400)
    const faux = await b.post('/clients/acme/supprimer', { confirmation: 'ac' })
    expect(faux.statusCode).toBe(400)
    expect(faux.body).toContain('Le code saisi ne correspond pas')
    expect(demandes(b)).toEqual([])
    const ok = await b.post('/clients/acme/supprimer', { confirmation: 'acme' })
    expect(ok.statusCode).toBe(302)
    const [nom] = demandes(b)
    expect(JSON.parse(readFileSync(join(b.racine, 'demandes', nom ?? ''), 'utf8'))).toMatchObject({ action: 'supprimer', parametres: { confirmation: 'acme' } })
  })

  it('la page de suppression est une page dédiée, sans JavaScript, avec un champ qui n\'accepte que le code', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    const r = await b.get('/clients/acme/supprimer')
    expect(r.body).toContain('Supprimer Client acme ?')
    expect(r.body).toContain('pattern="acme"')
    expect(r.body).toContain('Sauvegarder et supprimer')
    expect(sansScriptHub(r.body)).not.toContain('<script')
  })
})

describe('domaines autorisés (réglés ici seulement)', () => {
  it('ajoute un domaine : fiche mise à jour, demande « appliquer », journal ; refuse grand public, doublon, domaine d\'un autre client, dernier domaine', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    poserClient(b.racine, 'autre', ['autre.exemple'])
    const ok = await b.post('/clients/acme/domaines', { action: 'ajouter', domaine: 'IT.Acme.exemple' })
    expect(ok.statusCode).toBe(302)
    expect(readFileSync(join(b.racine, 'clients', 'acme', 'client.yaml'), 'utf8')).toMatch(/- it\.acme\.exemple/)
    expect(demandes(b).some((n) => n.endsWith('-acme-appliquer.json'))).toBe(true)
    expect(readFileSync(join(b.racine, 'journal', 'hub.jsonl'), 'utf8')).toContain('Ajout de it.acme.exemple')
    expect((await b.post('/clients/acme/domaines', { action: 'ajouter', domaine: 'gmail.com' })).body).toContain('messagerie grand public refusée')
    expect((await b.post('/clients/acme/domaines', { action: 'ajouter', domaine: 'x.autre.exemple' })).body).toContain('domaine déjà pris par le client autre')
    expect((await b.post('/clients/acme/domaines', { action: 'ajouter', domaine: 'acme.exemple' })).statusCode).toBe(422)
    expect((await b.post('/clients/autre/domaines', { action: 'retirer', domaine: 'autre.exemple' })).body).toContain('Au moins un domaine')
    const retire = await b.post('/clients/acme/domaines', { action: 'retirer', domaine: 'it.acme.exemple' })
    expect(retire.statusCode).toBe(302)
    expect(readFileSync(join(b.racine, 'clients', 'acme', 'client.yaml'), 'utf8')).not.toContain('it.acme.exemple')
  })
})

describe('journal du hub', () => {
  it('ajout seul : les lignes s\'accumulent, aucune route ne les modifie ou les efface', async () => {
    const b = await creerBanc()
    poserClient(b.racine, 'acme', ['acme.exemple'], { etat: etatActif('acme') })
    await b.post('/clients/acme/sauvegarder', {})
    const premier = readFileSync(join(b.racine, 'journal', 'hub.jsonl'), 'utf8')
    await b.post('/clients/acme/arreter', {})
    const second = readFileSync(join(b.racine, 'journal', 'hub.jsonl'), 'utf8')
    expect(second.startsWith(premier)).toBe(true)
    expect(second.trim().split('\n')).toHaveLength(2)
    for (const methode of ['PUT', 'PATCH', 'DELETE'] as const) {
      const r = await b.app.inject({ method: methode, url: '/journal', headers: { cookie: b.cookie } })
      expect(r.statusCode).toBe(404)
    }
    expect(readFileSync(join(b.racine, 'journal', 'hub.jsonl'), 'utf8')).toBe(second)
    const page = await b.get('/clients/acme/journal')
    expect(page.body).toContain('Camille Durand (opérateur)')
    expect(page.body).toContain('2 entrées sur 2')
  })
})

describe('configuration', () => {
  it('refuse CADRE_HUB_AUTH=dev en production, et l\'annuaire en mémoire', async () => {
    const { lireConfig, ErreurConfig } = await import('./config.ts')
    expect(() => lireConfig({ NODE_ENV: 'production', CADRE_HUB_AUTH: 'dev' })).toThrow(ErreurConfig)
    expect(() => lireConfig({ NODE_ENV: 'production', CADRE_HUB_AUTH: 'oidc', CADRE_HUB_OIDC_ISSUER: 'https://i', CADRE_HUB_OIDC_CLIENT_ID: 'a', CADRE_HUB_OIDC_CLIENT_SECRET: 'b', CADRE_HUB_SESSION_CLE: 'x'.repeat(40), CADRE_HUB_ANNUAIRE: 'memoire' })).toThrow(/memoire/)
    expect(lireConfig({ NODE_ENV: 'development', CADRE_HUB_AUTH: 'dev' }).auth).toBe('dev')
    // Mode dev écoutant sur le réseau : refusé, sauf ouverture explicite.
    expect(() => lireConfig({ NODE_ENV: 'development', CADRE_HUB_AUTH: 'dev', CADRE_HUB_HOTE: '0.0.0.0' })).toThrow(/CADRE_HUB_DEV_RESEAU/)
    expect(lireConfig({ NODE_ENV: 'development', CADRE_HUB_AUTH: 'dev', CADRE_HUB_HOTE: '0.0.0.0', CADRE_HUB_DEV_RESEAU: 'oui' }).auth).toBe('dev')
    expect(lireConfig({ NODE_ENV: 'development', CADRE_HUB_AUTH: 'dev', CADRE_HUB_HOTE: '::1' }).auth).toBe('dev')
    expect(() => lireConfig({ CADRE_HUB_AUTH: 'oidc' })).toThrow(/requis|requise/)
    expect(() => lireConfig({ CADRE_HUB_AUTH: 'oidc', CADRE_HUB_OIDC_ISSUER: 'https://i', CADRE_HUB_OIDC_CLIENT_ID: 'a', CADRE_HUB_OIDC_CLIENT_SECRET: 'b', CADRE_HUB_SESSION_CLE: 'court' })).toThrow(/32/)
  })

  it('en mode dev (hors production), un opérateur fictif est créé et le cookie n\'est pas Secure', async () => {
    const b = await creerBanc({ CADRE_HUB_AUTH: 'dev', NODE_ENV: 'test' })
    const r = await b.app.inject({ method: 'GET', url: '/' })
    expect(r.statusCode).toBe(200)
    expect(r.body).toContain('Mode développement')
    expect(r.cookies[0]?.name).toBe('cadre_hub')
    expect(r.cookies[0]?.secure).toBeFalsy()
  })
})
