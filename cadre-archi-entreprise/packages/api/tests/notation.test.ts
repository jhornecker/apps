import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, ParametrageNotationMemoire,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

// Notation des applications (UX-E10-L1) : une route par use case, entrées strictes, sorties validées. Données fictives.
const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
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
      seuilsNotation: new ParametrageNotationMemoire(),
    },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ method: 'POST', url: `/commandes/${usecase}`, headers: auth(qui), payload: corps as object })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('routes de la notation', () => {
  it('critères, note retenue, lecture, revue', async () => {
    expect((await post('mettreAJourApplication', { id: 'APP-001', titre: 'Portail distributeurs', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute' })).statusCode).toBe(200)
    const c = await post('renseignerCriteres', { id: 'APP-001', criteres: { dette: 'faible', completude: 'partielle' }, nombreUtilisateurs: 1400 })
    expect(c.statusCode).toBe(200)
    expect(c.json()).toMatchObject({ criteres: { dette: { valeur: 'faible', provenance: 'saisi' } }, nombreUtilisateurs: { valeur: 1400 } })
    expect((await post('renseignerCriteres', { id: 'APP-001', criteres: { dette: 'enorme' } })).statusCode).toBe(400)
    expect((await post('renseignerCriteres', { id: 'APP-001', autre: 1 })).statusCode).toBe(400)

    const r = await post('retenirNotes', { id: 'APP-001', sante: { mode: 'forcee', note: 4, motif: 'Socle à jour' }, adequation: { mode: 'proposee' } })
    expect(r.statusCode).toBe(200)
    expect((await post('retenirNotes', { id: 'APP-001', sante: { mode: 'proposee' }, adequation: { mode: 'manuelle', note: 2 } })).json()).toMatchObject({ erreur: { detail: 'note_proposee_presente' } })

    const n = await get('/applications/APP-001/notation', 'lecteur')
    expect(n.statusCode).toBe(200)
    expect(n.json()).toMatchObject({ sante: { retenue: 4, mode: 'forcee', proposition: { note: 5 } }, adequation: { retenue: 3 }, time: { propose: 'invest' }, prioriteRefonte: 'haute', revue: { statut: 'a_jour' } })
    expect((await post('marquerNotationRevue', { id: 'APP-001' })).statusCode).toBe(200)
    expect((await post('marquerNotationRevue', { id: 'APP-001' }, 'lecteur')).statusCode).toBe(403)
    expect((await get('/applications/INI-001/notation')).statusCode).toBe(400)
  })

  it('seuils : lecture ouverte, modification par l\'architecte, entrée stricte', async () => {
    expect((await get('/parametrage/notation', 'lecteur')).json()).toMatchObject({ source: 'defaut', seuils: { delaiRevueMois: 12 } })
    const m = await post('modifierSeuilsNotation', { seuils: { horizonFinSupportMois: 3 }, motif: 'Essai' })
    expect(m.statusCode).toBe(200)
    expect(m.json()).toMatchObject({ source: 'fichier', seuils: { horizonFinSupportMois: 3 }, modifications: [{ par: 'a.durand', motif: 'Essai' }] })
    expect((await post('modifierSeuilsNotation', { seuils: { inconnu: 1 } })).statusCode).toBe(400)
    expect((await post('modifierSeuilsNotation', { seuils: {} }, 'lecteur')).statusCode).toBe(403)
  })
})

describe('routes des écrans de la notation (UX-E10-L4)', () => {
  it('parc, carte, onglet, aperçu, synthèse : sorties validées, entrées refusées', async () => {
    await post('mettreAJourApplication', { id: 'APP-001', titre: 'Portail distributeurs', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute' })
    await post('renseignerCriteres', { id: 'APP-001', criteres: { dette: 'faible', completude: 'partielle' }, nombreUtilisateurs: 1400 })
    await post('retenirNotes', { id: 'APP-001', sante: { mode: 'proposee' }, adequation: { mode: 'proposee' } })
    const parc = await get('/notation/parc?tri=utilisateurs&sens=desc', 'lecteur')
    expect(parc.statusCode).toBe(200)
    expect(parc.json()).toMatchObject({ compteurs: { applications: 1, placees: 1 }, lignes: [{ application: 'APP-001', modifiable: false, prioriteRefonte: 'haute' }] })
    expect((await get('/notation/parc?tri=rien')).statusCode).toBe(400)
    const carte = await get('/notation/carte-time?criticite=haute')
    expect(carte.json()).toMatchObject({ points: [{ application: 'APP-001', sante: 5, adequation: 3, propose: 'invest' }] })
    expect((await get('/applications/APP-001/notation/onglet')).json()).toMatchObject({ choix: { sante: 'proposee' }, gestes: { noter: { permis: true } } })
    const apercu = await get('/applications/APP-001/notation/apercu?dette=forte&sante=proposee&familles=securite:conforme')
    expect(apercu.statusCode).toBe(200)
    expect(apercu.json()).toMatchObject({ sante: { proposition: { note: 2, plafonnee: true }, choix: { mode: 'proposee', note: 2 } }, architecture: { note: 5, niveau: 'familles' } })
    expect((await get('/applications/APP-001/notation/apercu?dette=enorme')).statusCode).toBe(400)
    expect((await get('/applications/APP-001/notation/synthese', 'lecteur')).json()).toMatchObject({ decisionTime: null, noter: { permis: false, raison: 'role' } })
  })

  it('noterApplication : toute la saisie de l\'onglet en une écriture ; entrée stricte ; architecte', async () => {
    await post('mettreAJourApplication', { id: 'APP-001', titre: 'Portail distributeurs', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute' })
    const r = await post('noterApplication', {
      id: 'APP-001', criticite: 'moyenne', nombreUtilisateurs: 900, criteres: { dette: 'forte' }, architecte: 3, familles: [{ cible: 'securite', avis: 'conforme' }],
      sante: { choix: 'proposee', motif: null }, adequation: { choix: null },
    })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ criticite: 'moyenne', santeTechnique: 2, retenueSante: { mode: 'proposee' } })
    expect((await post('noterApplication', { id: 'APP-001', sante: { choix: '9' } })).statusCode).toBe(400)
    expect((await post('noterApplication', { id: 'APP-001', autre: 1 })).statusCode).toBe(400)
    expect((await post('noterApplication', { id: 'APP-001', criticite: 'basse' }, 'lecteur')).statusCode).toBe(403)
  })

  it('onglets d\'adéquation : avis obligatoire, entrée stricte, réservé à l\'architecte (UX-E19)', async () => {
    await post('mettreAJourApplication', { id: 'APP-001', titre: 'Portail distributeurs', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute' })
    const f = await post('noterAdequationFonctionnelle', { id: 'APP-001', avis: 'Couvre le besoin.', criteres: { completude: 'complete' }, retenue: { choix: 'proposee', motif: null } })
    expect(f.statusCode).toBe(200)
    expect(f.json()).toMatchObject({ avisFonctionnel: { texte: 'Couvre le besoin.' }, revueFonctionnelLe: expect.any(String) })
    const t = await post('noterAdequationTechnique', { id: 'APP-001', avis: 'À surveiller.', criteres: { dette: 'forte' }, familles: [{ famille: 'donnees', niveau: 'non_conforme', motif: null }], globale: { note: 2, motif: null } })
    expect(t.statusCode).toBe(200)
    expect(t.json()).toMatchObject({ avisTechnique: { texte: 'À surveiller.' }, conformite: { globale: { note: 2 }, familles: [{ famille: 'donnees', niveau: 'non_conforme' }] } })
    expect((await post('noterAdequationTechnique', { id: 'APP-001', avis: '' })).statusCode).toBe(400)
    expect((await post('noterAdequationTechnique', { id: 'APP-001', avis: 'Bon', familles: [{ famille: 'donnees', niveau: 'ecart', motif: null }] })).statusCode).toBe(400)
    expect((await post('noterAdequationFonctionnelle', { id: 'APP-001', avis: 'Bon', autre: 1 })).statusCode).toBe(400)
    expect((await post('noterAdequationFonctionnelle', { id: 'APP-001', avis: 'Bon' }, 'lecteur')).statusCode).toBe(403)
  })

  it('lectures des onglets d\'adéquation : sorties validées, tout rôle lit (UX-E19)', async () => {
    await post('mettreAJourApplication', { id: 'APP-001', titre: 'Portail distributeurs', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute' })
    await post('noterAdequationTechnique', { id: 'APP-001', avis: 'À surveiller.', familles: [{ famille: 'donnees', niveau: 'conforme', motif: null }] })
    const s = await get('/applications/APP-001/adequation/synthese', 'lecteur')
    expect(s.statusCode).toBe(200)
    expect(s.json()).toMatchObject({ technique: { avis: { texte: 'À surveiller.' } }, gestes: { noterTechnique: { permis: false, raison: 'role' } } })
    expect((await get('/applications/APP-001/adequation/fonctionnelle')).json()).toMatchObject({ avis: null, gestes: { noter: { permis: true } } })
    expect((await get('/applications/APP-001/adequation/technique')).json()).toMatchObject({ conformite: { note: 5, etat: 'calculee' }, graphe: { valide: false } })
    expect((await get('/applications/APP-404/adequation/technique')).statusCode).toBe(404)
    expect((await get('/applications/bidon/adequation/synthese')).statusCode).toBe(400)
  })

  it('graphe, schéma en slide et NC de la fiche (UX-E19-F03)', async () => {
    await post('mettreAJourApplication', { id: 'APP-001', titre: 'Portail distributeurs', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute' })
    const graphe = {
      elements: [{ cle: 'util', type: 'acteur', nom: 'Distributeur' }, { cle: 'web', type: 'conteneur', nom: 'Portail' }],
      echanges: [{ cle: 'e1', de: 'util', vers: 'web', mode: 'utilisation', libelle: 'Consulte' }],
      contradictions: [],
    }
    expect((await post('modifierGrapheApplication', { id: 'APP-001', graphe })).statusCode).toBe(200)
    expect((await post('modifierGrapheApplication', { id: 'APP-001', graphe: { ...graphe, valideLe: '2026-12-13' } })).statusCode).toBe(400)
    expect((await post('validerGrapheApplication', { id: 'APP-001' })).json()).toMatchObject({ conformite: { graphe: { valideLe: expect.any(String) } } })
    const t = await get('/applications/APP-001/adequation/technique')
    expect(t.json()).toMatchObject({ graphe: { valide: true, schemas: { c1: expect.anything(), c2: expect.anything() } }, gestes: { graphe: { permis: true }, exporter: { permis: true } } })
    const pptx = await post('exporterSchemaApplication', { id: 'APP-001', niveau: 'c2' })
    expect(pptx.statusCode).toBe(200)
    expect(pptx.json()).toMatchObject({ nom: 'APP-001-C2.pptx' })
    expect((await post('exporterSchemaApplication', { id: 'APP-001', niveau: 'c9' })).statusCode).toBe(400)
    expect((await post('ouvrirNcDepuisVerdict', { id: 'APP-001', gravite: 'majeure' })).statusCode).toBe(400)
    expect((await post('validerGrapheApplication', { id: 'APP-001' }, 'lecteur')).statusCode).toBe(403)
  })
})
