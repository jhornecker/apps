import { enRequete } from './requete-commande.ts'
import {
  AssistantFactice, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, JournalIaMemoire, NotificationMemoire, ParametrageNotificationsMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type Utilisateur,
} from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { Objet } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
}
const auth = (j: string) => ({ authorization: `Bearer ${j}` })
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }

const demarrer = async (assistant?: AssistantFactice) => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  const regle = Objet.parse({ ...communs, id: 'REG-SAAS-02', type: 'regle', statut: 'active', famille: 'saas', niveau: 'standard_technique', force: 'obligatoire', verification: 'entretien', critere: 'c', origine: 'architecte', titre: 'Réversibilité' })
  const ini = Objet.parse({ ...communs, id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'Portail', liens: [{ type: 'evaluee_sur', cible: 'REG-SAAS-02', evaluation: 'ecart' }] })
  const adr = Objet.parse({ ...communs, id: 'ADR-010', type: 'decision', typeDecision: 'adr', statut: 'acceptee', decideur: 'DSI', dateDecision: '2026-06-01', titre: 'Réversibilité imposée', liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }] })
  for (const o of [regle, ini, adr]) {
    await depot.ecrire(o, 'x')
    await index.indexer(o)
  }
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: {
      depot, assistant, traces: new JournalIaMemoire(), index, horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), rendu: new RenduFactice(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
  })
  return {
    get: (url: string, qui = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) }),
    post: (payload: unknown, qui = 'arch') => serveur.inject({ ...enRequete('proposerDecisionsComparables', payload), headers: auth(qui) }),
  }
}

describe('jurisprudence (API)', () => {
  it('lit la jurisprudence d\'une règle, ouverte au lecteur ; ID invalide et type refusé', async () => {
    const d = await demarrer()
    const r = await d.get('/jurisprudence/REG-SAAS-02', 'lecteur')
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ cible: { type: 'regle' }, regles: [{ total: 1, decisions: [{ adr: 'ADR-010', relation: 'modifie', statut: 'acceptee' }] }] })
    expect((await d.get('/jurisprudence/INI-001')).json().comparables).toMatchObject([{ adr: 'ADR-010', score: 4 }])
    expect((await d.get('/jurisprudence/n-importe-quoi')).statusCode).toBe(400)
    expect((await d.get('/jurisprudence/APP-001')).statusCode).toBe(400)
    expect((await d.get('/jurisprudence/REG-ZZ-99')).statusCode).toBe(404)
  })

  it('propose avec l\'assistant : architecte seulement, mode dégradé sans assistant, corps strict', async () => {
    const d = await demarrer(new AssistantFactice([JSON.stringify({ comparables: [{ adr: 'ADR-010', motif: 'Même règle.' }] })]))
    expect((await d.post({ initiative: 'INI-001' }, 'lecteur')).statusCode).toBe(403)
    expect((await d.post({ initiative: 'INI-001', autre: 1 })).statusCode).toBe(400)
    const r = await d.post({ initiative: 'INI-001' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ degrade: false, propositions: [{ adr: 'ADR-010', motif: 'Même règle.' }] })
    const sans = await demarrer()
    expect((await sans.post({ initiative: 'INI-001' })).json()).toEqual({ degrade: true, propositions: [] })
  })
})
