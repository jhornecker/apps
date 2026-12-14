import { ouverteAuxAuthentifies, type Utilisateur } from '@cadre/application'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { creerServeur, journalAccesJson, limiteStricte } from '../src/index.ts'
import { journaliserRefus } from '../src/routes-aide.ts'
import { COMMANDES_SANS_ROLE, routeSansRole } from '../src/serveur.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  'jeton-arch': { id: 'u-arch', roles: ['architecte'] },
  'jeton-lec': { id: 'u-lec', roles: ['lecteur'] },
  'jeton-sans-role': { id: 'u-0', roles: [] },
}
const authentifier = async (jeton: string) => UTILISATEURS[jeton]
const bearer = (j: string) => ({ authorization: `Bearer ${j}` })

describe('serveur api', () => {
  it('répond sur /sante sans jeton', async () => {
    const reponse = await (await creerServeur({ authentifier })).inject({ method: 'GET', url: '/sante' })
    expect(reponse.statusCode).toBe(200)
    expect(reponse.json()).toEqual({ statut: 'ok' })
  })

  it('répond 404 au format neutre sur une route inconnue avec jeton valide', async () => {
    const reponse = await (await creerServeur({ authentifier })).inject({ method: 'GET', url: '/inconnue', headers: bearer('jeton-arch') })
    expect(reponse.statusCode).toBe(404)
    expect(reponse.json()).toEqual({ erreur: 'introuvable' })
    expect(reponse.body).not.toMatch(/Fastify|Route GET|statusCode/)
  })
})

describe('authentification des appels', () => {
  let serveur: FastifyInstance
  beforeAll(async () => {
    serveur = await creerServeur({ authentifier })
  })

  it('refuse sans jeton, avec un jeton invalide ou un schéma autre que Bearer', async () => {
    for (const headers of [{}, bearer('inconnu'), { authorization: 'Basic abc' }, { authorization: 'Bearer ' }]) {
      const r = await serveur.inject({ method: 'GET', url: '/moi', headers })
      expect(r.statusCode).toBe(401)
      expect(r.json()).toEqual({ erreur: 'non_authentifie' })
      expect(r.headers['www-authenticate']).toBe('Bearer')
    }
  })

  it('refuse toute route (même inconnue) sans jeton : pas de découverte de routes', async () => {
    expect((await serveur.inject({ method: 'GET', url: '/admin' })).statusCode).toBe(401)
  })

  it('refuse un jeton valide sans aucun rôle Cadre hors de l\'idéation (le front affiche « accès refusé »)', async () => {
    const refusees: [string, string][] = [['GET', '/applications'], ['GET', '/admin'], ['GET', '/objets/INI-001'], ['GET', '/parametrage/idees'], ['GET', '/idees/../applications'],
      ['GET', '/idees%2Fenjeux'], ['GET', '/idees/IDE-001/autre'], ['GET', '/idees/'], ['POST', '/commandes/archiverIdees'], ['POST', '/commandes/incorporerIdee'], ['POST', '/commandes/ecarterIdee'],
      ['POST', '/commandes/modifierObjet'], ['POST', '/chat/messages']]
    for (const [method, url] of refusees) {
      const r = await serveur.inject({ method: method as 'GET' | 'POST', url, headers: bearer('jeton-sans-role') })
      expect(r.statusCode, url).toBe(403)
      expect(r.json()).toEqual({ erreur: 'aucun_role' })
    }
  })

  it('laisse une personne sans rôle sur l\'idéation seulement (UX-E17) : /moi la dit sans rôle', async () => {
    const r = await serveur.inject({ method: 'GET', url: '/moi', headers: bearer('jeton-sans-role') })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ id: 'u-0', roles: [] })
    for (const url of ['/moi', '/idees', '/idees/enjeux', '/idees/matcher', '/idees/mes-matchs', '/idees/IDE-001', '/idees/IDE-001/documents'])
      expect(routeSansRole('GET', url), url).toBe(true)
    for (const url of ['/commandes/deposerIdee', '/commandes/soutenirIdee', '/idees/IDE-001/soutenir', '/idees/IDE-001/passer', '/idees/IDE-001/commenter'])
      expect(routeSansRole('POST', url), url).toBe(true)
  })

  it('sans rôle : la méthode compte (pas de DELETE sur une idée, pas de geste réservé, pas de commande en GET)', async () => {
    for (const [m, url] of [['DELETE', '/idees/IDE-001'], ['PATCH', '/idees/IDE-001'], ['POST', '/idees/IDE-001'], ['GET', '/idees/IDE-001/soutenir'], ['GET', '/commandes/soutenirIdee'],
      ['POST', '/idees/IDE-001/ecarter'], ['POST', '/idees/IDE-001/incorporer'], ['POST', '/idees/IDE-001/restaurer'], ['POST', '/idees/archiver'], ['PATCH', '/idees/parametrage'],
      ['POST', '/idees/IDE-001%2Fsoutenir'], ['POST', '/idees/IDE-001/soutenir/']] as const)
      expect(routeSansRole(m, url), `${m} ${url}`).toBe(false)
    const r = await serveur.inject({ method: 'DELETE', url: '/idees/IDE-001', headers: bearer('jeton-sans-role') })
    expect(r.statusCode).toBe(403)
    expect(r.json()).toEqual({ erreur: 'aucun_role' })
  })

  it('les commandes ouvertes sans rôle sont exactement des actions AUTHENTIFIES (le use case reste le contrôle)', () => {
    for (const c of COMMANDES_SANS_ROLE) expect(ouverteAuxAuthentifies(c), c).toBe(true)
    for (const c of ['archiverIdees', 'restaurerIdee', 'supprimerIdee', 'incorporerIdee', 'ecarterIdee', 'remettreALEtude', 'modifierParametrageIdees']) expect(routeSansRole('POST', `/commandes/${c}`), c).toBe(false)
  })

  it('expose l\'identité et les rôles de l\'appelant', async () => {
    const r = await serveur.inject({ method: 'GET', url: '/moi', headers: bearer('jeton-arch') })
    expect(r.json()).toEqual({ id: 'u-arch', roles: ['architecte'] })
  })

  it('sans vérificateur configuré, tout est refusé (échec sûr)', async () => {
    const r = await (await creerServeur()).inject({ method: 'GET', url: '/moi', headers: bearer('jeton-arch') })
    expect(r.statusCode).toBe(401)
  })
})

describe('en-têtes et CORS', () => {
  it('pose les en-têtes de sécurité, y compris sur les refus', async () => {
    const serveur = await creerServeur({ authentifier, hsts: true })
    for (const url of ['/sante', '/moi']) {
      const r = await serveur.inject({ method: 'GET', url })
      expect(r.headers['content-security-policy']).toContain("frame-ancestors 'none'")
      expect(r.headers['x-content-type-options']).toBe('nosniff')
      expect(r.headers['referrer-policy']).toBe('no-referrer')
      expect(r.headers['strict-transport-security']).toContain('max-age')
      expect(r.headers['cache-control']).toBe('no-store')
    }
  })

  it('CORS fermé : aucun en-tête Access-Control, même sur une préconnexion', async () => {
    const serveur = await creerServeur({ authentifier })
    const r = await serveur.inject({
      method: 'OPTIONS',
      url: '/moi',
      headers: { origin: 'https://evil.test', 'access-control-request-method': 'GET' },
    })
    expect(Object.keys(r.headers).filter((h) => h.startsWith('access-control-'))).toEqual([])
    expect(r.statusCode).toBeGreaterThanOrEqual(400)
  })
})

describe('limitation de débit', () => {
  it('limite par utilisateur (pas par IP), laisse /sante hors limite', async () => {
    const serveur = await creerServeur({ authentifier, debit: { max: 2, fenetreMs: 60_000 } })
    const appel = (j: string) => serveur.inject({ method: 'GET', url: '/moi', headers: bearer(j) })
    expect((await appel('jeton-arch')).statusCode).toBe(200)
    expect((await appel('jeton-arch')).statusCode).toBe(200)
    expect((await appel('jeton-arch')).statusCode).toBe(429)
    expect((await appel('jeton-lec')).statusCode).toBe(200)
    for (let i = 0; i < 5; i += 1) expect((await serveur.inject({ method: 'GET', url: '/sante' })).statusCode).toBe(200)
  })

  it('une route coûteuse peut porter une limite plus stricte', async () => {
    const serveur = await creerServeur({ authentifier, debit: { max: 100, fenetreMs: 60_000 } })
    serveur.get('/couteux', { config: limiteStricte(1, 60_000) }, async () => ({ ok: true }))
    const appel = () => serveur.inject({ method: 'GET', url: '/couteux', headers: bearer('jeton-arch') })
    expect((await appel()).statusCode).toBe(200)
    expect((await appel()).statusCode).toBe(429)
  })
})

describe('jetons invalides', () => {
  it('sont limités par IP avant toute vérification', async () => {
    let verifications = 0
    const serveur = await creerServeur({ authentifier: async () => { verifications += 1; return undefined }, debit: { max: 3, fenetreMs: 60_000 } })
    const codes: number[] = []
    for (let i = 0; i < 8; i += 1) codes.push((await serveur.inject({ method: 'GET', url: '/moi', headers: bearer(`forge${String(i)}`) })).statusCode)
    expect(codes.slice(0, 3)).toEqual([401, 401, 401])
    expect(codes.slice(4)).toEqual([429, 429, 429, 429])
    expect(verifications).toBeLessThanOrEqual(4)
  })
})

describe('journal des refus', () => {
  it('écrit une ligne JSON sans donnée sensible', () => {
    const lignes: string[] = []
    journalAccesJson((l) => lignes.push(l)).refus({ utilisateur: 'u-1', usecase: 'reindexer', raison: 'role_insuffisant' })
    expect(JSON.parse(lignes[0] ?? '')).toEqual({ evenement: 'acces_refuse', utilisateur: 'u-1', usecase: 'reindexer', raison: 'role_insuffisant' })
  })

  it('assainit les champs : courriel et jeton ne sortent pas (observabilité)', () => {
    const lignes: string[] = []
    journalAccesJson((l) => lignes.push(l)).refus({ utilisateur: 'jean.dupont@exemple.fr Bearer abcdef123456', usecase: 'reindexer', raison: 'role_insuffisant' })
    expect(lignes[0]).not.toContain('jean.dupont@exemple.fr')
    expect(lignes[0]).not.toContain('abcdef123456')
  })

  it('journaliserRefus assainit le détail d\'erreur (courriel masqué) et ne garde que route, statut et code', () => {
    const lignes: string[] = []
    const avertir = vi.spyOn(console, 'warn').mockImplementation((l: string) => { lignes.push(l) })
    try {
      journaliserRefus({ request: { url: '/commandes/x?jeton=secret' }, statusCode: 400 } as unknown as FastifyReply, 'commande_refusee', { code: 'validation', detail: 'invalide pour jean.dupont@exemple.fr' })
    } finally {
      avertir.mockRestore()
    }
    expect(lignes[0]).not.toContain('jean.dupont@exemple.fr')
    expect(JSON.parse(lignes[0] ?? '')).toMatchObject({ evenement: 'commande_refusee', route: '/commandes/x', statut: 400, code: 'validation' })
  })
})
