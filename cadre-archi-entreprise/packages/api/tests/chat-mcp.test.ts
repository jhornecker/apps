import { enRequete } from './requete-commande.ts'
import {
  AssistantFactice, ConnaissanceMemoire, DepotConversationsMemoire, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalEnvoisMemoire, JournalIaMemoire, NotificationMemoire,
  AleatoireFixe, ParametrageNotificationsMemoire, ParametragePortefeuillesMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire, type TourScripte, type Utilisateur,
} from '@cadre/application'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { creerServeur } from '../src/index.ts'
import { creerSecretsInternes } from '../src/provenance.ts'
import { catalogueDe } from '../src/catalogue.ts'
import { COMMANDES_JAMAIS_PROPOSEES, commandesProposables, EFFETS_COMMANDES } from '../src/commandes-assistant.ts'

// UX-E18-F07 : l'assistant de Cadre lit par les tools du MCP (provenance assistant), plus par les cas d'usage composés.
const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const auth = (j: string) => ({ authorization: `Bearer ${j}` })

const demarrer = async (tours: readonly TourScripte[], assistantMcp: boolean) => {
  const horloge = new HorlogeFixe()
  const portefeuilles = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5, enveloppeSquads: 3 }], origines: ['metier'] })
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
      portefeuilles, ecrivainPortefeuilles: portefeuilles, ecrivainEquipes: portefeuilles,
    },
  })
  const creer = async (qui: string): Promise<string> => (await serveur.inject({ ...enRequete('creerConversation', {}), headers: auth(qui) })).json<{ id: string }>().id
  const dire = async (qui: string, texte: string, conversation?: string) => serveur.inject({ method: 'POST', url: '/chat/messages', headers: auth(qui), payload: { conversation: conversation ?? await creer(qui), texte } })
  const post = (url: string, qui: string, payload: unknown) => serveur.inject({ ...enRequete(url, payload), headers: auth(qui) })
  const get = (url: string, qui: string) => serveur.inject({ method: 'GET', url, headers: auth(qui) })
  return { assistant, dire, refus, serveur, post, get, creer }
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

describe('l’assistant propose une commande du catalogue (UX-E18-F08)', () => {
  it("carte jouée à blanc, rien d'écrit ; le clic de confirmation écrit avec les droits de l'utilisateur", async () => {
    const a = await demarrer([{ appels: [{ nom: 'proposer_commande', entree: { commande: 'creerInitiative', entree: { titre: 'Portail', categorie: 'evolution' } } }] }, { texte: 'ok' }], true)
    const conv = await a.creer('arch')
    const r = await a.dire('arch', 'Crée une initiative Portail', conv)
    expect(r.statusCode).toBe(200)
    const vue = (await a.get(`/chat/conversations/${conv}`, 'arch')).json<{ propositions: { id: string; jeton: string; statut: string; commande: { commande: string; differences: { nature: string }[] } | null }[] }>()
    const p = vue.propositions[0]
    expect(p?.commande).toMatchObject({ commande: 'creerInitiative', differences: [{ nature: 'creation' }] })
    expect(p?.commande).not.toHaveProperty('entree')
    expect((await a.get('/objets?type=initiative', 'arch')).json()).toHaveLength(0)
    const c = await a.post('/commandes/confirmerCommande', 'arch', { conversation: conv, proposition: p?.id, jeton: p?.jeton })
    expect(c.statusCode).toBe(200)
    expect(c.json()).toMatchObject({ statut: 'executee', commande: { bilan: { statut: 'appliquee' } } })
    expect((await a.get('/objets?type=initiative', 'arch')).json()).toHaveLength(1)
  })

  it("une commande qui écrit hors du dépôt d'objets (équipe) : la proposition n'écrit rien, la carte annonce l'effet, seul le clic écrit", async () => {
    const a = await demarrer([{ appels: [{ nom: 'proposer_commande', entree: { commande: 'creerEquipe', entree: { libelle: 'Equipe Portail' } } }] }, { texte: 'ok' }], true)
    const equipes = async () => JSON.stringify((await a.get('/equipes', 'arch')).json())
    const conv = await a.creer('arch')
    await a.dire('arch', 'Crée une équipe Portail', conv)
    expect(await equipes()).not.toContain('Equipe Portail')
    const p = (await a.get(`/chat/conversations/${conv}`, 'arch')).json<{ propositions: { id: string; jeton: string; commande: { effets: string[] } | null }[] }>().propositions[0]
    expect(p?.commande?.effets).toEqual(['Un réglage sera modifié.'])
    const c = await a.post('/commandes/confirmerCommande', 'arch', { conversation: conv, proposition: p?.id, jeton: p?.jeton })
    expect(c.json()).toMatchObject({ statut: 'executee' })
    expect(await equipes()).toContain('Equipe Portail')
  })

  it('un lecteur ne peut ni proposer ni confirmer', async () => {
    const a = await demarrer([{ appels: [{ nom: 'proposer_commande', entree: { commande: 'creerInitiative', entree: { titre: 'X', categorie: 'evolution' } } }] }, { texte: 'non' }], true)
    const conv = await a.creer('lecteur')
    await a.dire('lecteur', 'Crée', conv)
    const vue = (await a.get(`/chat/conversations/${conv}`, 'lecteur')).json<{ propositions: unknown[] }>()
    expect(vue.propositions).toHaveLength(0)
    expect((await a.post('/commandes/confirmerCommande', 'lecteur', { conversation: conv, proposition: 'PRO-1', jeton: 'x' })).statusCode).toBe(403)
  })

  it("l'outil n'est offert que si l'assistant est branché sur le catalogue", async () => {
    const a = await demarrer([{ texte: 'ok' }], false)
    await a.dire('arch', 'bonjour')
    expect(a.assistant.demandesTours[0]?.outils.map((o) => o.nom)).not.toContain('proposer_commande')
  })

  it("listes figées : jamais de dépôt de fichier, d'administration ni de chat ; les effets nomment des commandes qui existent", async () => {
    const a = await demarrer([], true)
    const noms = new Set(commandesProposables(a.serveur).map((e) => e.operation))
    for (const interdit of COMMANDES_JAMAIS_PROPOSEES) expect(noms.has(interdit), interdit).toBe(false)
    for (const e of catalogueDe(a.serveur)) if (e.domaine === 'chat' && e.nature === 'commande') expect(noms.has(e.operation), e.operation).toBe(false)
    for (const nom of ['creerLot', 'validerLot', 'refuserLot', 'appliquerLot']) expect(noms.has(nom), nom).toBe(false)
    const toutes = new Set(catalogueDe(a.serveur).map((e) => e.operation))
    for (const nom of [...COMMANDES_JAMAIS_PROPOSEES, ...Object.keys(EFFETS_COMMANDES)]) expect(toutes.has(nom), nom).toBe(true)
    expect(noms.size).toBeGreaterThan(100)
    expect(noms.has('modifierObjet')).toBe(true)
  })

  it("l'assistant peut proposer une modulation des trimestres : commande proposable, montants décrits en euros et format du trimestre", async () => {
    const a = await demarrer([], true)
    const e = commandesProposables(a.serveur).find((x) => x.operation === 'modulerTrimestres')
    expect(e).toBeDefined()
    const texte = JSON.stringify(z.toJSONSchema(e?.entree ?? z.never(), { io: 'input', unrepresentable: 'any' }))
    expect(texte).toContain('euros entiers')
    expect(texte).toContain('2027-T2')
    expect(texte).toContain('demanderRallonge')
  })
})
