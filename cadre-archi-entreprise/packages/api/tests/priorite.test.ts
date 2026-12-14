import { enRequete } from './requete-commande.ts'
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
      cliches: new DepotDocumentsFigesMemoire(),
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 2, enveloppeSquads: 3 }], origines: ['metier'] }),
    },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

const jeu = async () => {
  for (const titre of ['Portail', 'ERP', 'Référentiel client', 'Chatbot']) await post('creerInitiative', { titre, categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T1' })
  for (const id of ['INI-001', 'INI-002', 'INI-003']) await post('definirPriorite', { id, priorite: 'p1' })
}

describe('priorité (UX-E12-L4) : plus de rang ni de page Priorisation', () => {
  it('sans l\'extension Budget, aucune alerte P1 au Flash, même au-delà du plafond (A4)', async () => {
    await jeu()
    expect((await get('/flash')).json().plafondsP1).toEqual([])
  })
  it('la priorité se change librement, une P1 se rétrograde sans décision ; `rang` n\'existe plus (corps strict, sortie, modification à la main)', async () => {
    await jeu()
    expect((await post('definirPriorite', { id: 'INI-001', priorite: 'p2' })).json().priorite).toBe('p2')
    expect((await post('definirPriorite', { id: 'INI-001', priorite: 'p1', rang: 1 })).statusCode).toBe(400)
    expect((await post('modifierObjet', { id: 'INI-001', champs: { rang: 1 } })).statusCode).toBeGreaterThanOrEqual(400)
    expect(Object.keys((await get('/objets/INI-001')).json().objet)).not.toContain('rang')
  })
  it('la fiche annonce la priorité modifiable : architecte et porteur de l\'initiative oui, lecteur non', async () => {
    await jeu()
    expect((await get('/objets/INI-001')).json().modifiable).toContain('priorite')
    expect((await get('/objets/INI-001', 'lecteur')).json().modifiable).not.toContain('priorite')
  })
  it('les routes de la priorisation sont supprimées : GET /priorisation et les cinq commandes répondent 404', async () => {
    await jeu()
    expect((await get('/priorisation?portefeuille=digital')).statusCode).toBe(404)
    for (const c of ['enregistrerBrouillonPriorisation', 'validerBrouillonPriorisation', 'proposerClassement', 'redigerPriorisation', 'classement']) expect((await post(c, { portefeuille: 'digital' })).statusCode).toBe(404)
  })
  it('la roadmap range les initiatives datées par priorité et la matrice filtre dessus', async () => {
    await jeu()
    await post('definirDemarrage', { id: 'INI-001', demarrage: '2027-T1', dureeTrimestres: 2 })
    await post('definirDemarrage', { id: 'INI-004', demarrage: '2027-T2', dureeTrimestres: 1 })
    const v = (await get('/roadmap/vues')).json()
    const lignes = v.bandes.flatMap((b: { code: string; lignes: { initiative: string }[] }) => b.lignes.map((l) => [l.initiative, b.code]))
    expect(lignes).toEqual([['INI-001', 'p1'], ['INI-004', 'p3']])
    const m = (await get('/adherences/matrice?priorites=p1')).json()
    expect(m.initiatives.map((i: { id: string }) => i.id)).toEqual(['INI-001', 'INI-002', 'INI-003'])
  })
})

describe('valeur (UX-E08-F01, F02) : noterValeur, aperçu, porte B', () => {
  it('écrit les quatre notes et la valeur attendue ; aperçu calculé par le serveur ; refus hors rôle et hors échelle', async () => {
    await jeu()
    expect((await post('noterWsjf', { id: 'INI-001', wsjf: { taille: 3 } })).statusCode).toBe(200)
    const r = await post('noterValeur', { id: 'INI-001', valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5, nature: ['qualitatif'], valeurAttendue: 'Image de marque' })
    expect(r.statusCode).toBe(200)
    expect(r.json().wsjf).toEqual({ valeurMetier: 4, urgence: 3, reductionRisque: 2, taille: 3, effetLevier: 5 })
    // UX-E12-L4 : la taille se saisit avec les axes (absente : inchangée ; null : effacée ; hors échelle : 400).
    expect((await post('noterValeur', { id: 'INI-001', taille: 5 })).json().wsjf).toMatchObject({ valeurMetier: 4, taille: 5 })
    expect((await post('noterValeur', { id: 'INI-001', urgence: 3 })).json().wsjf).toMatchObject({ taille: 5 })
    expect((await post('noterValeur', { id: 'INI-001', taille: 4 })).statusCode).toBe(400)
    expect((await post('noterValeur', { id: 'INI-001', taille: 3 })).json().wsjf).toMatchObject({ taille: 3 })
    expect((await post('noterValeur', { id: 'INI-001', urgence: 8 })).statusCode).toBe(400)
    expect((await post('noterValeur', { id: 'INI-001', urgence: 2 }, 'lecteur')).statusCode).toBe(403)
    const a = await get('/objets/INI-001/valeur/apercu?urgence=&effetLevier=1', 'lecteur')
    expect(a.statusCode).toBe(200)
    expect(a.json()).toEqual({ niveau: { valeur: 2.3, notes: { valeurMetier: 4, urgence: null, reductionRisque: 2, effetLevier: 1 }, comptees: 3, total: 4 }, coutDuRetard: null, score: null, valeurDeclaree: 'partiel', modifiable: false, remplirAssistant: { permis: false, raison: 'assistant_inactif' } })
    expect((await get('/objets/INI-001/valeur/apercu?taille=4')).statusCode).toBe(400)
    const v = (await get('/objets/INI-001/validation')).json()
    expect(v.valeurDeclaree).toEqual({ valeur: 3.5, comptees: 4, total: 4, decrite: true })
    expect(v.portes[1].attendus.find((x: { code: string }) => x.code === 'valeur_declaree')).toMatchObject({ statut: 'fourni', calcule: true })
  })
})
