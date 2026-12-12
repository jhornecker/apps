import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { parse } from 'yaml'
import { describe, expect, it } from 'vitest'
import { descripteurAvec, descripteurExemple, descripteurMaximal, SECRETS_ESSAI, SECRETS_MAXIMAUX } from './essais/fixtures.ts'
import { ErreurRendu, rendreCompose } from './rendu-compose.ts'
import { rendreProxy } from './proxy.ts'

type Service = {
  image?: string
  read_only?: boolean
  cap_drop?: string[]
  security_opt?: string[]
  tmpfs?: string[]
  restart?: string
  ports?: unknown
  build?: unknown
  networks?: string[]
  labels?: string[]
  environment?: Record<string, string>
  volumes?: string[]
  network_mode?: string
  deploy?: { resources?: { limits?: { memory?: string; cpus?: string } } }
}
type Compose = { services: Record<string, Service>; volumes: Record<string, Record<string, unknown>>; networks: Record<string, Record<string, unknown>> }

const racine = '/srv/cadre'
const rendre = (d = descripteurExemple(), s = SECRETS_ESSAI) => rendreCompose(d, s, { racine })
const composeDe = (d = descripteurExemple(), s = SECRETS_ESSAI): Compose => parse(rendre(d, s)['compose.yml']) as Compose

describe('rendu compose', () => {
  it('est pur et déterministe', () => {
    expect(rendre()).toEqual(rendre())
  })

  it('n\'utilise que des images versionnées, sans build', () => {
    const c = composeDe()
    expect(c.services['api']?.image).toBe('ghcr.io/jhornecker/cadre-api:2026.12.11')
    expect(c.services['front']?.image).toBe('ghcr.io/jhornecker/cadre-front:2026.12.11')
    expect(c.services['rendu-python']?.image).toBe('ghcr.io/jhornecker/cadre-rendu:2026.12.11')
    expect(c.services['seeds']?.image).toBe('ghcr.io/jhornecker/cadre-api:2026.12.11')
    for (const s of Object.values(c.services)) expect(s.build).toBeUndefined()
  })

  it('ne fixe aucun nom de volume ni de réseau (le projet les préfixe)', () => {
    const c = composeDe()
    expect(Object.keys(c.volumes).sort()).toEqual(['conversations', 'preparation', 'referentiel', 'traces'])
    for (const v of Object.values(c.volumes)) expect(v['name']).toBeUndefined()
    for (const [nom, r] of Object.entries(c.networks)) if (nom !== 'cadre-proxy') expect(r['name']).toBeUndefined()
    expect(c.networks['cadre-proxy']).toEqual({ external: true })
    expect(rendre()['compose.yml']).not.toMatch(/^\s*name:/m)
  })

  it('ne publie aucun port', () => {
    const c = composeDe(descripteurMaximal(), SECRETS_MAXIMAUX)
    for (const s of Object.values(c.services)) expect(s.ports).toBeUndefined()
  })

  it('reprend le durcissement sur chaque service', () => {
    const c = composeDe(descripteurMaximal(), SECRETS_MAXIMAUX)
    expect(Object.keys(c.services).sort()).toEqual(['api', 'front', 'mcp', 'rendu-python', 'seeds'])
    for (const [nom, s] of Object.entries(c.services)) {
      expect(s.read_only, nom).toBe(true)
      expect(s.cap_drop, nom).toEqual(['ALL'])
      expect(s.security_opt, nom).toEqual(['no-new-privileges:true'])
      expect(s.tmpfs, nom).toEqual(['/tmp'])
      expect(s.restart, nom).toBeDefined()
    }
  })

  it('isole le réseau : interne sans sortie, rendu sur interne seul, seul le front rejoint le proxy', () => {
    const c = composeDe()
    expect(c.networks['interne']).toEqual({ internal: true })
    expect(c.services['rendu-python']?.networks).toEqual(['interne'])
    expect(c.services['api']?.networks).toEqual(['interne', 'public'])
    expect(c.services['front']?.networks).toContain('cadre-proxy')
    expect(c.services['api']?.networks).not.toContain('cadre-proxy')
    expect(c.services['seeds']?.network_mode).toBe('none')
  })

  it('étiquette le front pour Traefik (hôte, TLS, résolveur, port)', () => {
    const l = composeDe().services['front']?.labels ?? []
    expect(l).toContain('traefik.enable=true')
    expect(l).toContain('traefik.docker.network=cadre-proxy')
    expect(l).toContain('traefik.http.routers.cadre-acme.rule=Host(`cadre.acme.exemple`)')
    expect(l).toContain('traefik.http.routers.cadre-acme.tls=true')
    expect(l).toContain('traefik.http.routers.cadre-acme.tls.certresolver=letsencrypt')
    expect(l).toContain('traefik.http.services.cadre-acme.loadbalancer.server.port=3000')
  })

  it('n\'inclut le MCP que s\'il est actif', () => {
    expect(composeDe().services['mcp']).toBeUndefined()
    const c = composeDe(descripteurMaximal(), SECRETS_MAXIMAUX)
    expect(c.services['mcp']?.image).toBe('ghcr.io/jhornecker/cadre-mcp:2026.12.11')
    expect(c.services['mcp']?.volumes).toEqual(['referentiel:/data/referentiel:ro'])
    expect(c.services['mcp']?.environment?.['CADRE_MCP_AUDIENCE']).toBe('cadre-acme-mcp')
  })

  it('désactive les seeds pour `aucun` et monte le jeu en lecture seule sinon', () => {
    const aucun = composeDe().services['seeds']
    expect(aucun?.environment?.['CADRE_SEEDS']).toBe('0')
    expect(aucun?.volumes).toBeUndefined()
    const demo = composeDe(descripteurAvec({ donnees_depart: 'demo-hopital' })).services['seeds']
    expect(demo?.environment?.['CADRE_SEEDS']).toBe('1')
    expect(demo?.volumes).toEqual(['/srv/cadre/jeux/demo-hopital:/seeds:ro', 'referentiel:/data/referentiel'])
  })

  it('applique les limites de ressources du descripteur', () => {
    const c = composeDe(descripteurAvec({ ressources: { memoire_api: '2g', cpu_api: 2 } }))
    expect(c.services['api']?.deploy?.resources?.limits).toEqual({ cpus: '2', memory: '2g' })
    expect(c.services['front']?.deploy?.resources?.limits).toEqual({ cpus: '0.5', memory: '512m' })
  })

  it('rend les variables de l\'API issues du descripteur', () => {
    const env = composeDe().services['api']?.environment ?? {}
    expect(env['CADRE_OIDC_CLAIM_GROUPES']).toBe('roles')
    expect(env['CADRE_GROUPES_ARCHITECTE']).toBe('architecte')
    expect(env['CADRE_GROUPES_RESPONSABLE_PRODUCTION']).toBe('responsable_production')
    expect(env['CADRE_DOMAINES_AUTORISES']).toBe('acme.exemple')
    expect(env['CADRE_EXTENSIONS']).toBe('architecture')
    expect(env['CADRE_LICENCE_PALIERS']).toBe('25,50,100')
    expect(env['CADRE_FUSEAU_HORAIRE']).toBe('Europe/Paris')
    expect(env['CADRE_URL_PUBLIQUE']).toBe('https://cadre.acme.exemple')
    expect(env['CADRE_RENDU_CLIENT']).toBe('acme')
    expect(env['CADRE_ASSISTANT_FOURNISSEUR']).toBe('aucun')
    expect(env['CADRE_NOTIFICATION_MODE']).toBe('aucun')
    const multi = composeDe(descripteurAvec({ domaines_autorises: ['acme.exemple', 'acme.example'] })).services['api']?.environment
    expect(multi?.['CADRE_DOMAINES_AUTORISES']).toBe('acme.exemple,acme.example')
  })

  it('ne met aucun secret dans compose.yml, seulement des références', () => {
    const { 'compose.yml': compose } = rendreCompose(descripteurMaximal(), SECRETS_MAXIMAUX, { racine })
    for (const valeur of Object.values(SECRETS_MAXIMAUX)) expect(compose).not.toContain(valeur)
    expect(compose).toContain('${CADRE_SESSION_CLE:?')
    expect(compose).toContain('${CADRE_OIDC_CLIENT_SECRET:?')
    expect(compose).toContain('${CADRE_ASSISTANT_CLE:-}')
  })

  it('met les secrets dans .env, échappés pour Compose', () => {
    const env = rendre(descripteurExemple(), { ...SECRETS_ESSAI, CADRE_OIDC_CLIENT_SECRET: 'a$b"c\\d\'e' })['.env']
    expect(env).toContain('CADRE_SESSION_CLE="cle-de-session-essai-')
    expect(env).toContain('CADRE_OIDC_CLIENT_SECRET="a\\$b\\"c\\\\d\'e"')
    expect(env).toContain('COMPOSE_PROJECT_NAME=cadre-acme')
    const tous = rendre(descripteurMaximal(), SECRETS_MAXIMAUX)['.env']
    for (const [nom, valeur] of Object.entries(SECRETS_MAXIMAUX)) expect(tous).toContain(`${nom}="${valeur}"`)
  })

  it('refuse de rendre si un secret requis manque, sans citer de valeur', () => {
    expect(() => rendre(descripteurExemple(), { CADRE_SESSION_CLE: 'x' })).toThrow(/CADRE_OIDC_CLIENT_SECRET/)
    expect(() => rendreCompose(descripteurMaximal(), SECRETS_ESSAI, { racine })).toThrow(ErreurRendu)
  })

  it('échappe `$` des valeurs du descripteur (interpolation Compose)', () => {
    const c = composeDe(descripteurAvec({ nom: 'x', idp: { issuer: 'https://l.exemple/a', client_id: 'id$1', audience: 'aud' } }))
    expect(c.services['front']?.environment?.['CADRE_OIDC_CLIENT_ID']).toBe('id$$1')
  })

  it('refuse une racine de registre douteuse', () => {
    expect(() => rendreCompose(descripteurExemple(), SECRETS_ESSAI, { racine: '/srv/../etc' })).toThrow(ErreurRendu)
    expect(() => rendreCompose(descripteurExemple(), SECRETS_ESSAI, { racine: 'relatif' })).toThrow(ErreurRendu)
  })

  it('est accepté par `docker compose config` (si Compose est installé)', (ctx) => {
    const essai = spawnSync('docker', ['compose', 'version'])
    if (essai.status !== 0) ctx.skip()
    const dossier = mkdtempSync(join(tmpdir(), 'cadre-spawn-essai-'))
    for (const [nom, d, s] of [['min', descripteurExemple(), SECRETS_ESSAI], ['max', descripteurMaximal(), SECRETS_MAXIMAUX]] as const) {
      const f = rendre(d, s)
      writeFileSync(join(dossier, `${nom}.yml`), f['compose.yml'])
      writeFileSync(join(dossier, `${nom}.env`), f['.env'])
      const r = spawnSync('docker', ['compose', '-p', 'cadre-acme', '-f', join(dossier, `${nom}.yml`), '--env-file', join(dossier, `${nom}.env`), 'config', '-q'])
      expect(r.status, r.stderr.toString()).toBe(0)
    }
    writeFileSync(join(dossier, 'proxy.yml'), rendreProxy({ emailAcme: 'exploitation@exemple.test' }))
    const p = spawnSync('docker', ['compose', '-p', 'cadre-proxy', '-f', join(dossier, 'proxy.yml'), 'config', '-q'])
    expect(p.status, p.stderr.toString()).toBe(0)
  })
})

describe('derrière un CDN (en-tête d\'origine)', () => {
  const secret = 'a'.repeat(20) + '-B_9' + 'c'.repeat(16)
  const f = rendreCompose(descripteurMaximal(), SECRETS_MAXIMAUX, { racine, enteteOrigine: secret })
  const c = parse(f['compose.yml']) as Compose
  const regles = Object.values(c.services).flatMap((s) => (s.labels ?? []).filter((l) => /\.rule=/.test(l)))

  it('chaque routeur exige l\'en-tête, valeur lue dans .env et jamais écrite dans compose.yml', () => {
    expect(regles.length).toBeGreaterThanOrEqual(2)
    for (const r of regles) expect(r).toContain('&& Header(`X-Cadre-Origine`, `${CADRE_ENTETE_ORIGINE:?')
    expect(f['compose.yml']).not.toContain(secret)
    expect(f['.env']).toContain(`CADRE_ENTETE_ORIGINE="${secret}"`)
  })

  it('sans secret, les règles sont inchangées', () => {
    const sans = parse(rendreCompose(descripteurMaximal(), SECRETS_MAXIMAUX, { racine })['compose.yml']) as Compose
    const r = Object.values(sans.services).flatMap((s) => (s.labels ?? []).filter((l) => /\.rule=/.test(l)))
    for (const x of r) expect(x).not.toContain('Header(')
  })

  it('refuse un secret trop court ou avec un caractère dangereux', () => {
    expect(() => rendreCompose(descripteurMaximal(), SECRETS_MAXIMAUX, { racine, enteteOrigine: 'court' })).toThrow(ErreurRendu)
    expect(() => rendreCompose(descripteurMaximal(), SECRETS_MAXIMAUX, { racine, enteteOrigine: 'x'.repeat(40) + '`' })).toThrow(ErreurRendu)
  })
})

describe('données sur le disque du registre (CADRE_VOLUMES=registre)', () => {
  it('chaque volume est un montage de <racine>/clients/<code>/donnees/<volume>, mêmes noms côté services', () => {
    const d = descripteurExemple()
    const c = parse(rendreCompose(d, SECRETS_ESSAI, { racine, volumesSurRegistre: true })['compose.yml']) as Compose
    for (const v of ['referentiel', 'preparation', 'traces', 'conversations']) {
      expect(c.volumes[v]).toEqual({ driver: 'local', driver_opts: { type: 'none', o: 'bind', device: `/srv/cadre/clients/${d.code}/donnees/${v}` } })
    }
    expect(c.services['api']?.volumes).toContain('referentiel:/data/referentiel')
  })

  it('par défaut, volumes nommés de Docker', () => {
    expect(composeDe().volumes['referentiel']).toEqual({})
  })
})
