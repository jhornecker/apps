import { enRequete } from './requete-commande.ts'
import {
  AssistantFactice, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, JournalIaMemoire, NotificationMemoire, ParametrageNotificationsMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })

const QUALIF = JSON.stringify({ reponses: [{ question: 'enjeu', reponse: 'Distribution', source: 'edb', extrait: 'x' }], contradictions: [] })
const ADR = JSON.stringify({ contexte: 'C', options: 'O', decision: 'D', consequences: 'Q' })

const demarrer = async (assistant?: AssistantFactice) => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const traces = new JournalIaMemoire()
  const serveur: FastifyInstance = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), assistant, traces, rendu: new RenduFactice(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
  })
  const post = (usecase: string, payload: unknown, qui = 'arch') => serveur.inject({ ...enRequete(usecase, payload as object), headers: auth(qui) })
  await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
  return { post, depot, traces }
}
const DOC = { nom: 'edb.md', nature: 'edb', texte: 'Le portail remplace le fax.' }

describe('POST /commandes/qualifierDepuisEdb', () => {
  it('écrit les réponses non validées et trace l\'appel', async () => {
    const { post, depot, traces } = await demarrer(new AssistantFactice([QUALIF]))
    const r = await post('qualifierDepuisEdb', { id: 'INI-001', documents: [DOC] }, 'porteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ degrade: false, appliquees: [{ question: 'enjeu', source: 'edb' }] })
    const ini = await depot.lire('INI-001' as never)
    expect(ini.ok && ini.valeur).toMatchObject({ qualification: { enjeu: { valide: false, source: 'edb' } } })
    expect(traces.traces).toHaveLength(1)
  })

  it('répond « dégradé » sans assistant, sans clé ni écriture', async () => {
    const { post, traces } = await demarrer()
    const r = await post('qualifierDepuisEdb', { id: 'INI-001', documents: [DOC] })
    expect(r.json()).toEqual({ degrade: true, appliquees: [], ignorees: [], contradictions: [] })
    expect(traces.traces).toHaveLength(0)
  })

  it('refuse un lecteur (403), une entrée invalide (400) et un corps trop gros (413)', async () => {
    const { post } = await demarrer(new AssistantFactice([QUALIF]))
    expect((await post('qualifierDepuisEdb', { id: 'INI-001', documents: [DOC] }, 'lecteur')).statusCode).toBe(403)
    for (const corps of [{ id: 'INI-001' }, { id: 'INI-001', documents: [{ ...DOC, nature: 'autre' }] }, { id: 'INI-001', documents: [DOC], extra: 1 }, { id: 'INI-001', documents: Array(6).fill(DOC) }, { id: 'INI-001', documents: [{ ...DOC, texte: 'x'.repeat(200_001) }] }]) {
      expect((await post('qualifierDepuisEdb', corps)).statusCode, JSON.stringify(corps).slice(0, 80)).toBe(400)
    }
    const enorme = await post('qualifierDepuisEdb', { id: 'INI-001', documents: [{ ...DOC, texte: 'x'.repeat(1_000_000) }, { ...DOC, texte: 'x'.repeat(1_000_000) }] })
    expect(enorme.statusCode).toBe(413)
  })
})

describe('POST /commandes/genererBrouillonAdr', () => {
  it('crée un ADR brouillon généré par l\'assistant', async () => {
    const { post } = await demarrer(new AssistantFactice([ADR]))
    const r = await post('genererBrouillonAdr', { initiative: 'INI-001', decideur: 'DSI', bloquant: true })
    expect(r.statusCode).toBe(200)
    expect(Objet.safeParse(r.json().adr).success).toBe(true)
    expect(r.json()).toMatchObject({ degrade: false, adr: { id: 'DEC-001', statut: 'brouillon', generePar: 'assistant' } })
  })

  it('crée le gabarit en mode dégradé et refuse un porteur', async () => {
    const { post } = await demarrer()
    const r = await post('genererBrouillonAdr', { initiative: 'INI-001', decideur: 'DSI', bloquant: false })
    expect(r.json()).toMatchObject({ degrade: true, adr: { statut: 'brouillon', generePar: null } })
    expect((await post('genererBrouillonAdr', { initiative: 'INI-001', decideur: 'DSI', bloquant: false }, 'porteur')).statusCode).toBe(403)
  })
})
