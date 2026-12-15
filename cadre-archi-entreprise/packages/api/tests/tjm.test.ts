import { enRequete } from './requete-commande.ts'
import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'
import { serveurPourCatalogue } from '../src/catalogue-serveur.ts'
import { creerSecretsInternes, emettreJetonAssistant, ENTETE_INTERNE } from '../src/provenance.ts'

// UX-E34 (T3) : routes des TJM du Paramétrage. Données fictives.

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] }, decideur: { id: 'c.bernard', roles: ['decideur'] },
  porteur: { id: 'm.martin', roles: ['porteur'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const PARAM = {
  portefeuilles: [{ code: 'finance', libelle: 'Finance et achats' }, { code: 'digital', libelle: 'Digital' }], origines: ['metier'],
  equipes: [{ code: 'offshore', libelle: 'Équipe Offshore', portefeuille: 'finance', personnes: 3, active: true }],
}

const demarrer = async (extensions: readonly Extension[] = ['architecture', 'budget']) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const pf = new ParametragePortefeuillesMemoire(PARAM)
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: pf, ecrivainTjm: pf, extensions, cliches: new DepotDocumentsFigesMemoire(),
    },
  })
  const post = (usecase: string, corps: unknown, qui = 'arch') => serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { post, get, serveur }
}

describe('API TJM : lecture', () => {
  it('GET /daily-rates rend les trois niveaux avec l\'origine ; ouvert à tout rôle, 401 sans jeton', async () => {
    const h = await demarrer()
    expect((await h.post('definirTjmGlobal', { interne: 600, externe: 780 })).statusCode).toBe(200)
    expect((await h.post('definirTjmPortefeuille', { code: 'finance', interne: 650 })).json()).toEqual({ interne: 650, externe: null })
    for (const qui of ['arch', 'decideur', 'porteur', 'lecteur']) {
      const r = await h.get('/daily-rates', qui)
      expect(r.statusCode).toBe(200)
      expect(r.json().global).toEqual({ interne: 600, externe: 780 })
      expect(r.json().portefeuilles[0]).toMatchObject({ code: 'finance', propre: { interne: 650, externe: null }, resolu: { interne: { valeur: 650, origine: 'portefeuille' }, externe: { valeur: 780, origine: 'global' } } })
      expect(r.json().equipes[0].resolu.interne).toEqual({ valeur: 650, origine: 'portefeuille' })
      expect(r.json().modifiable).toBe(qui === 'arch')
    }
    expect((await h.serveur.inject({ method: 'GET', url: '/daily-rates' })).statusCode).toBe(401)
  })

  it('lisible sans l\'extension Budget (le TJM appartient au Paramétrage)', async () => {
    const h = await demarrer([])
    expect((await h.get('/daily-rates', 'lecteur')).statusCode).toBe(200)
    expect((await h.post('definirTjmGlobal', { interne: 610 })).statusCode).toBe(200)
  })
})

describe('API TJM : écritures', () => {
  it('PATCH /daily-rates, /portfolios/{code}/daily-rates, /teams/{code}/daily-rates : architecte seul, 403 sinon', async () => {
    const h = await demarrer()
    expect(enRequete('definirTjmGlobal', {})).toMatchObject({ method: 'PATCH', url: '/daily-rates' })
    expect(enRequete('definirTjmPortefeuille', { code: 'finance', interne: 1 })).toMatchObject({ method: 'PATCH', url: '/portfolios/finance/daily-rates' })
    expect(enRequete('definirTjmEquipe', { code: 'offshore', externe: 1 })).toMatchObject({ method: 'PATCH', url: '/teams/offshore/daily-rates' })
    expect((await h.post('definirTjmEquipe', { code: 'offshore', externe: 520 })).json()).toEqual({ interne: null, externe: 520 })
    expect((await h.post('definirTjmEquipe', { code: 'offshore', externe: null })).json()).toEqual({ interne: null, externe: null })
    for (const qui of ['decideur', 'porteur', 'lecteur']) {
      expect((await h.post('definirTjmGlobal', { interne: 650 }, qui)).statusCode).toBe(403)
      expect((await h.post('definirTjmPortefeuille', { code: 'finance', interne: 650 }, qui)).statusCode).toBe(403)
      expect((await h.post('definirTjmEquipe', { code: 'offshore', interne: 650 }, qui)).statusCode).toBe(403)
    }
  })

  it('refuse les entrées invalides (400), un code inconnu (404) et un champ inconnu', async () => {
    const h = await demarrer()
    expect((await h.post('definirTjmGlobal', {})).json().erreur).toMatchObject({ code: 'validation', detail: 'aucun_champ' })
    for (const interne of [0, 100_000, 650.5, '650']) expect((await h.post('definirTjmGlobal', { interne })).statusCode).toBe(400)
    expect((await h.post('definirTjmGlobal', { interne: 650, tjInterne: 1 })).statusCode).toBe(400)
    expect((await h.post('definirTjmPortefeuille', { code: 'inconnu', interne: 650 })).statusCode).toBe(404)
    expect((await h.post('definirTjmEquipe', { code: '../x', interne: 650 })).statusCode).toBe(400)
    expect((await h.post('definirTjmEquipe', { code: 'inconnue', interne: 650 })).statusCode).toBe(404)
  })

  it('geste inherit-daily-rates : architecte seul, exercice ouvert ; décideur et lecteur refusés', async () => {
    const h = await demarrer()
    await h.post('creerExercice', { annee: 2027, titre: 'Budget 2027' })
    expect(enRequete('heriterTjmExercice', { id: 'EXE-2027' })).toMatchObject({ method: 'POST', url: '/budget/fiscal-years/EXE-2027/inherit-daily-rates' })
    const r = await h.post('heriterTjmExercice', { id: 'EXE-2027' })
    expect(r.statusCode).toBe(200)
    expect(r.json().tjmFige).toBeNull()
    for (const qui of ['decideur', 'porteur', 'lecteur']) expect((await h.post('heriterTjmExercice', { id: 'EXE-2027' }, qui)).statusCode).toBe(403)
    // La lecture de l'exercice expose le TJM global qui s'applique (plus de `tjInterne`).
    await h.post('definirTjmGlobal', { interne: 640, externe: 700 })
    const lu = (await h.get('/budget/fiscal-years/EXE-2027')).json()
    expect(lu.tjm).toEqual({ fige: false, raison: null, le: null, global: { interne: 640, externe: 700 }, parametrage: { interne: 640, externe: 700 }, peutHeriter: true })
    expect(lu.exercice).not.toHaveProperty('tjInterne')
    expect((await h.post('heriterTjmExercice', { id: 'EXE-2099' })).statusCode).toBe(404)
  })
})

describe('API TJM : provenance (§ 10, § 11)', () => {
  const ECRITURES = [
    { method: 'PATCH' as const, url: '/daily-rates', payload: { interne: 650 } },
    { method: 'PATCH' as const, url: '/portfolios/finance/daily-rates', payload: { interne: 650 } },
    { method: 'PATCH' as const, url: '/teams/offshore/daily-rates', payload: { externe: 520 } },
    { method: 'POST' as const, url: '/budget/fiscal-years/EXE-2027/inherit-daily-rates', payload: {} },
  ]
  const architecte: Utilisateur = { id: 'a.durand', roles: ['architecte'] }
  const secrets = creerSecretsInternes()
  const maintenant = new Date('2026-12-13T10:00:00Z')

  it('l\'assistant et un client « autre » ne peuvent écrire aucun TJM (403 provenance_non_permise) ; la lecture et la valorisation leur restent ouvertes', async () => {
    const serveur = await serveurPourCatalogue({
      authentifier: async (j) => (j === 'jeton-interface' ? architecte : undefined), authentifierMcp: async (j) => (j === 'jeton-mcp' ? architecte : undefined), secretsInternes: secrets, maintenant: () => maintenant,
    })
    const jetonAssistant = emettreJetonAssistant(secrets, architecte, 'c1', Math.floor(maintenant.getTime() / 1000))
    for (const e of ECRITURES) {
      const assistant = await serveur.inject({ ...e, headers: { authorization: `Bearer ${jetonAssistant}`, [ENTETE_INTERNE]: secrets.entete } })
      expect([e.url, assistant.statusCode, assistant.json()]).toEqual([e.url, 403, { erreur: 'provenance_non_permise' }])
      const autre = await serveur.inject({ ...e, headers: { authorization: 'Bearer jeton-mcp' } })
      expect([e.url, autre.statusCode, autre.json()]).toEqual([e.url, 403, { erreur: 'provenance_non_permise' }])
    }
    for (const url of ['/daily-rates', '/daily-rates/valuation?jours=10&nature=interne']) {
      expect([url, (await serveur.inject({ method: 'GET', url, headers: { authorization: 'Bearer jeton-mcp' } })).statusCode]).toEqual([url, 200])
      expect([url, (await serveur.inject({ method: 'GET', url, headers: { authorization: `Bearer ${jetonAssistant}`, [ENTETE_INTERNE]: secrets.entete } })).statusCode]).toEqual([url, 200])
    }
  })
})

describe('API TJM : valorisation', () => {
  const regler = async (h: Awaited<ReturnType<typeof demarrer>>) => {
    await h.post('definirTjmGlobal', { interne: 680, externe: 780 })
    await h.post('definirTjmPortefeuille', { code: 'finance', externe: 800 })
    await h.post('definirTjmEquipe', { code: 'offshore', externe: 520 })
  }

  it('GET /daily-rates/valuation : montant, TJM, origine et libellé lisible', async () => {
    const h = await demarrer()
    await regler(h)
    const interne = await h.get('/daily-rates/valuation?jours=120&nature=interne', 'lecteur')
    expect(interne.statusCode).toBe(200)
    expect(interne.json()).toMatchObject({ montant: 81_600, unite: 'EUR', tjm: { valeur: 680, origine: 'global' }, origineLibelle: 'TJM interne global' })
    const pf = await h.get('/daily-rates/valuation?jours=10&nature=externe&portefeuille=Finance%20et%20achats', 'porteur')
    expect(pf.json()).toMatchObject({ montant: 8_000, tjm: { origine: 'portefeuille' }, portefeuille: 'finance', origineLibelle: 'TJM externe du portefeuille Finance et achats' })
    const eq = await h.get('/daily-rates/valuation?jours=2.5&nature=externe&equipe=offshore')
    expect(eq.json()).toMatchObject({ montant: 1_300, tjm: { valeur: 520, origine: 'equipe' }, equipe: 'offshore', origineLibelle: 'TJM externe de l\'équipe Équipe Offshore' })
  })

  it('refuse les paramètres invalides (400), un code inconnu (400) et un externe non saisi (422 tjm_non_renseigne)', async () => {
    const h = await demarrer()
    for (const q of ['jours=0&nature=interne', 'jours=abc&nature=interne', 'jours=1.234&nature=interne', 'jours=100001&nature=interne', 'jours=5', 'jours=5&nature=autre', 'jours=5&nature=interne&inconnu=1']) {
      expect((await h.get(`/daily-rates/valuation?${q}`)).statusCode, q).toBe(400)
    }
    expect((await h.get('/daily-rates/valuation?jours=5&nature=interne&portefeuille=rien')).json().erreur).toMatchObject({ code: 'validation', detail: 'portefeuille_inconnu' })
    expect((await h.get('/daily-rates/valuation?jours=5&nature=interne&equipe=rien')).json().erreur).toMatchObject({ detail: 'equipe_inconnue' })
    const r = await h.get('/daily-rates/valuation?jours=5&nature=externe')
    expect(r.statusCode).toBe(422)
    expect(r.json().erreur).toEqual({ code: 'tjm_non_renseigne', nature: 'externe' })
  })
})
