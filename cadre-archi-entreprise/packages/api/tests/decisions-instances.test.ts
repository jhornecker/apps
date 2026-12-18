import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametragePortefeuillesMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { Extension } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })

const demarrer = async (extensions?: readonly Extension[]) => {
  const horloge = new HorlogeFixe('2026-11-30T10:00:00.000Z')
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(),
      tailleMaxDocument: 1024, preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }], origines: ['metier'] }),
      ...(extensions === undefined ? {} : { extensions }),
    },
  })
  const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
  const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { serveur, post, get }
}

describe('registre des décisions et instances (API)', () => {
  it('crée une décision typée, planifie un comité, soumet : inscrite à la prochaine séance, visible dans l\'agenda', async () => {
    const { post, get } = await demarrer()
    const seance = await post('planifierRevue', { typeInstance: 'comite_portefeuille', portefeuille: 'digital', date: '2026-12-10', dureeMin: 60 })
    expect(seance.json()).toMatchObject({ id: 'INS-01', type: 'instance', typeInstance: 'comite_portefeuille', portefeuille: 'digital' })
    const decision = await post('redigerBrouillonDecision', { typeDecision: 'arbitrage', portefeuille: 'digital', titre: 'Arbitrer', decideur: 'DSI', corps: 'Contexte' })
    expect(decision.statusCode).toBe(200)
    expect(decision.json()).toMatchObject({ id: 'DEC-001', typeDecision: 'arbitrage', statut: 'brouillon' })
    await post('definirOptionsDecision', { decision: 'DEC-001', options: [{ titre: 'Retenir' }, { titre: 'Écarter' }] })
    const soumise = await post('soumettreDecision', { id: 'DEC-001' })
    expect(soumise.json()).toMatchObject({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: 'INS-01' }] })
    const agenda = await get('/agenda?typeInstance=comite_portefeuille', 'lecteur')
    expect(agenda.statusCode).toBe(200)
    expect(agenda.json()).toEqual([{ typeInstance: 'comite_portefeuille', portefeuille: 'digital', prochaine: 'INS-01', seances: [{ id: 'INS-01', titre: 'Comité de portefeuille du 10/12/2026', date: '2026-12-10', statut: 'planifiee', dureeMin: 60, decisions: 1, pleine: false }] }])
    expect((await get('/decisions/DEC-001/alertes', 'lecteur')).json()).toEqual({ alertes: [] })
  })

  it('échéances des instances : les séances des 30 jours après le jour du serveur, avec leurs décisions inscrites', async () => {
    const { post, get } = await demarrer()
    await post('planifierRevue', { typeInstance: 'comite_portefeuille', portefeuille: 'digital', date: '2026-12-10', dureeMin: 60 })
    await post('planifierRevue', { typeInstance: 'comite_dsi', date: '2027-02-10', dureeMin: 60 })
    await post('redigerBrouillonDecision', { typeDecision: 'arbitrage', portefeuille: 'digital', titre: 'Arbitrer', decideur: 'DSI', corps: 'Contexte' })
    await post('definirOptionsDecision', { decision: 'DEC-001', options: [{ titre: 'Retenir' }, { titre: 'Écarter' }] })
    await post('soumettreDecision', { id: 'DEC-001' })
    const r = await get('/agenda/echeances', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({
      aujourdhui: '2026-11-30', jusquau: '2026-12-30', horizonJours: 30,
      seances: [{ id: 'INS-01', titre: 'Comité de portefeuille du 10/12/2026', date: '2026-12-10', statut: 'planifiee', dureeMin: 60, pleine: false, typeInstance: 'comite_portefeuille', portefeuille: 'digital', decisions: [{ id: 'DEC-001', titre: 'Arbitrer', statut: 'soumise' }] }],
    })
    expect((await get('/agenda/echeances', 'inconnu' as never)).statusCode).toBe(401)
  })

  it('une décision soumise sans séance prévue : succès et alerte, jamais de refus', async () => {
    const { post, get } = await demarrer()
    await post('redigerBrouillonDecision', { typeDecision: 'arbitrage', titre: 'Classer', decideur: 'DSI', corps: 'x' })
    await post('definirOptionsDecision', { decision: 'DEC-001', options: [{ titre: 'Retenir' }, { titre: 'Écarter' }] })
    expect((await post('soumettreDecision', { id: 'DEC-001' })).statusCode).toBe(200)
    expect((await get('/decisions/DEC-001/alertes')).json()).toEqual({ alertes: ['aucune_seance_prevue'] })
  })

  it('validations : type inconnu, champ en trop, portefeuille mal formé, rôle insuffisant', async () => {
    const { post, get } = await demarrer()
    expect((await post('redigerBrouillonDecision', { typeDecision: 'avis', titre: 'x', decideur: 'DSI' })).statusCode).toBe(400)
    expect((await post('redigerBrouillonDecision', { titre: 'x', decideur: 'DSI', statut: 'acceptee' })).statusCode).toBe(400)
    expect((await post('redigerBrouillonDecision', { titre: 'x', decideur: 'DSI', portefeuille: '../x' })).statusCode).toBe(400)
    expect((await post('redigerBrouillonDecision', { titre: 'x', decideur: 'DSI' }, 'lecteur')).statusCode).toBe(403)
    expect((await get('/agenda?typeInstance=inconnu')).statusCode).toBe(400)
    expect((await get('/decisions/ADR-1/alertes')).statusCode).toBe(400)
    expect((await get('/decisions/DEC-099/alertes')).statusCode).toBe(404)
    expect((await serveurSansJeton(get)).statusCode).toBe(401)
  })

  it('extension Architecture inactive : ADR et revue d\'architecture refusés (422), le reste fonctionne, extensions exposées', async () => {
    const { post, get } = await demarrer([])
    expect((await get('/extensions', 'lecteur')).json()).toEqual({ actives: [] })
    const adr = await post('redigerBrouillonDecision', { typeDecision: 'adr', titre: 'x', decideur: 'DSI' })
    expect(adr.statusCode).toBe(422)
    expect(adr.json()).toEqual({ erreur: { code: 'extension_inactive', extension: 'architecture' } })
    expect((await post('planifierRevue', { date: '2026-12-03', dureeMin: 60 })).statusCode).toBe(422)
    expect((await post('redigerBrouillonDecision', { typeDecision: 'arbitrage', titre: 'x', decideur: 'DSI' })).statusCode).toBe(200)
    expect((await post('planifierRevue', { typeInstance: 'comite_dsi', date: '2026-12-03', dureeMin: 60 })).statusCode).toBe(200)
    expect((await get('/objets?type=decision')).json().map((l: { id: string }) => l.id)).toEqual(['DEC-001'])
  })

  it('extensions actives par défaut : architecture', async () => {
    const { get } = await demarrer()
    expect((await get('/extensions')).json()).toEqual({ actives: ['architecture'] })
  })
})

const serveurSansJeton = async (get: (url: string, qui?: keyof typeof UTILISATEURS) => Promise<{ statusCode: number }>): Promise<{ statusCode: number }> => get('/agenda', 'inconnu' as never)

describe('« Proposer un arbitrage » (API, L4-E07-F02)', () => {
  it('crée le brouillon d\'arbitrage (corps vide sans assistant) ; validations et rôle', async () => {
    const { post, get } = await demarrer()
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    await post('creerInitiative', { titre: 'ERP', categorie: 'evolution' })
    const r = await post('proposerArbitrage', { nature: 'dependance_non_tenue', initiatives: ['INI-001', 'INI-002'], ecartJours: 30, portefeuille: 'digital' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ corps: 'vide', decision: { id: 'DEC-001', typeDecision: 'arbitrage', statut: 'brouillon', arbitrage: { nature: 'dependance_non_tenue', ecartJours: 30 } } })
    expect(r.json().decision.options.length).toBeGreaterThan(0)
    expect((await get('/objets/DEC-001')).statusCode).toBe(200)
    expect((await post('proposerArbitrage', { nature: 'inconnue', initiatives: ['INI-001', 'INI-002'] })).statusCode).toBe(400)
    expect((await post('proposerArbitrage', { nature: 'adherence_conflit', initiatives: ['INI-001'] })).statusCode).toBe(400)
    expect((await post('proposerArbitrage', { nature: 'adherence_conflit', initiatives: ['INI-001', 'INI-001'] })).statusCode).toBe(400)
    expect((await post('proposerArbitrage', { nature: 'adherence_conflit', initiatives: ['INI-001', 'INI-002'], statut: 'acceptee' })).statusCode).toBe(400)
    expect((await post('proposerArbitrage', { nature: 'adherence_conflit', initiatives: ['INI-001', 'INI-099'] })).statusCode).toBe(404)
    expect((await post('proposerArbitrage', { nature: 'adherence_conflit', initiatives: ['INI-001', 'INI-002'] }, 'lecteur')).statusCode).toBe(403)
  })
})
