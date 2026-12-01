import { DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalMemoire, ObservatoireMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur, ParametragePortefeuillesMemoire, NotificationMemoire, ParametrageNotificationsMemoire, JournalEnvoisMemoire } from '@cadre/application'
import { EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] }, decideur: { id: 'd.roux', roles: ['decideur'] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })

const demarrer = async (extensions: readonly Extension[] = ['architecture']) => {
  const horloge = new HorlogeFixe(new Date().toISOString())
  const observatoire = new ObservatoireMemoire()
  const journal = new JournalMemoire()
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    telemetrie: { mesures: observatoire, journal, horloge },
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [], origines: [] }), extensions, observabilite: observatoire,
    },
  })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { serveur, get, observatoire, journal }
}

describe('API observabilité (L5-E02)', () => {
  it('la page de santé est lisible par l\'architecte seulement', async () => {
    const h = await demarrer()
    const ok = await h.get('/observabilite/sante')
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toMatchObject({ fenetreMin: 60, mesuresActives: true, statut: 'ok' })
    expect((await h.get('/observabilite/sante', 'lecteur')).statusCode).toBe(403)
    expect((await h.get('/observabilite/sante', 'decideur')).statusCode).toBe(403)
    expect((await h.serveur.inject({ method: 'GET', url: '/observabilite/sante' })).statusCode).toBe(401)
  })
  it('valide la fenêtre', async () => {
    const h = await demarrer()
    expect((await h.get('/observabilite/sante?fenetre=1440')).json().fenetreMin).toBe(1440)
    expect((await h.get('/observabilite/sante?fenetre=7')).statusCode).toBe(400)
    expect((await h.get('/observabilite/sante?fenetre=abc')).statusCode).toBe(400)
  })
  it('mesure chaque requête avec sa route normalisée, jamais l\'URL, et exclut la sonde', async () => {
    const h = await demarrer()
    await h.serveur.inject({ method: 'GET', url: '/sante' })
    await h.get('/objets/INI-001?secret=abc')
    await h.get('/chemin/inconnu/jamais-vu')
    const requetes = h.observatoire.evenements.flatMap((e) => (e.type === 'requete' ? [e] : []))
    expect(requetes.map((r) => [r.route, r.statut])).toEqual([['/objets/:id', 404], ['inconnue', 404]])
    expect(JSON.stringify(h.observatoire.evenements)).not.toMatch(/INI-001|secret|jamais-vu/)
    const lignes = JSON.stringify(h.journal.lignes)
    expect(lignes).not.toMatch(/INI-001|secret|jamais-vu|Bearer|authorization/i)
    expect(h.journal.lignes.every((l) => l.evenement === 'requete')).toBe(true)
    expect(h.journal.lignes[0]?.niveau).toBe('avertissement')
    const vue = (await h.get('/observabilite/sante')).json()
    expect(vue.observations.requetes.total).toBeGreaterThanOrEqual(2)
    expect(vue.observations.requetes.routes.map((r: { route: string }) => r.route)).toContain('/objets/:id')
  })
  it('une erreur serveur laisse une mesure d\'erreur neutre et aucun détail au client', async () => {
    const h = await demarrer()
    h.serveur.get('/panne', async () => { throw new Error('mot de passe=hunter2 chemin=/etc/secret') })
    const r = await h.get('/panne')
    expect(r.statusCode).toBe(500)
    expect(r.json()).toEqual({ erreur: { code: 'erreur_interne' } })
    expect(h.observatoire.evenements.find((e) => e.type === 'erreur')).toMatchObject({ source: 'requete', code: 'http_500' })
    expect(JSON.stringify(h.journal.lignes)).not.toMatch(/hunter2|etc\/secret/)
    expect(h.journal.lignes.find((l) => l.evenement === 'erreur_serveur')).toMatchObject({ niveau: 'erreur', champs: { cause: 'Error' } })
  })
  it('extension Capacité inactive : aucune trace de capacité dans la page', async () => {
    const h = await demarrer(['architecture'])
    await h.get('/capacite/parametres')
    await h.get('/capacitaire/roadmap')
    const vue = (await h.get('/observabilite/sante')).json()
    expect(JSON.stringify(vue)).not.toMatch(/capacit/i)
    const actif = await demarrer(['architecture', 'capacite'])
    await actif.get('/capacite/parametres')
    expect(JSON.stringify((await actif.get('/observabilite/sante')).json())).toMatch(/\/capacite\/parametres/)
  })
})
