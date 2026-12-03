import {
  DepotDocumentsFigesMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
let serveur: FastifyInstance

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024 * 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      compositions: new DepotDocumentsFigesMemoire(), cliches: new DepotDocumentsFigesMemoire(),
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 2, enveloppeSquads: 3 }], origines: ['metier'] }),
    },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

const jeu = async () => {
  for (const titre of ['Portail', 'ERP', 'Référentiel client', 'Chatbot']) await post('creerInitiative', { titre, categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T1' })
  for (const id of ['INI-001', 'INI-002', 'INI-003']) await post('definirPriorite', { id, priorite: 'p1' })
}

describe('priorisation (L4-E05) : de la priorité au rang décidé', () => {
  it('le plafond dépassé est une alerte (écran et Flash), jamais un refus', async () => {
    await jeu()
    const r = await get('/priorisation?portefeuille=digital', 'lecteur')
    expect(r.statusCode).toBe(200)
    const v = r.json()
    expect(v.plafond).toEqual({ portefeuille: 'digital', plafond: 2, nombre: 3, depasse: true, excedent: 1 })
    expect(v.nonClassees.map((l: { id: string }) => l.id)).toEqual(['INI-001', 'INI-002', 'INI-003'])
    expect(v.autres.map((l: { id: string }) => l.id)).toEqual(['INI-004'])
    const flash = (await get('/flash')).json()
    expect(flash.plafondsP1).toEqual([{ portefeuille: 'digital', plafond: 2, nombre: 3, depasse: true, excedent: 1 }])
  })
  it('le rang n\'a aucune route d\'écriture : ni commande, ni modification à la main', async () => {
    await jeu()
    expect((await post('definirPriorite', { id: 'INI-001', priorite: 'p1', rang: 1 })).statusCode).toBe(400)
    const r = await post('modifierObjet', { id: 'INI-001', champs: { rang: 1 } })
    expect(r.statusCode).toBeGreaterThanOrEqual(400)
    expect((await get('/objets/INI-001')).json().objet.rang).toBeNull()
  })
  it('brouillon, validation, acceptation : les rangs ne changent qu\'à la décision acceptée', async () => {
    await jeu()
    const b = await post('enregistrerBrouillonPriorisation', { portefeuille: 'digital', ordre: ['INI-003', 'INI-001', 'INI-002'] })
    expect(b.statusCode).toBe(200)
    expect(b.json().typeDecision).toBe('priorisation')
    expect((await get('/objets/INI-003')).json().objet.rang).toBeNull()
    const v = await post('validerBrouillonPriorisation', { id: b.json().id })
    expect(v.json().statut).toBe('soumise')
    expect((await get('/objets/INI-003')).json().objet.rang).toBeNull()
    const a = await post('deciderAdr', { id: b.json().id, issue: 'accepte', motif: 'Validé en comité' }, 'decideur')
    expect(a.statusCode).toBe(200)
    const ranks = await Promise.all(['INI-003', 'INI-001', 'INI-002'].map(async (id) => (await get(`/objets/${id}`)).json().objet.rang))
    expect(ranks).toEqual([1, 2, 3])
    const ecran = (await get('/priorisation?portefeuille=digital')).json()
    expect(ecran.classees.map((l: { id: string }) => l.id)).toEqual(['INI-003', 'INI-001', 'INI-002'])
    // Une P1 classée ne change plus de priorité hors décision.
    expect((await post('definirPriorite', { id: 'INI-001', priorite: 'p2' })).json().erreur.detail).toBe('priorite_par_decision')
  })
  it('évalue un classement de travail sans rien écrire ; entrée invalide refusée', async () => {
    await jeu()
    const r = await get('/priorisation?portefeuille=digital&ordre=INI-002,INI-001&declasses=INI-003:p2')
    expect(r.statusCode).toBe(200)
    expect(r.json().evaluation.changements.map((c: { id: string; nature: string }) => [c.id, c.nature])).toEqual([['INI-002', 'classee'], ['INI-001', 'classee'], ['INI-003', 'declassee']])
    expect(await (await get('/objets/INI-002')).json().objet.priorite).toBe('p1')
    expect((await get('/priorisation?portefeuille=digital&declasses=INI-003:p9')).statusCode).toBe(400)
    expect((await get('/priorisation')).statusCode).toBe(400)
  })
  it('contrôle des rôles : un lecteur lit, ne classe pas ; un porteur ne valide pas', async () => {
    await jeu()
    expect((await post('enregistrerBrouillonPriorisation', { portefeuille: 'digital', ordre: ['INI-001'] }, 'lecteur')).statusCode).toBe(403)
    expect((await post('enregistrerBrouillonPriorisation', { portefeuille: 'digital', ordre: ['INI-001'] }, 'porteur')).statusCode).toBe(403)
    expect((await post('proposerClassement', { portefeuille: 'digital' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('proposerClassement', { portefeuille: 'digital' })).json()).toEqual({ decision: null, mode: 'indisponible' })
  })
  it('la roadmap et la matrice portent la priorité et filtrent dessus', async () => {
    await jeu()
    await post('creerScenario', { portefeuille: 'digital', titre: 'Scénario A' })
    await post('placerLot', { id: 'SCN-001', lot: 'INI-001', debut: '2027-T1', duree: 2 })
    await post('placerLot', { id: 'SCN-001', lot: 'INI-004', debut: '2027-T2', duree: 1 })
    const v = (await get('/roadmap/vues?selection=digital:SCN-001')).json()
    expect(v.bandes[0].barres.map((b: { initiative: string; priorite: string }) => [b.initiative, b.priorite])).toEqual([['INI-001', 'p1'], ['INI-004', 'p3']])
    expect(v.insights.simplifiee.bandeau.find((i: { code: string }) => i.code === 'roadmap_p1').params).toEqual({ n: 1, m: 1, trimestre: '2027-T1' })
    const p1 = (await get('/roadmap/vues?selection=digital:SCN-001&priorite=p1')).json()
    expect(p1.bandes[0].barres.map((b: { initiative: string }) => b.initiative)).toEqual(['INI-001'])
    const m = (await get('/adherences/matrice?priorites=p1')).json()
    expect(m.initiatives.map((i: { id: string }) => i.id)).toEqual(['INI-001', 'INI-002', 'INI-003'])
  })
})

describe('démarrage décidé (UX-E03-F08)', () => {
  it('décide le démarrage de plusieurs initiatives et le montre dans la liste', async () => {
    await jeu()
    const r = await post('definirDemarrage', { ids: ['INI-001', 'INI-002'], demarrage: 'T2' })
    expect(r.statusCode).toBe(200)
    expect(r.json().resultats.map((x: { issue: string }) => x.issue)).toEqual(['modifiee', 'modifiee'])
    const liste = await get('/objets?type=initiative')
    expect(liste.json().find((l: { id: string }) => l.id === 'INI-001').extrait.demarrage).toBe('2026-T2')
  })
  it('refuse une valeur invalide et un lecteur', async () => {
    await jeu()
    expect((await post('definirDemarrage', { ids: ['INI-001'], demarrage: 'T9' })).statusCode).toBe(400)
    expect((await post('definirDemarrage', { ids: ['INI-001'], demarrage: 'T1' }, 'lecteur')).statusCode).toBe(403)
  })
})
