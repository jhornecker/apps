import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, DepotBrouillonRoadmapMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { LecteurXlsx, FabriqueGabaritsXlsx, EcrivainXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const BUDGET = { debutExerciceMois: 4, coutJourSquad: 320, enveloppesGlobales: [{ exercice: 2027, capex: 5_000_000, revex: 800_000 }] }

const demarrer = async (extensions: readonly Extension[]) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const pf = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }], origines: ['metier'] })
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: pf, ecrivainPortefeuilles: pf, extensions, brouillonRoadmap: new DepotBrouillonRoadmapMemoire(),
    },
  })
  const post = (corps: unknown, qui = 'arch') => serveur.inject({ method: 'POST', url: '/commandes/definirParametrageBudget', headers: auth(qui), payload: corps as object })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  const cmd = (usecase: string, corps: unknown, qui = 'arch') => serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
  return { post, get, cmd }
}

describe('API Budget : extension active', () => {
  it('l\'architecte définit le paramétrage, tout rôle le lit, les portefeuilles exposent budget, coût et enveloppes', async () => {
    const h = await demarrer(['architecture', 'budget'])
    const r = await h.post({ budget: BUDGET, portefeuilles: [{ code: 'digital', coutJourSquad: 350, enveloppes: [{ exercice: 2027, capex: 2_000_000 }] }] })
    expect(r.statusCode).toBe(200)
    expect(r.json().budget).toMatchObject({ debutExerciceMois: 4, coutJourSquad: 320, seuilStafferTrimestres: 3 })
    const lu = await h.get('/budget/parametrage', 'lecteur')
    expect(lu.json().portefeuilles[0]).toMatchObject({ code: 'digital', coutJourSquad: 350, enveloppes: [{ exercice: 2027, capex: 2_000_000, opex: null }] })
    const pf = (await h.get('/portefeuilles', 'lecteur')).json()
    expect(pf).toMatchObject({ budget: { debutExerciceMois: 4 }, portefeuilles: [{ coutJourSquad: 350 }] })
  })
  it('refuse un non-architecte (403), un revex par portefeuille (400) et un mois invalide (400)', async () => {
    const h = await demarrer(['architecture', 'budget'])
    expect((await h.post({ budget: BUDGET }, 'lecteur')).statusCode).toBe(403)
    expect((await h.post({ budget: {}, portefeuilles: [{ code: 'digital', enveloppes: [{ exercice: 2027, revex: 1 }] }] })).statusCode).toBe(400)
    expect((await h.post({ budget: { debutExerciceMois: 2 } })).statusCode).toBe(400)
  })
})

describe('API Budget : roadmap (F03)', () => {
  it('rend capex, opex et revex d\'un exercice, comparés aux enveloppes, pour tout rôle', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post({ budget: { enveloppesGlobales: [{ exercice: 2027, revex: 800_000 }] }, portefeuilles: [{ code: 'digital', enveloppes: [{ exercice: 2027, capex: 100_000 }] }] })
    await h.cmd('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    await h.cmd('renseignerValeur', { id: 'INI-001', valeur: { cout: { build: 400_000, runAnnuel: 40_000, devise: 'EUR' } } })
    const s = (await h.cmd('creerScenario', { portefeuille: 'digital', titre: 'A' })).json().id as string
    await h.cmd('placerLot', { id: s, lot: 'INI-001', debut: '2027-T1', duree: 2 })
    const r = await h.get('/budget/roadmap?annee=2027&exercice=2027', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json().global).toMatchObject({ revex: 800_000 })
    expect(r.json().avecEnveloppes).toBe(true)
    expect((await h.get('/budget/roadmap?exercice=1')).statusCode).toBe(400)
  })
  it('extension inactive : 422, aucune trace', async () => {
    const h = await demarrer(['architecture'])
    expect((await h.get('/budget/roadmap')).json()).toMatchObject({ erreur: { code: 'extension_inactive' } })
  })
})

describe('API Budget : budget sur le brouillon (F05)', () => {
  it('sans brouillon : null ; avec brouillon : le budget du brouillon et ses écarts', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.post({ budget: {}, portefeuilles: [{ code: 'digital', enveloppes: [{ exercice: 2027, capex: 100_000 }] }] })
    await h.cmd('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    await h.cmd('renseignerValeur', { id: 'INI-001', valeur: { cout: { build: 400_000, runAnnuel: 0, devise: 'EUR' } } })
    const s = (await h.cmd('creerScenario', { portefeuille: 'digital', titre: 'A' })).json().id as string
    await h.cmd('placerLot', { id: s, lot: 'INI-001', debut: '2027-T1', duree: 2 })
    await h.cmd('changerStatutScenario', { id: s, vers: 'soumis' })
    expect((await h.get('/budget/roadmap/brouillon?annee=2027', 'lecteur')).json()).toBeNull()
    await h.cmd('creerBrouillonRoadmap', { nom: 'Codir' })
    await h.cmd('modifierEcartBrouillon', { initiative: 'INI-001', annulee: true })
    const r = await h.get('/budget/roadmap/brouillon?annee=2027', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ nom: 'Codir', budget: { brouillon: { global: { capex: 0 } } }, capacite: null })
    expect((await h.get('/budget/roadmap/brouillon?exercice=1')).statusCode).toBe(400)
  })
  it('brouillon identique à la roadmap (F07) : base mémorisée, paramètres, avertissement, filtres', async () => {
    const h = await demarrer(['architecture', 'budget'])
    await h.cmd('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
    const s = (await h.cmd('creerScenario', { portefeuille: 'digital', titre: 'A' })).json().id as string
    await h.cmd('placerLot', { id: s, lot: 'INI-001', debut: '2027-T1', duree: 2 })
    await h.cmd('changerStatutScenario', { id: s, vers: 'soumis' })
    const cree = await h.cmd('creerBrouillonRoadmap', { nom: 'Codir', base: { annee: 2028, priorite: 'p1', vue: 'dependances', selection: [{ portefeuille: 'digital', choix: s }] } })
    expect(cree.json()).toMatchObject({ base: { annee: 2028, priorite: 'p1', vue: 'dependances', mode: 'planning', selection: [{ portefeuille: 'digital', choix: s }] } })
    expect((await h.cmd('creerBrouillonRoadmap', { nom: 'X', base: { vue: 'inconnue' } }, 'arch')).statusCode).toBe(400)
    await h.cmd('modifierEcartBrouillon', { initiative: 'INI-001', debut: '2029-T1' })
    const refus = await h.cmd('modifierParametresBrouillon', { parametres: { selection: [{ portefeuille: 'digital', choix: 'souhaite' }] } })
    expect(refus.statusCode).toBe(400)
    expect(refus.json()).toMatchObject({ erreur: { detail: 'gestes_perdus' } })
    expect((await h.cmd('modifierParametresBrouillon', { parametres: { annee: 2029 } }, 'lecteur')).statusCode).toBe(403)
    const ok = await h.cmd('modifierParametresBrouillon', { parametres: { selection: [{ portefeuille: 'digital', choix: 'souhaite' }] }, confirmer: true })
    expect(ok.json()).toMatchObject({ ecarts: [], base: { selection: [{ choix: s }] }, parametres: { selection: [{ choix: 'souhaite' }] } })
    expect((await h.get('/roadmap/brouillon/vue?priorite=p1', 'lecteur')).json()).toMatchObject({ lignes: [] })
    expect((await h.get('/roadmap/brouillon/vue?priorite=zz', 'lecteur')).statusCode).toBe(400)
  })
  it('extension inactive : 422, aucune trace', async () => {
    const h = await demarrer(['architecture'])
    expect((await h.get('/budget/roadmap/brouillon')).json()).toMatchObject({ erreur: { code: 'extension_inactive' } })
  })
})

describe('API Budget : extension inactive, aucune trace', () => {
  it('refuse la commande et la lecture (422) ; /portefeuilles ne montre rien du budget', async () => {
    const h = await demarrer(['architecture'])
    expect((await h.post({ budget: BUDGET })).json()).toMatchObject({ erreur: { code: 'extension_inactive' } })
    expect((await h.get('/budget/parametrage')).json()).toMatchObject({ erreur: { code: 'extension_inactive' } })
    const texte = (await h.get('/portefeuilles')).body
    for (const mot of ['budget', 'coutJourSquad', 'enveloppes', 'revex']) expect(texte).not.toContain(mot)
  })
})
