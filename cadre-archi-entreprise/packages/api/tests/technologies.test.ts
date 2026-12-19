import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, JournalSynchronisationMemoire, StockageDocumentsMemoire, RenduFactice, SourceCycleDeVieMemoire,
  ZonePreparationMemoire, JournalEnvoisMemoire, NotificationMemoire, ParametrageNotationMemoire, ParametrageNotificationsMemoire, type Utilisateur,
} from '@cadre/application'
import { SourceCycleDeVieAucune } from '@cadre/adaptateur-cycle-de-vie'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { creerServeur } from '../src/index.ts'
import { demarrerSynchronisationTechnologies } from '../src/planificateur.ts'
import { Objet } from '@cadre/domaine'

// Référentiel des technologies et synchronisation (UX-E10-L2) : une route par use case, entrées strictes, sorties validées.
// Données fictives ; aucun appel réseau (source en mémoire).
const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })
const NODE = [{ cycle: '22', releaseDate: '2024-04-24', eol: '2027-04-30', lts: true, latest: '22.12.0' }, { cycle: '24', releaseDate: '2025-05-06', eol: '2028-04-30', lts: true }]

const application = (source: SourceCycleDeVieMemoire | SourceCycleDeVieAucune, horloge = new HorlogeFixe()) => ({
  depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
  preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
  notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
  sourceCycleDeVie: source, journalSynchronisation: new JournalSynchronisationMemoire(), seuilsNotation: new ParametrageNotationMemoire(),
})

let serveur: FastifyInstance
let source: SourceCycleDeVieMemoire

beforeEach(async () => {
  source = new SourceCycleDeVieMemoire({ nodejs: NODE })
  serveur = await creerServeur({ authentifier: async (j) => UTILISATEURS[j], application: application(source) })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })
const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('routes des technologies (UX-E10-F04)', () => {
  it('créer, modifier, versions, position, lien utilise, catalogue, détail, correspondances, retrait', async () => {
    const c = await post('creerTechnologie', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })
    expect(c.statusCode).toBe(200)
    expect(c.json()).toMatchObject({ id: 'TEC-001', type: 'technologie', statut: 'active' })
    expect((await post('creerTechnologie', { titre: 'X', categorie: 'inconnue' })).statusCode).toBe(400)
    expect((await post('creerTechnologie', { titre: 'X', categorie: 'autre', produitEndoflife: '../x' })).statusCode).toBe(400)
    expect((await post('creerTechnologie', { titre: 'X', categorie: 'autre' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('modifierTechnologie', { id: 'TEC-001', categorie: 'framework' })).json()).toMatchObject({ categorie: 'framework' })
    expect((await post('modifierTechnologie', { id: 'APP-001', titre: 'x' })).statusCode).toBe(400)

    expect((await post('enregistrerVersion', { id: 'TEC-001', cycle: '20', dates: { sortie: '2023-04-18', finSecurite: '2026-04-30' } })).statusCode).toBe(200)
    expect((await post('enregistrerVersion', { id: 'TEC-001', cycle: '22', suivreSource: true })).statusCode).toBe(200)
    expect((await post('enregistrerVersion', { id: 'TEC-001', cycle: 'a/b' })).statusCode).toBe(400)
    expect((await post('enregistrerVersion', { id: 'TEC-001', cycle: '18', dates: { finSecurite: '2025-13-01' } })).statusCode).toBe(400)
    expect((await post('positionnerVersion', { id: 'TEC-001', cycle: '20', position: 'decommission' })).json()).toMatchObject({ versions: [{ cycle: '20', position: 'decommission' }, { cycle: '22' }] })
    expect((await post('positionnerVersion', { id: 'TEC-001', cycle: '20', position: 'hold' })).statusCode).toBe(400)

    expect((await post('mettreAJourApplication', { id: 'APP-001', titre: 'Portail distributeurs', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', stack: ['Node.js 20'] })).statusCode).toBe(200)
    const corr = await get('/applications/APP-001/correspondances-stack', 'lecteur')
    expect(corr.statusCode).toBe(200)
    expect(corr.json()).toEqual([{ texte: 'Node.js 20', technologie: 'TEC-001', titre: 'Node.js', cycle: '20', dejaLiee: false }])
    expect((await post('gererLien', { id: 'APP-001', action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-001', versions: ['20'] } })).statusCode).toBe(200)
    expect((await post('gererLien', { id: 'APP-001', action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-001', versions: ['16'] } })).json()).toMatchObject({ erreur: { detail: 'version_inconnue' } })

    const cat = await get('/technologies', 'lecteur')
    expect(cat.statusCode).toBe(200)
    expect(cat.json()).toMatchObject({ lignes: [{ technologie: 'TEC-001', cycle: '20', position: 'decommission', applications: 1 }, { technologie: 'TEC-001', cycle: '22' }] })
    const d = await get('/technologies/TEC-001', 'lecteur')
    expect(d.statusCode).toBe(200)
    expect(d.json()).toMatchObject({ technologie: { id: 'TEC-001' }, versions: [{ cycle: '20', applications: [{ id: 'APP-001' }] }, { cycle: '22', applications: [] }] })
    expect((await get('/technologies/APP-001')).statusCode).toBe(400)

    expect((await post('retirerVersion', { id: 'TEC-001', cycle: '20' })).json()).toMatchObject({ erreur: { detail: 'version_utilisee' } })
    expect((await post('retirerVersion', { id: 'TEC-001', cycle: '22' })).statusCode).toBe(200)
  })
})

describe('écran du référentiel : critères stricts, case « classées », refus sans droit (UX-E10-F10)', () => {
  it('position=classee garde les versions positionnées ; compteurs.classees compte les technologies ; valeurs et paramètres inconnus refusés', async () => {
    await post('creerTechnologie', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })
    await post('creerTechnologie', { titre: 'Kafka', categorie: 'integration_plateforme' })
    await post('enregistrerVersion', { id: 'TEC-001', cycle: '20', dates: { finSecurite: '2026-04-30' } })
    await post('enregistrerVersion', { id: 'TEC-001', cycle: '22', dates: { finSecurite: '2027-04-30' } })
    await post('enregistrerVersion', { id: 'TEC-002', cycle: '3', dates: { sansCalendrier: true } })
    expect((await post('positionnerVersion', { id: 'TEC-001', cycle: '22', position: 'invest' })).statusCode).toBe(200)
    const toutes = (await get('/technologies/ecran', 'lecteur')).json()
    expect(toutes.compteurs).toMatchObject({ technologies: 2, classees: 1, nonPositionnees: 2 })
    const r = await get('/technologies/ecran?position=classee', 'lecteur')
    expect(r.statusCode).toBe(200)
    const e = r.json()
    expect(e.filtres.position).toBe('classee')
    expect(e.groupes.flatMap((g: { lignes: { technologie: string; cycle: string }[] }) => g.lignes.map((l) => `${l.technologie}:${l.cycle}`))).toEqual(['TEC-001:22'])
    expect((await get('/technologies/ecran?position=aucune')).json().lignesFiltrees).toBe(2)
    for (const q of ['position=hold', 'position=', 'categorie=mainframe', 'fin=bientot', 'tri=couleur', 'sens=haut', 'rattachement=toutes', 'inconnu=1', `q=${'a'.repeat(81)}`]) {
      expect((await get(`/technologies/ecran?${q}`)).statusCode, q).toBe(400)
    }
    expect((await serveur.inject({ method: 'GET', url: '/technologies/ecran?position=classee' })).statusCode).toBe(401)
  })

  it('un lecteur voit le geste « modifier » refusé (role) et le serveur refuse ses écritures de version', async () => {
    await post('creerTechnologie', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })
    await post('enregistrerVersion', { id: 'TEC-001', cycle: '22', dates: { finSecurite: '2027-04-30' } })
    expect((await get('/technologies/ecran', 'lecteur')).json().gestes.modifier).toEqual({ permis: false, raison: 'role' })
    expect((await get('/technologies/ecran')).json().gestes.modifier).toEqual({ permis: true, raison: null })
    const corriger = await post('enregistrerVersion', { id: 'TEC-001', cycle: '22', dates: { finSecurite: '2028-04-30' }, motif: 'Essai' }, 'lecteur')
    expect(corriger.statusCode).toBe(403)
    expect(corriger.json()).toMatchObject({ erreur: { code: 'non_autorise' } })
    expect((await post('enregistrerVersion', { id: 'TEC-001', cycle: '22', suivreSource: true }, 'lecteur')).statusCode).toBe(403)
    expect((await post('positionnerVersion', { id: 'TEC-001', cycle: '22', position: 'invest' }, 'lecteur')).statusCode).toBe(403)
    expect((await get('/technologies/TEC-001')).json().technologie.versions).toMatchObject([{ cycle: '22', finSecurite: '2027-04-30', position: null }])
  })
})

describe('synchronisation endoflife.date (UX-E10-F05)', () => {
  it('passage à la demande : journal rendu et lu ; lecteur refusé ; corps strict', async () => {
    await post('creerTechnologie', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })
    await post('enregistrerVersion', { id: 'TEC-001', cycle: '22', suivreSource: true })
    expect((await get('/technologies/synchronisation', 'lecteur')).json()).toEqual({ etat: 'actif', verrouille: false, reglage: true, frequenceJours: 7, derniere: null, aJourLe: null, erreur: null })
    expect((await post('synchroniserTechnologies', {}, 'lecteur')).statusCode).toBe(403)
    expect((await post('synchroniserTechnologies', { force: true })).statusCode).toBe(400)
    const s = await post('synchroniserTechnologies', {})
    expect(s.statusCode).toBe(200)
    expect(s.json()).toMatchObject({ par: 'a.durand', produits: [{ produit: 'nodejs', statut: 'lu' }], rattachements: [] })
    // Un appel à l'ajout de la version (UX-E43 R2), un au passage.
    expect(source.appels).toEqual(['nodejs', 'nodejs'])
    expect((await get('/technologies/synchronisation')).json()).toMatchObject({ etat: 'actif', derniere: { par: 'a.durand' } })
    expect((await get('/technologies/TEC-001')).json()).toMatchObject({ technologie: { versions: [{ cycle: '22', finSecurite: '2027-04-30', derniereVersion: '22.12.0' }] } })
  })

  it('source désactivée : refus desactive, état inactif, aucun appel', async () => {
    const s = await creerServeur({ authentifier: async (j) => UTILISATEURS[j], application: application(new SourceCycleDeVieAucune()) })
    const r = await s.inject({ ...enRequete('synchroniserTechnologies', {}), headers: auth('arch') })
    expect(r.json()).toMatchObject({ erreur: { code: 'validation', detail: 'desactive' } })
    expect((await s.inject({ method: 'GET', url: '/technologies/synchronisation', headers: auth('lecteur') })).json()).toMatchObject({ etat: 'inactif', verrouille: true })
  })

  it('réglage de l\'outil (maquette 08) : désactivé par modifierSeuilsNotation, aucun appel même à la demande ; réactivé', async () => {
    await post('creerTechnologie', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })
    expect((await post('modifierSeuilsNotation', { seuils: { synchronisationAuto: false }, motif: 'Sans Internet' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('modifierSeuilsNotation', { seuils: { synchronisationAuto: 'non' } })).statusCode).toBe(400)
    const m = await post('modifierSeuilsNotation', { seuils: { synchronisationAuto: false }, motif: 'Sans Internet' })
    expect(m.json()).toMatchObject({ seuils: { synchronisationAuto: false }, modifications: [{ motif: 'Sans Internet', seuils: { synchronisationAuto: false } }] })
    expect((await post('synchroniserTechnologies', {})).json()).toMatchObject({ erreur: { code: 'validation', detail: 'synchronisation_desactivee' } })
    expect(source.appels).toEqual([])
    expect((await get('/technologies/synchronisation')).json()).toMatchObject({ etat: 'inactif', verrouille: false, reglage: false })
    await post('modifierSeuilsNotation', { seuils: { synchronisationAuto: true } })
    expect((await post('synchroniserTechnologies', {})).statusCode).toBe(200)
  })
})

describe('planification hebdomadaire (LLD N5-1, N5-4)', () => {
  it('passe si aucun passage ou le dernier a 7 jours, sous l\'identité système ; ne fait rien si la source est inactive', async () => {
    const lignes: string[] = []
    const horloge = new HorlogeFixe('2026-12-06T06:00:00.000Z')
    const deps = application(new SourceCycleDeVieMemoire({ nodejs: NODE }), horloge)
    const p = demarrerSynchronisationTechnologies({ deps, intervalleMs: 3_600_000, journaliser: (l) => lignes.push(l) })
    try {
      // Premier passage au démarrage : aucun passage antérieur.
      await vi.waitFor(() => expect(deps.journalSynchronisation.journaux).toHaveLength(1))
      expect(deps.journalSynchronisation.journaux[0]?.par).toBe('systeme')
      expect(JSON.parse(lignes[0] ?? '{}')).toEqual({ evenement: 'synchronisation_technologies', produits: 0, erreurs: 0, changements: 0, rattachements: 0 })
      // Moins de 7 jours après : rien ; 7 jours après : un nouveau passage.
      horloge.avancer(7 * 86_400 - 1)
      expect(await p.verifier()).toBe('pas_du')
      horloge.avancer(1)
      expect(await p.verifier()).toBe('passage')
      expect(deps.journalSynchronisation.journaux).toHaveLength(2)
    } finally {
      p.arreter()
    }
    const inactive = demarrerSynchronisationTechnologies({ deps: application(new SourceCycleDeVieAucune()), journaliser: (l) => lignes.push(l) })
    expect(await inactive.verifier()).toBe('reglage_desactive')
    inactive.arreter()
  })

  it('relit le réglage à chaque vérification ; passage sans produit lu : réessai ; journal illisible : signalé, aucun passage', async () => {
    const lignes: string[] = []
    const horloge = new HorlogeFixe('2026-12-06T06:00:00.000Z')
    const source = new SourceCycleDeVieMemoire({})
    const deps = application(source, horloge)
    deps.seuilsNotation.definir({ synchronisationAuto: false })
    const p = demarrerSynchronisationTechnologies({ deps, intervalleMs: 3_600_000, journaliser: (l) => lignes.push(l) })
    try {
      // Laisse finir la vérification lancée au démarrage.
      await new Promise((r) => setTimeout(r, 10))
      expect(await p.verifier()).toBe('reglage_desactive')
      expect(deps.journalSynchronisation.journaux).toHaveLength(0)
      deps.seuilsNotation.definir({ synchronisationAuto: true })
      // Un produit à lire, source indisponible : le passage est journalisé mais ne date pas la synchronisation.
      await deps.depot.ecrire(Objet.parse({ id: 'TEC-001', type: 'technologie', statut: 'active', titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs', tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }), 'a.durand')
      source.enPanne('nodejs', 'indisponible')
      expect(await p.verifier()).toBe('passage')
      expect(deps.journalSynchronisation.journaux[0]?.produits).toEqual([{ produit: 'nodejs', statut: 'erreur', code: 'indisponible' }])
      expect(await p.verifier()).toBe('passage')
      expect(source.appels).toEqual(['nodejs', 'nodejs'])
      deps.journalSynchronisation.invalide = true
      lignes.length = 0
      expect(await p.verifier()).toBe('journal_invalide')
      expect(lignes.map((l) => JSON.parse(l) as unknown)).toEqual([{ evenement: 'synchronisation_technologies', erreur: 'journal_invalide' }])
      expect(source.appels).toHaveLength(2)
    } finally {
      p.arreter()
    }
  })
})
