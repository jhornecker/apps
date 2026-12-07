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
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      compositions: new DepotDocumentsFigesMemoire(),
      cliches: new DepotDocumentsFigesMemoire(),
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5, enveloppeSquads: 3 }], origines: ['metier'] }),
    },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('validation (L4-E10)', () => {
  it('parcours : porte A proposée, soumise, acceptée avec l\'issue ; avis demandé puis accepté ; onglet Validation relu à tout rôle', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier' })
    expect((await post('planifierPorte', { id: 'INI-001', porte: 'b', prevue: '2027-06-10' })).statusCode).toBe(200)
    expect((await post('renseignerAttendu', { id: 'INI-001', porte: 'b', code: 'hld', statut: 'partiel', note: 'v0.6' })).statusCode).toBe(200)
    const porte = await post('proposerPorte', { id: 'INI-001', porte: 'a', issue: 'go' })
    expect(porte.json()).toMatchObject({ id: 'DEC-001', typeDecision: 'porte', statut: 'brouillon', liens: [{ type: 'franchit', cible: 'INI-001', porte: 'a', issue: 'go' }] })
    expect((await post('soumettreDecision', { id: 'DEC-001' })).statusCode).toBe(200)
    expect((await post('deciderAdr', { id: 'DEC-001', issue: 'accepte', motif: 'Attendus suffisants' }, 'decideur')).statusCode).toBe(200)
    const avis = await post('demanderAvisArchitecture', { id: 'INI-001' })
    expect(avis.json()).toMatchObject({ id: 'DEC-002', typeDecision: 'avis_architecture', statut: 'soumise' })
    const sans = await post('deciderAdr', { id: 'DEC-002', issue: 'accepte', motif: 'Revue' }, 'decideur')
    expect(sans.statusCode).toBe(400)
    expect((await post('deciderAdr', { id: 'DEC-002', issue: 'accepte', motif: 'Revue', avis: 'favorable' }, 'decideur')).statusCode).toBe(200)
    const v = (await get('/objets/INI-001/validation', 'lecteur'))
    expect(v.statusCode).toBe(200)
    expect(v.json()).toMatchObject({
      initiative: 'INI-001', validation: 'avant_projet', modifiable: false, maturiteChiffrage: 'macro',
      portes: [{ code: 'a', etat: 'franchie', issue: 'go', decision: 'DEC-001' }, { code: 'b', etat: 'prevue', avis: { decision: 'DEC-002', avis: 'favorable' } }],
    })
    expect(v.json().alertes.map((a: { code: string }) => a.code)).not.toContain('porte_b_sans_avis')
  })

  it('complexité : sans assistant, mode dégradé ; validation humaine', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    expect((await post('proposerComplexite', { id: 'INI-001' })).json()).toEqual({ propose: null, justification: null, mode: 'indisponible' })
    expect((await post('validerComplexite', { id: 'INI-001', complexite: 'complexe' })).json()).toMatchObject({ complexite: 'complexe', complexiteValidePar: 'a.durand' })
    expect((await get('/objets/INI-001/validation')).json().complexite).toMatchObject({ valeur: 'complexe', choix: ['simple', 'moyenne', 'complexe'] })
  })

  it('dossier de porte : pptx joint à l\'initiative en brouillon (mode dégradé sans assistant), version suivante à chaque appel', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier' })
    const r = await post('preparerDossierPorte', { initiative: 'INI-001', porte: 'b' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ degrade: true, version: 1, piece: { nom: 'dossier-porte-INI-001-b-v1.pptx' } })
    expect((await post('preparerDossierPorte', { initiative: 'INI-001', porte: 'b' })).json()).toMatchObject({ version: 2 })
    expect((await post('preparerDossierPorte', { initiative: 'INI-001', porte: 'c' })).statusCode).toBe(400)
    expect((await post('preparerDossierPorte', { initiative: 'INI-001', porte: 'a' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('preparerDossierPorte', { initiative: 'INI-099', porte: 'a' })).statusCode).toBe(404)
    expect((await serveur.inject({ method: 'POST', url: '/commandes/preparerDossierPorte', payload: { initiative: 'INI-001', porte: 'a' } })).statusCode).toBe(401)
  })

  it('refuse les entrées invalides (400), les rôles (403), l\'absent (404) et l\'anonyme (401)', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    expect((await post('planifierPorte', { id: 'INI-001', porte: 'c' })).statusCode).toBe(400)
    expect((await post('planifierPorte', { id: 'INI-001', porte: 'a', prevue: '30/02/2027' })).statusCode).toBe(400)
    expect((await post('proposerPorte', { id: 'INI-001', porte: 'a', issue: 'peut_etre' })).statusCode).toBe(400)
    expect((await post('proposerPorte', { id: 'INI-001', porte: 'a', inconnu: 1 })).statusCode).toBe(400)
    expect((await post('proposerPorte', { id: 'INI-001', porte: 'a' }, 'porteur')).statusCode).toBe(403)
    expect((await post('proposerPorte', { id: 'INI-001', porte: 'a' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('proposerPorte', { id: 'INI-099', porte: 'a' })).statusCode).toBe(404)
    expect((await post('validerComplexite', { id: 'INI-001', complexite: 'Complexe!' })).statusCode).toBe(400)
    expect((await get('/objets/INI-099/validation')).statusCode).toBe(404)
    expect((await get('/objets/ADR-001/validation')).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/objets/INI-001/validation' })).statusCode).toBe(401)
    expect((await serveur.inject({ method: 'POST', url: '/commandes/proposerPorte', payload: { id: 'INI-001', porte: 'a' } })).statusCode).toBe(401)
  })
})

describe('on n\'engage pas sans valeur (UX-E08-F02, RG-VPB-06)', () => {
  it('porte B en go sans valeur : proposition refusée (422), acceptation annoncée refusée puis refusée ; notée, acceptée', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier' })
    const refus = await post('proposerPorte', { id: 'INI-001', porte: 'b', issue: 'go' })
    expect(refus.json()).toMatchObject({ erreur: { code: 'validation', detail: 'valeur_non_declaree' } })
    expect((await post('proposerPorte', { id: 'INI-001', porte: 'b' })).json()).toMatchObject({ id: 'DEC-001' })
    expect((await post('soumettreDecision', { id: 'DEC-001' })).statusCode).toBe(200)
    // Issue fixée à l'acceptation : refusée sans valeur.
    expect((await post('deciderAdr', { id: 'DEC-001', issue: 'accepte', motif: 'Go', issuePorte: 'go' }, 'decideur')).json()).toMatchObject({ erreur: { detail: 'valeur_non_declaree' } })
    // Décision de porte B proposée en go une fois la valeur déclarée, puis la valeur effacée : l'écran de décision l'annonce.
    expect((await post('noterValeur', { id: 'INI-001', valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5 })).statusCode).toBe(200)
    expect((await post('deciderAdr', { id: 'DEC-001', issue: 'refuse', motif: 'Remplacée' }, 'decideur')).statusCode).toBe(200)
    expect((await post('proposerPorte', { id: 'INI-001', porte: 'b', issue: 'go' })).json()).toMatchObject({ id: 'DEC-002' })
    expect((await post('soumettreDecision', { id: 'DEC-002' })).statusCode).toBe(200)
    const permis = (await get('/objets/DEC-002/decision/gestes', 'decideur')).json() as { issues: { issue: string; geste: { permis: boolean } }[] }
    expect(permis.issues.every((i) => i.geste.permis)).toBe(true)
    expect((await post('noterValeur', { id: 'INI-001', urgence: null })).statusCode).toBe(200)
    const gestes = await get('/objets/DEC-002/decision/gestes', 'decideur')
    expect(gestes.json()).toEqual({ issues: [
      { issue: 'accepte', geste: { permis: false, raison: 'valeur_non_declaree' } },
      { issue: 'refuse', geste: { permis: true, raison: null } },
      { issue: 'reporte', geste: { permis: true, raison: null } },
      { issue: 'complement_demande', geste: { permis: true, raison: null } },
    ] })
    expect((await get('/objets/DEC-002/decision/gestes', 'lecteur')).json().issues[0]).toEqual({ issue: 'accepte', geste: { permis: false, raison: 'role' } })
    expect((await post('deciderAdr', { id: 'DEC-002', issue: 'accepte', motif: 'Go' }, 'decideur')).json()).toMatchObject({ erreur: { detail: 'valeur_non_declaree' } })
    expect((await post('noterValeur', { id: 'INI-001', urgence: 3 })).statusCode).toBe(200)
    expect((await post('deciderAdr', { id: 'DEC-002', issue: 'accepte', motif: 'Go' }, 'decideur')).statusCode).toBe(200)
  })
})
