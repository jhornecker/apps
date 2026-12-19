import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })

let serveur: FastifyInstance
let journal: JournalAccesMemoire

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5, enveloppeSquads: 3 }], origines: ['metier', 'technique'] })
  journal = new JournalAccesMemoire()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal, documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: pf, ecrivainPortefeuilles: pf,
    },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('paramétrage des portefeuilles', () => {
  it('GET /portefeuilles rend origines et portefeuilles, sans champ de l\'extension Capacité, à tout rôle', async () => {
    for (const qui of ['arch', 'lecteur'] as const) {
      const r = await get('/portefeuilles', qui)
      expect(r.statusCode).toBe(200)
      expect(r.json()).toEqual({
        origines: ['metier', 'technique'], unitePlanification: 'trimestre', horizonMois: 24, erreur: null, source: 'fichier',
        portefeuilles: [{ code: 'digital', libelle: 'Digital', proprietaire: null, instance: null, plafondP1: 5, tjmInterne: null, tjmExterne: null, instanceLien: null }],
      })
    }
    expect((await serveur.inject({ method: 'GET', url: '/portefeuilles' })).statusCode).toBe(401)
  })
})

describe('rattachement des initiatives', () => {
  it('crée avec portefeuille et origine, rattache, lit les alertes et filtre la liste', async () => {
    const cree = await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    expect(cree.statusCode).toBe(200)
    expect(cree.json()).toMatchObject({ portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    await post('creerInitiative', { titre: 'Sans rattachement', categorie: 'evolution' })
    expect((await get('/objets/INI-002/alertes')).json()).toEqual({ alertes: ['portefeuille_manquant', 'origine_manquante'] })
    expect((await get('/objets/INI-001/alertes')).json()).toEqual({ alertes: [] })
    const r = await post('rattacherInitiative', { id: 'INI-002', portefeuille: 'finance', origine: 'sport' })
    expect(r.statusCode).toBe(200)
    expect((await get('/objets/INI-002/alertes')).json()).toEqual({ alertes: ['portefeuille_inconnu', 'origine_inconnue'] })
    const liste = await get('/objets?type=initiative&portefeuille=digital')
    expect(liste.json().map((l: { id: string }) => l.id)).toEqual(['INI-001'])
  })
  it('refuse une entrée invalide en 400, un champ inconnu, un rôle insuffisant en 403', async () => {
    await post('creerInitiative', { titre: 'x', categorie: 'evolution' })
    for (const corps of [{ id: 'INI-001', portefeuille: 'Digital' }, { id: 'INI-001', dateSouhaitee: '2027-T5' }, { id: 'INI-001', statut: 'decidee' }, { id: '../x', portefeuille: 'a' }]) {
      expect((await post('rattacherInitiative', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await post('rattacherInitiative', { id: 'INI-001', portefeuille: 'digital' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('rattacherInitiative', { id: 'INI-001' })).statusCode).toBe(400)
  })
})

describe('lots', () => {
  it('ajoute, passe en cours, indexe, liste, supprime ; les ID ne sont pas réutilisés', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    const a = await post('ajouterLot', { initiative: 'INI-001', titre: 'Souscription', livrables: 'Parcours' })
    expect(a.statusCode).toBe(200)
    expect(Objet.safeParse(a.json()).success).toBe(true)
    expect(a.json().lots[1]).toMatchObject({ id: 'INI-001-L2', statut: 'a_planifier' })
    expect((await post('changerStatutLot', { lot: 'INI-001-L2', vers: 'planifie' })).statusCode).toBe(200)
    const saut = await post('changerStatutLot', { lot: 'INI-001-L2', vers: 'livre' })
    expect(saut.statusCode).toBe(422)
    expect(saut.json().erreur).toMatchObject({ code: 'transition_lot_interdite', de: 'planifie', vers: 'livre' })
    expect((await get('/lots?initiative=INI-001')).json()).toEqual([{ id: 'INI-001-L1', parent: 'INI-001', titre: 'Réalisation', statut: 'a_planifier' }, { id: 'INI-001-L2', parent: 'INI-001', titre: 'Souscription', statut: 'planifie' }])
    expect((await post('supprimerLot', { lot: 'INI-001-L2' })).statusCode).toBe(409)
    await post('changerStatutLot', { lot: 'INI-001-L2', vers: 'abandonne' })
    expect((await post('supprimerLot', { lot: 'INI-001-L2' })).statusCode).toBe(200)
    expect((await post('ajouterLot', { initiative: 'INI-001', titre: 'Autre' })).json().lots[1].id).toBe('INI-001-L3')
  })
  it('modifie un lot, refuse une période (champ inconnu), un ID mal formé, un lecteur', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    await post('ajouterLot', { initiative: 'INI-001', titre: 'Souscription' })
    const m = await post('modifierLot', { lot: 'INI-001-L2', titre: 'Nouveau', liens: [{ type: 'depend_de', cible: 'INI-001' }] })
    expect(m.statusCode).toBe(200)
    expect(m.json().lots[1]).toMatchObject({ titre: 'Nouveau', liens: [{ type: 'depend_de', cible: 'INI-001', nature: 'fin_debut', criticite: 'bloquante' }] })
    for (const corps of [{ lot: 'INI-001-L1', debut: '2027-T1' }, { lot: 'INI-001', titre: 'x' }, { lot: 'INI-001-L1/..', titre: 'x' }]) {
      expect((await post('modifierLot', corps)).statusCode, JSON.stringify(corps)).toBe(400)
    }
    expect((await post('ajouterLot', { initiative: 'INI-001', titre: 'x' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('changerStatutLot', { lot: 'INI-001-L1', vers: 'planifie' }, 'lecteur')).statusCode).toBe(403)
    expect(journal.refus_.length).toBeGreaterThanOrEqual(2)
    expect((await get('/lots?statut=inconnu')).statusCode).toBe(400)
  })
})

describe('lecture consolidée des lots (F03)', () => {
  it('GET /objets/:id/lots rend lots, cycle atteignable et consolidation calculée, à tout rôle', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    await post('ajouterLot', { initiative: 'INI-001', titre: 'A' })
    await post('ajouterLot', { initiative: 'INI-001', titre: 'B' })
    await post('changerStatutLot', { lot: 'INI-001-L1', vers: 'planifie' })
    await post('changerStatutLot', { lot: 'INI-001-L1', vers: 'en_cours' })
    const r = await get('/objets/INI-001/lots', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({
      initiative: 'INI-001', modifiable: false,
      consolidation: { etat: 'en_cours', avancement: { livres: 0, total: 3 }, periode: null, alerte: 'orange', implicite: false },
    })
    expect(r.json().lots[0]).toMatchObject({ id: 'INI-001-L1', statut: 'en_cours', statutsAtteignables: ['livre', 'abandonne'], supprimable: false, periode: null })
    expect((await get('/objets/INI-001/lots', 'arch')).json().modifiable).toBe(true)
    expect((await get('/objets/INI-099/lots')).statusCode).toBe(404)
    expect((await get('/objets/ADR-001/lots')).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/objets/INI-001/lots' })).statusCode).toBe(401)
  })
})

describe('création d\'un portefeuille', () => {
  it('l\'architecte crée un portefeuille, relu ensuite par GET /portefeuilles', async () => {
    const r = await post('creerPortefeuille', { code: 'finance', libelle: 'Finance', proprietaire: 'A. Martin', plafondP1: 4 })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ code: 'finance', libelle: 'Finance', proprietaire: 'A. Martin', instance: null, plafondP1: 4 })
    const codes = ((await get('/portefeuilles')).json() as { portefeuilles: { code: string }[] }).portefeuilles.map((x) => x.code)
    expect(codes).toEqual(['digital', 'finance'])
  })

  it('refuse un code déjà pris, un code invalide, et tout rôle autre que l\'architecte', async () => {
    expect((await post('creerPortefeuille', { code: 'digital', libelle: 'Autre' })).statusCode).toBe(400)
    expect((await post('creerPortefeuille', { code: 'Mon Code', libelle: 'X' })).statusCode).toBeGreaterThanOrEqual(400)
    for (const qui of ['porteur', 'lecteur'] as const) expect((await post('creerPortefeuille', { code: 'rh', libelle: 'RH' }, qui)).statusCode).toBe(403)
    expect(((await get('/portefeuilles')).json() as { portefeuilles: unknown[] }).portefeuilles).toHaveLength(1)
  })
})

describe('modification d\'un portefeuille', () => {
  it('l\'architecte modifie un portefeuille, relu ensuite par GET /portefeuilles ; le code reste son identité', async () => {
    const r = await post('modifierPortefeuille', { code: 'digital', libelle: 'Digital et data', proprietaire: 'A. Martin', instance: null, plafondP1: 7 })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ code: 'digital', libelle: 'Digital et data', proprietaire: 'A. Martin', instance: null, plafondP1: 7 })
    expect(((await get('/portefeuilles')).json() as { portefeuilles: unknown[] }).portefeuilles).toEqual([
      { code: 'digital', libelle: 'Digital et data', proprietaire: 'A. Martin', instance: null, plafondP1: 7, tjmInterne: null, tjmExterne: null, instanceLien: null },
    ])
  })

  it('refuse un code inconnu (404), une valeur invalide, un champ en trop, et tout rôle autre que l\'architecte', async () => {
    const r = await post('modifierPortefeuille', { code: 'inconnu', libelle: 'X' })
    expect(r.statusCode).toBe(404)
    expect(r.json()).toMatchObject({ erreur: { code: 'objet_introuvable' } })
    expect((await post('modifierPortefeuille', { code: 'digital', libelle: 'X', plafondP1: -1 })).statusCode).toBe(400)
    expect((await post('modifierPortefeuille', { code: 'digital', libelle: 'X', autre: 1 })).statusCode).toBe(400)
    for (const qui of ['porteur', 'lecteur'] as const) expect((await post('modifierPortefeuille', { code: 'digital', libelle: 'X' }, qui)).statusCode).toBe(403)
    expect(((await get('/portefeuilles')).json() as { portefeuilles: { libelle: string }[] }).portefeuilles[0]?.libelle).toBe('Digital')
  })
})
