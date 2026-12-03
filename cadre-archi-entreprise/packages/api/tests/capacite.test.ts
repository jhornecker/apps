import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { classeurVersXlsx, EcrivainXlsx, FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const PARAM = { portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppeSquads: 2, gabarits: [{ code: 'sq', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000 }] }], origines: ['metier'] }

const demarrer = async (extensions: readonly Extension[]) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), ecrivain: new EcrivainXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ ...PARAM, equipesTransverses: [{ code: 'archi', capaciteJTrimestre: 110, mode: 'pourcentage', valeurs: { simple: 10, moyenne: 15, complexe: 20 } }] }), extensions,
    },
  })
  const post = (usecase: string, corps: unknown, qui = 'arch') => serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
  const get = (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { post, get }
}

const monter = async (h: Awaited<ReturnType<typeof demarrer>>) => {
  await h.post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital' })
  await h.post('ajouterLot', { initiative: 'INI-001', titre: 'Lot un' })
  const s = await h.post('creerScenario', { portefeuille: 'digital', titre: 'Scénario A' })
  return s.json().id as string
}

describe('API Capacité : extension active', () => {
  it('saisie de taille, charge de lot, squads ; lecture du verdict et des paramètres', async () => {
    const h = await demarrer(['architecture', 'capacite'])
    const scn = await monter(h)
    expect((await h.post('definirChargeInitiative', { id: 'INI-001', chargeJh: 2640, confiance: 'haute', accompagnementPct: 20 })).json()).toMatchObject({ chargeJh: 2640, accompagnementPct: 20 })
    expect((await h.post('definirChargeLot', { lot: 'INI-001-L1', taille: 'M' })).json().lots[0]).toMatchObject({ taille: 'M' })
    expect((await h.post('definirChargeLot', { lot: 'INI-001-L1', devParTrimestre: 4 })).json().lots[0]).toMatchObject({ devParTrimestre: 4 })
    expect((await h.post('definirChargeLot', { lot: 'INI-001-L1', devParTrimestre: -2 })).statusCode).toBe(400)
    await h.post('definirChargeLot', { lot: 'INI-001-L1', devParTrimestre: null })
    await h.post('placerLot', { id: scn, lot: 'INI-001-L1', debut: '2027-T1', duree: 2 })
    const sq = await h.post('ajouterSquadScenario', { id: scn, squad: { code: 'D3', debut: '2027-07', fin: '2028-06' } })
    expect(sq.json().squads).toHaveLength(1)
    const lu = await h.get(`/capacite/${scn}`)
    expect(lu.statusCode).toBe(200)
    expect(lu.json().vue).toMatchObject({ verdict: 'nominal', enveloppe: 2, gabarit: 'sq' })
    expect(lu.json().vue.trimestres).toHaveLength(8)
    expect(lu.json().lots[0]).toMatchObject({ cle: 'INI-001-L1', chargeJh: 150 })
    const sable = await h.post('lireCapacite', { scenario: scn, hypotheses: { tailles: [{ cle: 'INI-001-L1', chargeJh: 2640 }] } })
    expect(sable.json()).toMatchObject({ hypothetique: true })
    expect(sable.json().vue.verdict).not.toBe('nominal')
    const p = await h.get('/capacite/parametres', 'lecteur')
    expect(p.json().portefeuilles[0].gabarits[0]).toMatchObject({ effectifNominal: 5, cafNominalJh: 220 })
    expect((await h.get(`/capacite/comparaison?scenarios=${scn},${scn}`)).statusCode).toBe(200)
    expect((await h.get(`/capacite/comparaison?scenarios=${scn}`)).statusCode).toBe(400)
    expect((await h.post('definirChargeInitiative', { id: 'INI-001', taille: 'XXL' })).statusCode).toBe(400)
    expect((await h.post('definirChargeInitiative', { id: 'INI-001', taille: 'S' }, 'lecteur')).statusCode).toBe(403)
    expect((await h.post('definirChargeInitiative', { id: 'INI-001', statut: 'decidee' })).statusCode).toBe(400)
    // les champs de capacité sont lisibles sur l'initiative
    expect((await h.get('/objets/INI-001')).json().objet).toMatchObject({ chargeJh: 2640 })
  })
})

describe('API Capacité : lissage (F04)', () => {
  it('lecture du lissage, scénario « Lissé » proposé, décision préparée ; inactif : refus', async () => {
    const h = await demarrer(['architecture', 'capacite'])
    const scn = await monter(h)
    await h.post('definirChargeInitiative', { id: 'INI-001', chargeJh: 4000 })
    await h.post('placerLot', { id: scn, lot: 'INI-001-L1', debut: '2027-T1', duree: 2 })
    const lu = await h.get(`/capacite/${scn}/lissage?squads=1`)
    expect(lu.statusCode).toBe(200)
    expect(lu.json()).toMatchObject({ squads: 1, lots: [{ cle: 'INI-001-L1' }], stable: { squads: expect.any(Number) } })
    const p = await h.post('proposerPlacementLisse', { scenario: scn, squads: 2 })
    expect(p.statusCode).toBe(200)
    expect(p.json().scenario).toMatchObject({ statut: 'brouillon', titre: 'Lissé · Scénario A' })
    const d = await h.post('proposerDecisionLissage', { scenario: p.json().scenario.id })
    expect(d.statusCode).toBe(200)
    expect(d.json()).toMatchObject({ mode: 'indisponible', decision: { typeDecision: 'planification' } })
    expect((await h.get(`/capacite/${scn}/lissage?squads=0`)).statusCode).toBe(400)
    expect((await h.post('proposerPlacementLisse', { scenario: scn }, 'lecteur')).statusCode).toBe(403)
    const inactif = await demarrer(['architecture'])
    const s2 = await monter(inactif)
    expect((await inactif.get(`/capacite/${s2}/lissage`)).statusCode).toBe(422)
    expect((await inactif.post('proposerPlacementLisse', { scenario: s2 })).statusCode).toBe(422)
    expect((await inactif.post('proposerDecisionLissage', { scenario: s2 })).statusCode).toBe(422)
  })
})

describe('API Capacité : export et import xlsx (F05) et transverses (F06)', () => {
  it('export, modification dans le tableur, revue des écarts puis application ; formules et fichiers hostiles refusés', async () => {
    const h = await demarrer(['architecture', 'capacite'])
    const scn = await monter(h)
    await h.post('definirChargeInitiative', { id: 'INI-001', taille: 'M' })
    const ex = await h.post('exporterCapacite', { portefeuille: 'digital' })
    expect(ex.statusCode).toBe(200)
    expect(ex.json()).toMatchObject({ type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', feuilles: { tailles: 2 } })
    const classeur = new LecteurXlsx().lire(new Uint8Array(Buffer.from(ex.json().contenuBase64, 'base64')))
    expect(classeur.ok).toBe(true)
    const feuilles = classeur.ok ? classeur.valeur.feuilles : []
    const tailles = feuilles.find((f) => f.nom === 'tailles')
    expect(tailles?.lignes[1]?.[0]).toBe('INI-001')
    const modifie = classeurVersXlsx({ feuilles: feuilles.map((f) => (f.nom === 'tailles' ? { ...f, lignes: f.lignes.map((l, i) => (i === 1 ? [l[0] ?? null, l[1] ?? null, 'XL', 1200, 'haute', 20, null] : l)) } : f)) })
    const corps = { nom: 'budget.xlsx', contenuBase64: Buffer.from(modifie).toString('base64') }
    const apercu = await h.post('previsualiserImportCapacite', corps)
    expect(apercu.statusCode).toBe(200)
    expect(apercu.json().ecarts.map((e: { id: string }) => e.id)).toEqual(['tailles|INI-001|taille', 'tailles|INI-001|charge_jh', 'tailles|INI-001|confiance', 'tailles|INI-001|accompagnement_pct'])
    expect((await h.get('/objets/INI-001')).json().objet.taille).toBe('M')
    const ap = await h.post('appliquerImportCapacite', { ...corps, retenus: ['tailles|INI-001|taille', 'tailles|INI-001|charge_jh'] })
    expect(ap.json()).toMatchObject({ appliques: 2, ecartes: 2, objets: ['INI-001'] })
    expect((await h.get('/objets/INI-001')).json().objet).toMatchObject({ taille: 'XL', chargeJh: 1200, confiance: null })
    const formule = classeurVersXlsx({ feuilles: [{ nom: 'tailles', lignes: [['id', 'taille', 'charge_jh'], ['INI-001', 'M', '=1+1']] }] })
    const f = await h.post('previsualiserImportCapacite', { nom: 'f.xlsx', contenuBase64: Buffer.from(formule).toString('base64') })
    expect(f.json().ecarts.filter((e: { champ: string }) => e.champ === 'charge_jh')).toEqual([])
    expect(f.json().erreurs).toEqual([{ feuille: 'tailles', ligne: 2, code: 'valeur_invalide', champ: 'charge_jh' }])
    expect((await h.post('previsualiserImportCapacite', { nom: 'x.xlsx', contenuBase64: Buffer.from('pas un xlsx').toString('base64') })).statusCode).toBe(422)
    expect((await h.post('previsualiserImportCapacite', corps, 'lecteur')).statusCode).toBe(403)
    expect((await h.post('appliquerImportCapacite', { ...corps, extra: 1 })).statusCode).toBe(400)
    expect((await h.post('exporterCapacite', { portefeuille: 'digital' }, 'lecteur')).statusCode).toBe(200)
    void scn
  })
  it('besoin des équipes transverses et surcharge justifiée', async () => {
    const h = await demarrer(['architecture', 'capacite'])
    const scn = await monter(h)
    await h.post('definirChargeInitiative', { id: 'INI-001', chargeJh: 1000 })
    await h.post('placerLot', { id: scn, lot: 'INI-001-L1', debut: '2027-T1', duree: 2 })
    const s = await h.post('definirSurchargeTransverse', { id: 'INI-001', equipe: 'archi', pourcentage: 50, justification: 'Socle à refondre' })
    expect(s.statusCode).toBe(200)
    expect(s.json().chargeTransverse).toEqual([{ equipe: 'archi', pourcentage: 50, jours: null, justification: 'Socle à refondre' }])
    const t = await h.get(`/capacite/${scn}/transverse`)
    expect(t.statusCode).toBe(200)
    expect(t.json().equipes[0]).toMatchObject({ code: 'archi', capaciteJTrimestre: 110 })
    expect(t.json().surcharges).toHaveLength(1)
    expect(t.json().alertes).toContainEqual({ code: 'complexite_non_validee', initiative: 'INI-001', equipe: null })
    expect((await h.post('retirerSurchargeTransverse', { id: 'INI-001', equipe: 'archi' })).json().chargeTransverse).toEqual([])
    const inactif = await demarrer(['architecture'])
    const s2 = await monter(inactif)
    expect((await inactif.get(`/capacite/${s2}/transverse`)).statusCode).toBe(422)
    expect((await inactif.post('exporterCapacite', { portefeuille: 'digital' })).statusCode).toBe(422)
    expect((await inactif.post('previsualiserImportCapacite', { nom: 'x.xlsx', contenuBase64: 'AA==' })).statusCode).toBe(422)
    expect((await inactif.post('definirSurchargeTransverse', { id: 'INI-001', equipe: 'archi', pourcentage: 5 })).statusCode).toBe(422)
  })
})

describe('API Capacité : vues capacitaires de la planification et de la roadmap (L5-E01b)', () => {
  it('une ligne par squad pour un scénario ; la courbe par portefeuille de la roadmap ; export pptx avec la vue capacitaire', async () => {
    const h = await demarrer(['architecture', 'capacite'])
    const scn = await monter(h)
    await h.post('definirChargeInitiative', { id: 'INI-001', chargeJh: 1000 })
    await h.post('placerLot', { id: scn, lot: 'INI-001-L1', debut: '2027-T1', duree: 4 })
    const s = await h.get(`/capacite/${scn}/squads`, 'lecteur')
    expect(s.statusCode).toBe(200)
    expect(s.json().repartition.lignes.map((l: { code: string }) => l.code)).toEqual(['S1', 'S2'])
    expect(s.json().repartition.lignes[0].blocs[0]).toMatchObject({ cle: 'INI-001-L1', initiative: 'INI-001' })
    expect(s.json().verdict).toMatch(/nominal|etendu|ne_rentre_pas/)
    const r = await h.get(`/capacitaire/roadmap?selection=digital:${scn}`, 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json().bandes[0]).toMatchObject({ portefeuille: 'digital', source: { type: 'scenario', id: scn } })
    expect(r.json().bandes[0].vue.trimestres).toHaveLength(8)
    expect(r.json().transverse.equipes[0]).toMatchObject({ code: 'archi' })
    expect((await h.get(`/capacite/${scn}/squads?annee=abc`)).statusCode).toBe(400)
    expect((await h.get('/capacitaire/roadmap?selection=pas-valide')).statusCode).toBe(400)
    const ex = await h.post('exporterRoadmap', { vues: ['capacitaire'] })
    expect(ex.statusCode).toBe(200)
  })
  it('extension inactive : refus 422 des deux lectures, la vue capacitaire n’est pas exportable (400)', async () => {
    const h = await demarrer(['architecture'])
    const scn = await monter(h)
    expect((await h.get(`/capacite/${scn}/squads`)).statusCode).toBe(422)
    expect((await h.get('/capacitaire/roadmap')).statusCode).toBe(422)
    expect((await h.post('exporterRoadmap', { vues: ['capacitaire'] })).statusCode).toBe(400)
    expect((await h.post('exporterRoadmap', {})).statusCode).toBe(200)
  })
})

describe('API Capacité : extension inactive, aucune trace', () => {
  it('refuse chaque use case (422), n’expose aucun champ de capacité dans les lectures, ni dans les portefeuilles', async () => {
    const actif = await demarrer(['architecture', 'capacite'])
    void actif
    const h = await demarrer(['architecture'])
    const scn = await monter(h)
    for (const [usecase, corps] of [
      ['definirChargeInitiative', { id: 'INI-001', taille: 'M' }], ['definirChargeLot', { lot: 'INI-001-L1', taille: 'M' }],
      ['ajouterSquadScenario', { id: scn, squad: { code: 'D3', debut: '2027-07', fin: '2028-06' } }], ['retirerSquadScenario', { id: scn, code: 'D3' }],
      ['lireCapacite', { scenario: scn }],
    ] as const) {
      const r = await h.post(usecase, corps)
      expect(r.statusCode, usecase).toBe(422)
      expect(r.json(), usecase).toMatchObject({ erreur: { code: 'extension_inactive' } })
    }
    expect((await h.get(`/capacite/${scn}`)).statusCode).toBe(422)
    expect((await h.get('/capacite/parametres')).statusCode).toBe(422)
    expect((await h.post('modifierObjet', { id: 'INI-001', champs: { taille: 'S' } })).statusCode).toBe(422)
    const lectures = [await h.get('/objets/INI-001'), await h.get('/objets?type=initiative'), await h.get('/objets/INI-001/lots'), await h.get(`/scenarios/${scn}`), await h.get('/scenarios'), await h.get('/portefeuilles'), await h.get('/lots')]
    for (const r of lectures) {
      expect(r.statusCode).toBe(200)
      expect(r.body).not.toMatch(/taille|chargeJh|confiance|accompagnement|chargeTransverse|squad|gabarit|enveloppe/i)
    }
    expect((await h.get('/extensions')).json()).toEqual({ actives: ['architecture'] })
  })
})

describe('API Capacité : vue capacitaire au trimestre (UX-E03-F04)', () => {
  it('extensions Capacité et Budget actives : un bloc par portefeuille, sortie validée', async () => {
    const h = await demarrer(['architecture', 'capacite', 'budget'])
    const scn = await monter(h)
    const r = await h.get(`/capacite/vue-trimestre?selection=digital:${scn}`, 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json().portefeuilles[0]).toMatchObject({ portefeuille: 'digital', verdict: 'dans_enveloppe' })
    expect(r.json().fenetre.trimestres).toHaveLength(8)
    expect((await h.get('/capacite/vue-trimestre?annee=12')).statusCode).toBe(400)
  })
  it('extension Capacité ou Budget inactive : 422', async () => {
    expect((await (await demarrer(['architecture'])).get('/capacite/vue-trimestre')).statusCode).toBe(422)
    expect((await (await demarrer(['architecture', 'capacite'])).get('/capacite/vue-trimestre')).statusCode).toBe(422)
  })
})
