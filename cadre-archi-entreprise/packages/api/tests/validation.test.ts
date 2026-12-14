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
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      cliches: new DepotDocumentsFigesMemoire(),
      portefeuilles: new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5, enveloppeSquads: 3 }], origines: ['metier'] }),
    },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
const envoyer = (url: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'POST', url, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('validation (L4-E10, UX-E21)', () => {
  it('parcours : porte A préparée, décision proposée, soumise puis rendue ; onglet Validation relu à tout rôle, avec les revues', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier' })
    expect((await envoyer('/initiatives/INI-001/reviews', { type: 'a' })).statusCode).toBe(200)
    const porte = await envoyer('/initiatives/INI-001/reviews/INI-001-E1/propose-decision', { issue: 'go' })
    expect(porte.json()).toMatchObject({ id: 'DEC-001', typeDecision: 'porte', statut: 'brouillon', liens: [{ type: 'franchit', cible: 'INI-001', revue: 'INI-001-E1', issue: 'go' }] })
    expect(porte.json().decideur).toBeNull()
    expect((await post('soumettreDecision', { id: 'DEC-001' })).statusCode).toBe(200)
    expect((await envoyer('/decisions/committee/DEC-001/render', { optionRetenue: 'O1', choix: 'valide' }, 'decideur')).statusCode).toBe(200)
    const v = await get('/objets/INI-001/validation', 'lecteur')
    expect(v.statusCode).toBe(200)
    expect(v.json()).toMatchObject({
      initiative: 'INI-001', validation: 'avant_projet', modifiable: false, maturite: 'indicative',
      revues: [{ id: 'INI-001-E1', type: 'a', etat: 'franchie', issue: 'go', decision: { id: 'DEC-001' } }], situation: { code: 'avant_projet', nombreRevues: 1 },
    })
    expect(v.json()).not.toHaveProperty('portes')
    expect(v.json()).not.toHaveProperty('maturiteChiffrage')
  })

  it('complexité : sans assistant, mode dégradé ; validation humaine', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    expect((await post('proposerComplexite', { id: 'INI-001' })).json()).toEqual({ propose: null, justification: null, mode: 'indisponible' })
    expect((await post('validerComplexite', { id: 'INI-001', complexite: 'complexe' })).json()).toMatchObject({ complexite: 'complexe', complexiteValidePar: 'a.durand' })
    expect((await get('/objets/INI-001/validation')).json().complexite).toMatchObject({ valeur: 'complexe', choix: ['simple', 'moyenne', 'complexe'] })
  })

  it('dossier d\'une revue : pptx joint à l\'initiative (deck de la porte B, mode dégradé sans assistant), version suivante à chaque appel', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier' })
    await envoyer('/initiatives/INI-001/reviews', { type: 'b' })
    const r = await envoyer('/initiatives/INI-001/reviews/INI-001-E1/prepare-file', {})
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ degrade: true, version: 1, piece: { nom: 'dossier-porte-INI-001-b-v1.pptx' } })
    expect((await envoyer('/initiatives/INI-001/reviews/INI-001-E1/prepare-file', {})).json()).toMatchObject({ version: 2 })
    expect((await envoyer('/initiatives/INI-001/reviews/INI-001-E1/prepare-file', {}, 'lecteur')).statusCode).toBe(403)
    expect((await envoyer('/initiatives/INI-001/reviews/INI-001-E9/prepare-file', {})).statusCode).toBe(404)
    expect((await envoyer('/initiatives/INI-001/reviews/pas-une-revue/prepare-file', {})).statusCode).toBe(400)
    expect((await envoyer('/initiatives/INI-002/reviews/INI-001-E1/prepare-file', {})).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'POST', url: '/initiatives/INI-001/reviews/INI-001-E1/prepare-file', payload: {} })).statusCode).toBe(401)
    // Les anciennes routes de porte n'existent plus, sans alias.
    expect((await post('/commandes/preparerDossierPorte', { initiative: 'INI-001', porte: 'b' })).statusCode).toBe(404)
    expect((await post('/commandes/proposerPorte', { id: 'INI-001', porte: 'a' })).statusCode).toBe(404)
  })

  it('refuse les entrées invalides (400), les rôles (403), l\'absent (404) et l\'anonyme (401)', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    expect((await post('validerComplexite', { id: 'INI-001', complexite: 'Complexe!' })).statusCode).toBe(400)
    expect((await envoyer('/initiatives/INI-001/reviews', { type: 'a' }, 'lecteur')).statusCode).toBe(403)
    expect((await envoyer('/initiatives/INI-099/reviews', { type: 'a' })).statusCode).toBe(404)
    expect((await get('/objets/INI-099/validation')).statusCode).toBe(404)
    expect((await get('/objets/ADR-001/validation')).statusCode).toBe(400)
    expect((await serveur.inject({ method: 'GET', url: '/objets/INI-001/validation' })).statusCode).toBe(401)
  })
})

describe('on n\'engage pas sans valeur (UX-E08-F02, RG-VPB-06)', () => {
  it('porte B en go sans valeur : proposition refusée (422) ; la revue annonce le go refusé ; notée, le chiffre manque ; l’ajournement reste libre', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution', portefeuille: 'digital', origine: 'metier' })
    await envoyer('/initiatives/INI-001/reviews', { type: 'b' })
    const refus = await envoyer('/initiatives/INI-001/reviews/INI-001-E1/propose-decision', { issue: 'go' })
    expect(refus.json()).toMatchObject({ erreur: { code: 'revue_refusee', raison: 'valeur_non_declaree' } })
    const revue = (await get('/initiatives/INI-001/reviews')).json().revues[0]
    expect(revue.gestes.issuesProposables.find((i: { issue: string }) => i.issue === 'go').geste).toEqual({ permis: false, raison: 'valeur_non_declaree' })
    expect(revue.gestes.issuesProposables.find((i: { issue: string }) => i.issue === 'ajourne').geste.permis).toBe(true)
    // Valeur déclarée : le refus de la valeur disparaît, le suivant (le chiffre, RG-REV-26) prend le relais ; l'ajournement reste libre.
    expect((await post('noterValeur', { id: 'INI-001', valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5 })).statusCode).toBe(200)
    expect((await envoyer('/initiatives/INI-001/reviews/INI-001-E1/propose-decision', { issue: 'go' })).json()).toMatchObject({ erreur: { raison: 'chiffre_manquant' } })
    expect((await envoyer('/initiatives/INI-001/reviews/INI-001-E1/propose-decision', { issue: 'ajourne' })).json()).toMatchObject({ id: 'DEC-001' })
    expect((await post('soumettreDecision', { id: 'DEC-001' })).statusCode).toBe(200)
    expect((await envoyer('/decisions/committee/DEC-001/render', { optionRetenue: 'O1', choix: 'refuse', motif: 'Ajournée faute de valeur déclarée.' }, 'decideur')).statusCode).toBe(200)
  })
})
