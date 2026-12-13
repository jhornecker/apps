import {
  AssistantFactice, ConnaissanceMemoire, DepotConversationsMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, JournalIaMemoire, NotificationMemoire,
  AleatoireFixe, ParametrageNotificationsMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type TourScripte, type Utilisateur,
} from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'
import { creerSecretsInternes } from '../src/provenance.ts'

// UX-E18-F07 : l'assistant de Cadre lit par les tools du MCP (provenance assistant), plus par les cas d'usage composés.
const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })

const demarrer = async (tours: readonly TourScripte[], assistantMcp: boolean) => {
  const horloge = new HorlogeFixe()
  const assistant = new AssistantFactice([], true, tours)
  const refus: { provenance: string }[] = []
  const serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    secretsInternes: creerSecretsInternes(),
    assistantMcp,
    refusProvenance: (e) => { refus.push(e) },
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(),
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(), assistant, traces: new JournalIaMemoire(), rendu: new RenduFactice(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
      conversationnel: assistant, conversations: new DepotConversationsMemoire(), connaissance: new ConnaissanceMemoire(), aleatoire: new AleatoireFixe(),
    },
  })
  const creer = async (qui: string): Promise<string> => (await serveur.inject({ method: 'POST', url: '/commandes/creerConversation', headers: auth(qui), payload: {} })).json<{ id: string }>().id
  const dire = async (qui: string, texte: string) => serveur.inject({ method: 'POST', url: '/chat/messages', headers: auth(qui), payload: { conversation: await creer(qui), texte } })
  return { assistant, dire, refus }
}

const evenements = (corps: string): { type: string; [k: string]: unknown }[] =>
  corps.split('\n\n').filter((b) => b.startsWith('event:')).map((b) => JSON.parse(b.split('\n')[1]?.slice(6) ?? '{}') as { type: string })

describe('assistant branché sur le MCP (UX-E18-F07)', () => {
  it('le modèle reçoit les tools du MCP, et un appel de lecture passe par la route (résultat délimité)', async () => {
    const a = await demarrer([{ appels: [{ nom: 'rechercher', entree: { texte: 'crm' } }] }, { texte: 'Rien trouvé.' }], true)
    const r = await a.dire('arch', 'Qui porte le CRM ?')
    expect(r.statusCode).toBe(200)
    const outils = a.assistant.demandesTours[0]?.outils.map((o) => o.nom) ?? []
    expect(outils).toEqual(expect.arrayContaining(['rechercher', 'chercher_operation', 'appeler_operation']))
    expect(outils).not.toContain('lire_fiche')
    const resultats = a.assistant.demandesTours[1]?.messages.flatMap((m) => (m.role === 'outils' ? m.resultats : [])) ?? []
    expect(resultats[0]?.contenu).toContain('resultat_rechercher')
    expect(resultats[0]?.contenu).toContain('[]')
    expect(resultats[0]?.erreur).toBe(false)
    expect(evenements(r.body).at(-1)).toEqual({ type: 'fin', degrade: false })
  })

  it('l’assistant ne peut pas appeler une commande par appeler_operation : même refus qu’une opération inconnue', async () => {
    const a = await demarrer([{ appels: [{ nom: 'appeler_operation', entree: { operation: 'creerEquipe' } }] }, { texte: 'Impossible.' }], true)
    await a.dire('lecteur', 'Crée une équipe')
    const resultats = a.assistant.demandesTours[1]?.messages.flatMap((m) => (m.role === 'outils' ? m.resultats : [])) ?? []
    expect(resultats[0]?.erreur).toBe(true)
    expect(resultats[0]?.contenu).toContain('operation_inconnue')
  })

  it('réglage éteint : le registre historique reste en place (13 outils de lecture)', async () => {
    const a = await demarrer([{ texte: 'ok' }], false)
    await a.dire('arch', 'bonjour')
    const outils = a.assistant.demandesTours[0]?.outils.map((o) => o.nom) ?? []
    expect(outils).toContain('lire_fiche')
    expect(outils).not.toContain('appeler_operation')
  })
})
