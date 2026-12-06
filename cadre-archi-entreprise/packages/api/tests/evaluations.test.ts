import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, JournalEnvoisMemoire,
  NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// Note d'architecture et évaluation datée (UX-E10-L3) : une route par use case, entrées strictes, sorties validées. Données fictives.
const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }
const GRAPHE = {
  elements: [{ cle: 'u', type: 'acteur', nom: 'Gestionnaire' }, { cle: 'front', type: 'conteneur', nom: 'Front' }, { cle: 'api', type: 'conteneur', nom: 'API' }],
  echanges: [{ cle: 'e1', de: 'u', vers: 'front', mode: 'utilisation', libelle: 'Saisit' }, { cle: 'e2', de: 'front', vers: 'api', mode: 'api_synchrone', libelle: 'Appelle' }],
}

let serveur: FastifyInstance

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  for (const o of [
    Objet.parse({ ...communs, id: 'APP-001', type: 'application', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', titre: 'Gestion des contrats' }),
    Objet.parse({ ...communs, id: 'REG-INT-01', type: 'regle', statut: 'active', famille: 'integration', niveau: 'principe', force: 'obligatoire', verification: 'flux', critere: 'API', origine: 'architecte', titre: 'Échanges par API' }),
  ]) {
    await depot.ecrire(o, 'a.durand')
    await index.indexer(o)
  }
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('routes de la note d\'architecture (UX-E10-F06)', () => {
  it('noter, évaluer les familles, lire les trois niveaux ; entrées strictes, rôle', async () => {
    expect((await post('noterArchitecture', { id: 'APP-001', note: 4, commentaire: 'Socle sain' })).json()).toMatchObject({ architecture: { noteArchitecte: { note: 4 } } })
    expect((await post('noterArchitecture', { id: 'APP-001', note: 4, inconnu: 1 })).statusCode).toBe(400)
    expect((await post('noterArchitecture', { id: 'APP-001', note: 2 }, 'lecteur')).statusCode).toBe(403)
    expect((await post('evaluerFamilles', { id: 'APP-001', avis: [{ cible: 'integration', avis: 'ecart_majeur' }, { cible: 'REG-INT-01', avis: 'conforme' }] })).statusCode).toBe(200)
    expect((await post('evaluerFamilles', { id: 'APP-001', avis: [{ cible: 'api', avis: 'conforme' }] })).statusCode).toBe(400)
    const lue = await get('/applications/APP-001/architecture', 'lecteur')
    expect(lue.statusCode).toBe(200)
    expect(lue.json()).toMatchObject({ application: 'APP-001', note: 3, niveau: 'familles', architecte: { note: 4 }, evaluation: null })
    expect((await get('/applications/APP-001/notation')).json()).toMatchObject({ sante: { proposition: { note: 3 } } })
  })
})

describe('routes de l\'évaluation d\'architecture (UX-E10-F07)', () => {
  it('parcours : lancer, graphe, valider, verdict, NC, ADR, valider ; lectures et pptx', async () => {
    expect((await post('lancerEvaluation', { application: 'APP-001' })).json()).toMatchObject({ id: 'EVA-001', statut: 'brouillon' })
    expect((await post('lancerEvaluation', { application: 'APP-001' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('modifierGraphe', { id: 'EVA-001', graphe: { ...GRAPHE, autre: 1 } })).statusCode).toBe(400)
    expect((await post('importerGrapheMarkdown', { id: 'EVA-001', markdown: `\`\`\`json\n${JSON.stringify(GRAPHE)}\n\`\`\`` })).statusCode).toBe(200)
    expect((await post('validerGraphe', { id: 'EVA-001' })).json()).toMatchObject({ grapheValideLe: '2026-11-29' })
    expect((await post('modifierGraphe', { id: 'EVA-001', graphe: GRAPHE })).json()).toMatchObject({ erreur: { detail: 'graphe_valide' } })
    expect((await post('enregistrerVerdict', { id: 'EVA-001', regle: 'REG-INT-01', statut: 'ecart', gravite: 'majeure', appui: 'e2', preuve: { source: 'Dossier' } })).statusCode).toBe(200)
    const nc = await post('creerNcDepuisEvaluation', { id: 'EVA-001' })
    expect(nc.json()).toMatchObject({ nc: [{ id: 'NC-001', source: 'evaluation' }], evaluation: { verdicts: [{ nc: 'NC-001' }] } })
    expect((await post('redigerAdrEvaluation', { id: 'EVA-001', decideur: 'DSI' })).json()).toMatchObject({ statut: 'brouillon', liens: [{ type: 'cite', cible: 'EVA-001' }] })
    expect((await post('validerEvaluation', { id: 'EVA-001' })).json()).toMatchObject({ statut: 'validee' })
    const lue = await get('/evaluations/EVA-001', 'lecteur')
    expect(lue.statusCode).toBe(200)
    expect(lue.json()).toMatchObject({ etape: 'validee', compteurs: { ecarts: 1 }, decision: { statut: 'brouillon' } })
    expect((await get('/evaluations/EVA-404')).statusCode).toBe(404)
    expect((await get('/applications/APP-001/evaluations')).json()).toMatchObject([{ id: 'EVA-001', statut: 'validee' }])
    expect((await get('/applications/APP-001/architecture')).json()).toMatchObject({ niveau: 'regles', note: 1, regles: { comptees: 1 } })
    const pptx = await post('telechargerSchemaEvaluation', { id: 'EVA-001', niveau: 'c2' }, 'lecteur')
    expect(pptx.json()).toMatchObject({ nom: 'EVA-001-C2.pptx', contenuBase64: expect.any(String) })
    expect((await post('telechargerSchemaEvaluation', { id: 'EVA-001', niveau: 'c3' })).statusCode).toBe(400)
  })
})
