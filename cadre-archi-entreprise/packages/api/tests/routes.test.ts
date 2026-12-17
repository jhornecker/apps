import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, type Utilisateur,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import { Objet } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'

const importDeps = () => ({
  preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
  notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(),
  courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
})

const UTILISATEURS: Record<string, Utilisateur> = {
  arch: { id: 'a.durand', roles: ['architecte'] },
  porteur: { id: 'p.martin', roles: ['porteur'] },
  lecteur: { id: 'l.petit', roles: ['lecteur'] },
  decideur: { id: 'd.dsi', roles: ['decideur'] },
}
const auth = (j: keyof typeof UTILISATEURS) => ({ authorization: `Bearer ${j}` })

let serveur: FastifyInstance
let depot: DepotObjetsMemoire
let journal: JournalAccesMemoire
let rendu: RenduFactice

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  depot = new DepotObjetsMemoire(horloge)
  journal = new JournalAccesMemoire()
  rendu = new RenduFactice()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    application: { depot, index: new IndexMemoire(), horloge, journal, documents: new StockageDocumentsMemoire(), rendu, tailleMaxDocument: 1024, ...importDeps() },
  })
})

const post = (usecase: string, corps: unknown, qui: keyof typeof UTILISATEURS = 'arch') =>
  serveur.inject({ ...enRequete(usecase, corps as object), headers: auth(qui) })

describe('routes des commandes initiatives', () => {
  it('crée une initiative : 200, objet conforme au schéma, auteur = utilisateur du jeton', async () => {
    const r = await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' }, 'porteur')
    expect(r.statusCode).toBe(200)
    expect(Objet.safeParse(r.json()).success).toBe(true)
    expect(r.json()).toMatchObject({ id: 'INI-001', creePar: 'p.martin', statut: 'brouillon' })
  })

  it('refuse une entrée invalide en 400 sans toucher au dépôt (champ inconnu, type faux, auteur imposé)', async () => {
    for (const corps of [{ titre: 'x' }, { titre: 'x', categorie: 'inconnue' }, { titre: 'x', categorie: 'evolution', creePar: 'pirate' }, { titre: 'x', categorie: 'evolution', statut: 'decidee' }]) {
      const r = await post('creerInitiative', corps)
      expect(r.statusCode, JSON.stringify(corps)).toBe(400)
      expect(r.json().erreur.code).toBe('validation')
    }
    expect(await depot.lister('initiative')).toHaveLength(0)
  })

  it('refuse un rôle insuffisant en 403 et journalise', async () => {
    const r = await post('creerInitiative', { titre: 'x', categorie: 'evolution' }, 'lecteur')
    expect(r.statusCode).toBe(403)
    expect(r.json()).toEqual({ erreur: { code: 'non_autorise', usecase: 'creerInitiative' } })
    expect(journal.refus_).toHaveLength(1)
  })

  it('refuse sans jeton en 401', async () => {
    const r = await serveur.inject({ method: 'POST', url: '/commandes/creerInitiative', payload: { titre: 'x', categorie: 'evolution' } })
    expect(r.statusCode).toBe(401)
  })

  it('traduit les erreurs métier : 404 inconnu, 422 règle de cycle de vie, 409 état final', async () => {
    await post('creerInitiative', { titre: 'x', categorie: 'evolution' })
    expect((await post('changerEtapeInitiative', { id: 'INI-099', vers: 'en_qualification' })).statusCode).toBe(404)
    const saut = await post('changerEtapeInitiative', { id: 'INI-001', vers: 'decidee' })
    expect(saut.statusCode).toBe(422)
    expect(saut.json().erreur).toMatchObject({ code: 'transition_interdite' })
    await post('changerEtapeInitiative', { id: 'INI-001', vers: 'abandonnee' })
    expect((await post('renseignerValeur', { id: 'INI-001', valeur: { horizonMois: 3 } })).statusCode).toBe(409)
  })

  it('refuse de poser un lien autre que vise ou touche via lierInitiative', async () => {
    await post('creerInitiative', { titre: 'x', categorie: 'evolution' })
    const r = await post('lierInitiative', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } })
    expect(r.statusCode).toBe(400)
  })

  it('ne laisse pas passer un ID qui pourrait sortir du référentiel', async () => {
    const r = await post('ajouterCommentaire', { id: '../../etc/passwd', texte: 'x' })
    expect(r.statusCode).toBe(400)
  })
})

describe('commentaires et pièces jointes', () => {
  beforeEach(async () => {
    await post('creerInitiative', { titre: 'x', categorie: 'evolution' }, 'porteur')
  })

  it('commente avec l\'identité du jeton', async () => {
    const r = await post('ajouterCommentaire', { id: 'INI-001', texte: 'À vérifier' }, 'porteur')
    expect(r.json()).toMatchObject({ auteur: 'p.martin', source: 'manuel', texte: 'À vérifier' })
    expect((await post('ajouterCommentaire', { id: 'INI-001', texte: 'x' }, 'lecteur')).statusCode).toBe(403)
  })

  it('joint un document, puis le télécharge en attachment avec nosniff', async () => {
    const contenu = Buffer.from('%PDF-1.4 test')
    const joint = await post('joindreDocument', { id: 'INI-001', nom: 'EDB "portail".pdf', contenuBase64: contenu.toString('base64') })
    expect(joint.statusCode).toBe(200)
    const { chemin } = joint.json()
    const r = await serveur.inject({ method: 'GET', url: `/objets/INI-001/documents?chemin=${encodeURIComponent(chemin)}`, headers: auth('lecteur') })
    expect(r.statusCode).toBe(200)
    expect(r.headers['content-disposition']).toBe('attachment; filename="EDB _portail_.pdf"')
    expect(r.headers['content-type']).toContain('application/pdf')
    expect(r.headers['x-content-type-options']).toBe('nosniff')
    expect(r.rawPayload.equals(contenu)).toBe(true)
  })

  it('refuse un type hors liste blanche (400) et un fichier trop gros (413)', async () => {
    const mauvais = await post('joindreDocument', { id: 'INI-001', nom: 'x.exe', contenuBase64: 'AAAA' })
    expect(mauvais.statusCode).toBe(400)
    expect(mauvais.json().erreur).toEqual({ code: 'piece_jointe_refusee', raison: 'type' })
    const gros = await post('joindreDocument', { id: 'INI-001', nom: 'x.pdf', contenuBase64: Buffer.alloc(2048).toString('base64') })
    expect(gros.statusCode).toBe(413)
    expect(gros.json().erreur).toEqual({ code: 'piece_jointe_refusee', raison: 'taille' })
    // Au-dessus du plafond de corps de la route : refusé avant d'être lu, avec le même format d'erreur.
    const enorme = await post('joindreDocument', { id: 'INI-001', nom: 'x.pdf', contenuBase64: Buffer.alloc(20_000).toString('base64') })
    expect(enorme.statusCode).toBe(413)
    expect(enorme.json().erreur).toEqual({ code: 'piece_jointe_refusee', raison: 'taille' })
  })

  it('refuse de télécharger un chemin qui n\'est pas une pièce de l\'objet', async () => {
    const r = await serveur.inject({ method: 'GET', url: '/objets/INI-001/documents?chemin=../../etc/passwd', headers: auth('arch') })
    expect(r.statusCode).toBe(404)
  })
})

describe('aucune logique métier dans les routes', () => {
  it('routes.ts n\'importe que application, domaine, zod et fastify', async () => {
    // Depuis la découpe par domaine (TECH-E02-F09), la garde porte sur routes.ts et sur chaque routes-<domaine>.ts.
    const { readFile, readdir } = await import('node:fs/promises')
    const dossier = new URL('../src/', import.meta.url)
    const fichiers = (await readdir(dossier)).filter((f) => /^routes(-[\w-]+)?\.ts$/.test(f))
    expect(fichiers.length).toBeGreaterThan(10)
    const permis = (i: string): boolean =>
      ['@cadre/application', '@cadre/domaine', 'fastify', 'zod', './catalogue.ts', './chemins.ts', './erreurs.ts', './limite.ts', './sorties.ts', './sorties-budget.ts', './sorties-demandes.ts', './chat.ts'].includes(i) || /^\.\/routes(-[\w-]+)?\.ts$/.test(i)
    for (const f of fichiers) {
      const source = await readFile(new URL(f, dossier), 'utf8')
      const imports = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1] ?? '')
      for (const i of imports) expect(permis(i), `${f} importe ${i}`).toBe(true)
    }
  })
})

describe('erreurs techniques', () => {
  it('une panne du dépôt donne un 500 sans message ni chemin', async () => {
    const horloge = new HorlogeFixe()
    const casse = new DepotObjetsMemoire(horloge)
    casse.lister = async () => {
      throw new Error('ENOSPC: /var/referentiel/initiatives/secret.md')
    }
    const s = await creerServeur({
      authentifier: async (j) => UTILISATEURS[j],
      application: { depot: casse, index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), ...importDeps() },
    })
    const r = await s.inject({ ...enRequete('creerInitiative', { titre: 'x', categorie: 'evolution' }), headers: auth('arch') })
    expect(r.statusCode).toBe(500)
    expect(r.json()).toEqual({ erreur: { code: 'erreur_interne' } })
    expect(r.body).not.toContain('referentiel')
  })

  it('un corps JSON invalide donne un 400 au format commun', async () => {
    const r = await serveur.inject({ method: 'POST', url: '/commandes/creerInitiative', headers: { ...auth('arch'), 'content-type': 'application/json' }, payload: '{pas du json' })
    expect(r.statusCode).toBe(400)
    expect(r.json().erreur.code).toBe('validation')
  })
})

describe('ADR et revues par l\'API', () => {
  it('parcours : rédiger, proposer, planifier, valider l\'ordre du jour, décider (décideur seul), clore', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    for (const vers of ['en_qualification', 'en_instruction', 'en_arbitrage']) await post('changerEtapeInitiative', { id: 'INI-001', vers })
    const adr = await post('redigerBrouillonDecision', { titre: 'SaaS', decideur: 'DSI', corps: 'Contexte', initiative: { id: 'INI-001', bloquant: true, requisAvant: 'fin_instruction' } })
    expect(adr.statusCode).toBe(200)
    await post('definirOptionsDecision', { decision: 'DEC-001', options: [{ titre: 'Retenir' }, { titre: 'Écarter' }] })
    expect((await post('soumettreDecision', { id: 'DEC-001' })).json().statut).toBe('soumise')
    const revue = await post('planifierRevue', { organe: 'design_authority', date: '2026-12-03', dureeMin: 60 })
    expect(revue.json().id).toBe('INS-01')

    const propose = await post('proposerOrdreDuJour', { revue: 'INS-01' })
    expect(propose.json().sujets).toMatchObject([{ id: 'DEC-001', raisons: ['requis_avant', 'propose_ancien'], signale: false }])
    const valide = await post('validerOrdreDuJour', { revue: 'INS-01', sujets: [{ id: 'DEC-001', ordre: 1 }] })
    expect(valide.json()).toMatchObject({ revue: { statut: 'ordre_du_jour_valide' }, adrNonPrets: [] })

    // L'architecte ne décide pas ; le décideur oui.
    expect((await post('deciderAdr', { id: 'DEC-001', revue: 'INS-01', issue: 'accepte', motif: 'Validé' })).statusCode).toBe(403)
    const decide = await post('deciderAdr', { id: 'DEC-001', revue: 'INS-01', issue: 'accepte', motif: 'Validé' }, 'decideur')
    expect(decide.json()).toMatchObject({ statut: 'acceptee', modifiePar: 'd.dsi' })
    expect((await post('deciderAdr', { id: 'DEC-001', revue: 'INS-01', issue: 'refuse', motif: 'Refusé' }, 'decideur')).statusCode).toBe(409)

    const clos = await post('cloreRevue', { revue: 'INS-01', actions: [{ libelle: 'Chiffrer', responsable: 'p.martin', echeance: '2026-12-20', statut: 'a_faire' }] })
    expect(clos.json()).toMatchObject({ statut: 'close' })
    expect((await post('cloreRevue', { revue: 'INS-01', actions: [] })).statusCode).toBe(409)
  })

  it('valide les entrées : issue inconnue, date impossible, champ imposé', async () => {
    expect((await post('deciderAdr', { id: 'DEC-001', revue: 'INS-01', issue: 'peut-etre' }, 'decideur')).statusCode).toBe(400)
    expect((await post('planifierRevue', { organe: 'design_authority', date: '2026-02-30', dureeMin: 60 })).statusCode).toBe(400)
    expect((await post('planifierRevue', { organe: 'design_authority', date: '2026-12-03', dureeMin: 60, statut: 'close' })).statusCode).toBe(400)
    expect((await post('soumettreDecision', { id: 'INI-001' })).statusCode).toBe(400)
  })

  it('traduit les erreurs : 404 objet inconnu, 422 règle du domaine', async () => {
    expect((await post('soumettreDecision', { id: 'DEC-099' })).statusCode).toBe(404)
    await post('redigerBrouillonDecision', { titre: 'x', decideur: 'DSI', corps: 'x' })
    await post('definirOptionsDecision', { decision: 'DEC-001', options: [{ titre: 'Retenir' }, { titre: 'Écarter' }] })
    await post('soumettreDecision', { id: 'DEC-001' })
    const r = await post('remplacerAdr', { id: 'DEC-001', remplacePar: 'DEC-001' })
    expect(r.statusCode).toBe(422)
  })
})

const get = (url: string, qui: keyof typeof UTILISATEURS = 'lecteur') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

describe('NC et référentiel par l\'API', () => {
  const regle = { famille: 'saas', titre: 'Réversibilité', niveau: 'standard_technique', force: 'obligatoire', verification: 'entretien', critere: 'Clause' }

  it('création rapide d\'une application (arbre des liens) : ID alloué par le serveur, entrée stricte, lecteur refusé', async () => {
    const r = await post('creerApplication', { titre: 'CRM', nature: 'progiciel', hebergement: 'cloud', criticite: 'moyenne' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ id: 'APP-001', type: 'application', titre: 'CRM', statut: 'actuelle', creePar: expect.any(String) })
    expect((await post('creerApplication', { titre: 'X', nature: 'progiciel', hebergement: 'cloud', criticite: 'moyenne', id: 'APP-099' })).statusCode).toBe(400)
    expect((await post('creerApplication', { titre: 'X', nature: 'progiciel', hebergement: 'cloud', criticite: 'moyenne' }, 'lecteur')).statusCode).toBe(403)
  })

  it('règle, initiative, NC, gap, remédiation, levée', async () => {
    expect((await post('creerRegle', regle)).json()).toMatchObject({ id: 'REG-SAAS-01', version: 1, origine: 'architecte' })
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    const nc = await post('ouvrirNc', { titre: 'Pas de clause', regle: 'REG-SAAS-01', concerne: 'INI-001', gravite: 'majeure', source: 'instruction' })
    expect(nc.json()).toMatchObject({ id: 'NC-001', statut: 'ouverte' })
    await post('creerEnjeu', { titre: 'Distribution', origine: 'sdsi' })
    await post('creerGap', { titre: 'Souscription', priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-01' })
    expect((await post('rattacherNcAGap', { nc: 'NC-001', gap: 'G-01' })).json().statut).toBe('en_remediation')
    expect((await post('leverNc', { nc: 'NC-001' })).json().statut).toBe('levee')
    expect((await post('leverNc', { nc: 'NC-001' })).statusCode).toBe(409)
    expect((await post('modifierRegle', { id: 'REG-SAAS-01', critere: 'Autre' })).json().version).toBe(2)
  })

  it('acceptation d\'un écart par un ADR : réservée au décideur ; l\'ancienne route n\'existe plus', async () => {
    await post('creerRegle', regle)
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    await post('ouvrirNc', { titre: 'x', regle: 'REG-SAAS-01', concerne: 'INI-001', gravite: 'mineure', source: 'audit' })
    expect((await post('accepterNcParAdr', { nc: 'NC-001', adr: 'DEC-001', dateRevue: '2027-01-01' })).statusCode).toBe(403)
    expect((await post('accepterNcParAdr', { nc: 'NC-001', adr: 'DEC-001', dateRevue: '2027-01-01' }, 'decideur')).statusCode).toBe(404)
    expect((await post('accepterNcParAdr', { nc: 'NC-001', adr: 'DEC-001', dateRevue: '2027-01-01', autre: 1 }, 'decideur')).statusCode).toBe(400)
    expect((await post('accepterNcParDerogation', { nc: 'NC-001', adr: 'DEC-001', dateRevue: '2027-01-01' }, 'decideur')).statusCode).toBe(404)
    expect((await post('proposerDerogationDependance', { source: 'INI-001', motif: 'x' })).statusCode).toBe(404)
  })

  it('met à jour une application et refuse les champs inconnus ou hors bornes', async () => {
    const cree = await post('mettreAJourApplication', { id: 'APP-001', titre: 'CRM', statut: 'actuelle', nature: 'saas', hebergement: 'saas', criticite: 'haute', time: 'invest' })
    expect(cree.json()).toMatchObject({ id: 'APP-001', time: 'invest' })
    expect((await post('mettreAJourApplication', { id: 'APP-001', couleur: 'rouge' })).statusCode).toBe(400)
    expect((await post('mettreAJourApplication', { id: 'APP-001', finSupport: 1900 })).statusCode).toBe(400)
  })
})

describe('requêtes par l\'API', () => {
  beforeEach(async () => {
    await post('creerEnjeu', { titre: 'Distribution', origine: 'sdsi' })
    await post('creerGap', { titre: 'Souscription manuelle', priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-01', corps: 'ressaisie' })
    await post('creerInitiative', { titre: 'Portail distributeur', categorie: 'evolution' })
    await post('lierInitiative', { id: 'INI-001', action: 'ajouter', lien: { type: 'vise', cible: 'G-01', niveau: 'reduit' } })
  })

  it('tout rôle reconnu lit ; sortie conforme au schéma (jamais sortie_invalide)', async () => {
    for (const url of ['/flash', '/matrice-gaps', '/decisions-en-attente?groupe=enjeu', '/objets/INI-001', '/objets?type=initiative', '/recherche?texte=portail']) {
      const r = await get(url)
      expect(r.statusCode, url).toBe(200)
    }
    expect((await get('/matrice-gaps')).json().groupes[0].gaps[0]).toMatchObject({ id: 'G-01', couverture: 'couvert', cellules: { 'INI-001': 'reduit' } })
    expect((await get('/objets/G-01')).json().entrants).toMatchObject([{ source: { id: 'INI-001' }, lien: { type: 'vise' } }])
  })

  it('historique d\'un objet : versions validées, ID invalide en 400, objet inconnu en 404', async () => {
    expect((await post('ajouterCommentaire', { id: 'INI-001', texte: 'Une remarque' })).statusCode).toBe(200)
    const r = await get('/objets/INI-001/versions')
    expect(r.statusCode).toBe(200)
    expect(r.json().length).toBeGreaterThanOrEqual(1)
    expect(r.json()[0]).toMatchObject({ id: 'INI-001', horsApplication: false })
    expect((await get('/objets/..%2Fx/versions')).statusCode).toBe(400)
    expect((await get('/objets/INI-999/versions')).statusCode).toBe(404)
  })

  it('liste filtrée, filtre inconnu en 400, type inconnu en 400, objet inconnu en 404', async () => {
    expect((await get('/objets?type=initiative&categorie=evolution')).json()).toHaveLength(1)
    expect((await get('/objets?type=initiative&categorie=tactique')).json()).toHaveLength(0)
    expect((await get('/objets?type=initiative&enjeu=ENJ-01')).json()).toHaveLength(1)
    expect((await get('/objets?type=initiative&corps=x')).statusCode).toBe(400)
    expect((await get('/objets?type=secret')).statusCode).toBe(400)
    expect((await get('/objets/G-99')).statusCode).toBe(404)
    expect((await get('/objets/..%2F..%2Fetc')).statusCode).toBe(400)
    expect((await get('/recherche?texte=a')).statusCode).toBe(400)
    expect((await get('/decisions-en-attente?groupe=autre')).statusCode).toBe(400)
  })

  it('refuse sans jeton', async () => {
    expect((await serveur.inject({ method: 'GET', url: '/flash' })).statusCode).toBe(401)
  })
})

describe('sorties des requêtes sur un jeu peuplé', () => {
  it('Flash, matrice et ADR en attente valident leur schéma avec de vraies données (jamais sortie_invalide)', async () => {
    await post('creerEnjeu', { titre: 'Distribution', origine: 'sdsi' })
    await post('creerGap', { titre: 'Souscription', priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-01' })
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    await post('lierInitiative', { id: 'INI-001', action: 'ajouter', lien: { type: 'vise', cible: 'G-01', niveau: 'contribue' } })
    await post('repondreQualification', { id: 'INI-001', question: 'enjeu', reponse: 'x', valide: true })
    await post('creerRegle', { famille: 'saas', titre: 'R', niveau: 'principe', force: 'recommandee', verification: 'code', critere: 'c' })
    await post('ouvrirNc', { titre: 'NC', regle: 'REG-SAAS-01', concerne: 'INI-001', gravite: 'majeure', source: 'audit' })
    await post('redigerBrouillonDecision', { titre: 'ADR', decideur: 'DSI', corps: 'x', initiative: { id: 'INI-001', bloquant: true, requisAvant: '2026-12-31' } })
    await post('definirOptionsDecision', { decision: 'DEC-001', options: [{ titre: 'Retenir' }, { titre: 'Écarter' }] })
    await post('soumettreDecision', { id: 'DEC-001' })
    const flash = await get('/flash')
    expect(flash.statusCode).toBe(200)
    expect(flash.json()).toMatchObject({
      indicateurs: { ncOuvertes: { total: 1, majeures: 1 }, decisionsAArbitrer: { total: 1 } },
      aArbitrer: [{ adr: 'DEC-001', initiative: 'INI-001', bloquant: true, requisAvant: '2026-12-31' }],
      initiativesIncompletes: [{ id: 'INI-001', completude: 2 }],
      dette: { subie: 1 },
    })
    const matrice = await get('/matrice-gaps')
    expect(matrice.statusCode).toBe(200)
    expect(matrice.json().groupes[0].gaps[0]).toMatchObject({ couverture: 'partiel' })
    for (const groupe of ['enjeu', 'instance']) {
      const r = await get(`/decisions-en-attente?groupe=${groupe}`)
      expect(r.statusCode, groupe).toBe(200)
      expect(r.json()[0].adrs[0]).toMatchObject({ adr: 'DEC-001', bloquant: true })
    }
    expect((await get('/objets?type=nc')).json()[0].extrait).toMatchObject({ regle: 'REG-SAAS-01', concerne: 'INI-001' })
  })
})

describe('routes des notifications', () => {
  it('l\'architecte lit et configure les réglages ; un porteur est refusé', async () => {
    const lu = await serveur.inject({ method: 'GET', url: '/notifications/reglages', headers: auth('arch') })
    expect(lu.statusCode).toBe(200)
    const ecrit = await post('configurerNotifications', { ...(lu.json() as object), domaineMail: 'client.fr' })
    expect(ecrit.statusCode).toBe(200)
    expect(ecrit.json().domaineMail).toBe('client.fr')
    expect((await serveur.inject({ method: 'GET', url: '/notifications/reglages', headers: auth('porteur') })).statusCode).toBe(403)
    expect((await post('configurerNotifications', lu.json(), 'porteur')).statusCode).toBe(403)
  })

  it('refuse un réglage invalide (400) et un champ inconnu', async () => {
    expect((await post('configurerNotifications', { adrAvantRevue: { delaiJours: 0 } })).statusCode).toBe(400)
    expect((await post('configurerNotifications', { inconnu: 1 })).statusCode).toBe(400)
  })

  it('tout rôle règle ses préférences', async () => {
    const r = await post('definirPreferencesNotifications', { alertes: false, mode: 'hebdomadaire' }, 'lecteur')
    expect(r.statusCode).toBe(200)
    const lu = await serveur.inject({ method: 'GET', url: '/notifications/preferences', headers: auth('lecteur') })
    expect(lu.json()).toEqual({ alertes: false, mode: 'hebdomadaire' })
  })

  it('envoyerAlertes : bilan pour l\'architecte, 403 pour les autres', async () => {
    const r = await post('envoyerAlertes', {})
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ alertes: 0, echecs: 0, interrompu: false })
    expect((await post('envoyerAlertes', {}, 'decideur')).statusCode).toBe(403)
  })
})

describe('routes des sorties pptx', () => {
  it('génère la slide d\'un ADR et la joint ; rôle insuffisant 403 ; service indisponible 503', async () => {
    await post('redigerBrouillonDecision', { titre: 'Choix', decideur: 'DSI', corps: '## Contexte\nx' })
    const ok = await post('genererSlideDecision', { id: 'DEC-001' })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toMatchObject({ nom: 'decision-DEC-001.pptx', ajoutePar: 'a.durand' })
    expect((await post('genererSlideDecision', { id: 'DEC-001' }, 'porteur')).statusCode).toBe(403)
    expect((await post('genererSlideDecision', { id: 'DEC-099' })).statusCode).toBe(404)
    expect((await post('genererSlideDecision', { id: 'DEC-001', extra: 1 })).statusCode).toBe(400)
  })

  it('service de rendu absent ou refusant : 503 / 502, aucune pièce jointe écrite (slide et pack)', async () => {
    await post('redigerBrouillonDecision', { titre: 'Choix', decideur: 'DSI' })
    await post('planifierRevue', { organe: 'design_authority', date: '2026-12-03', dureeMin: 60 })
    for (const [erreur, statut] of [[{ code: 'rendu_indisponible' }, 503], [{ code: 'rendu_refuse' }, 502]] as const) {
      rendu.erreur = erreur
      expect((await post('genererSlideDecision', { id: 'DEC-001' })).statusCode).toBe(statut)
      expect((await post('genererPackRevue', { id: 'INS-01' })).statusCode).toBe(statut)
    }
    const fiche = await serveur.inject({ method: 'GET', url: '/objets/DEC-001', headers: auth('arch') })
    expect(JSON.stringify(fiche.json())).not.toContain('decision-DEC-001.pptx')
  })
})

describe('route des références (recherche à autocomplétion)', () => {
  it('rend ID, libellé, statut ; une revue porte sa date ; types obligatoires, 400 sinon', async () => {
    await post('creerRegle', { famille: 'saas', titre: 'Clause de réversibilité', niveau: 'principe', force: 'obligatoire', verification: 'entretien', critere: 'x' })
    await post('planifierRevue', { organe: 'design_authority', date: '2026-12-03', dureeMin: 60 })
    const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })
    const regles = await get('/references?texte=revers&types=regle')
    expect(regles.statusCode).toBe(200)
    expect(regles.json()).toEqual([expect.objectContaining({ id: 'REG-SAAS-01', titre: 'Clause de réversibilité', type: 'regle' })])
    const revues = await get('/references?texte=3%20d%C3%A9cembre&types=instance&statuts=planifiee,ordre_du_jour_valide')
    expect(revues.json()).toEqual([expect.objectContaining({ id: 'INS-01', date: '2026-12-03', instance: 'design_authority' })])
    expect((await get('/references?texte=x')).statusCode).toBe(400)
    expect((await get('/references?texte=x&types=inconnu')).statusCode).toBe(400)
    expect((await get('/references?texte=x&types=regle&limite=99')).statusCode).toBe(400)
    expect((await get('/references?texte=x&types=capacite&niveaux=domaine')).statusCode).toBe(400)
    expect((await get('/references?texte=&types=capacite&niveaux=zone,quartier&statuts=active')).statusCode).toBe(200)
    expect((await get('/references?texte=revers&types=regle', 'lecteur')).statusCode).toBe(200)
  })
})

describe('route de modification à la main', () => {
  const get = (url: string, qui: keyof typeof UTILISATEURS = 'arch') => serveur.inject({ method: 'GET', url, headers: auth(qui) })

  it('modifie un champ autorisé ; un champ interdit ou une valeur invalide donne 400 sans rien écrire', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    const ok = await post('modifierObjet', { id: 'INI-001', champs: { titre: 'Portail v2', sponsor: 'Direction commerciale' } })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toMatchObject({ id: 'INI-001', titre: 'Portail v2', sponsor: 'Direction commerciale', modifiePar: 'a.durand' })
    for (const champs of [{ statut: 'decidee' }, { liens: [] }, { id: 'INI-002' }, { creePar: 'x' }]) {
      const r = await post('modifierObjet', { id: 'INI-001', champs })
      expect(r.statusCode, JSON.stringify(champs)).toBe(400)
      expect(r.json()).toMatchObject({ erreur: { code: 'validation', detail: 'champ_non_modifiable' } })
    }
    expect((await post('modifierObjet', { id: 'INI-001', champs: { titre: '  ' } })).statusCode).toBe(400)
    expect((await post('modifierObjet', { id: 'INI-001', champs: {} })).statusCode).toBe(400)
    expect((await get('/objets/INI-001')).json().objet.titre).toBe('Portail v2')
  })

  it('porteur : sa propre initiative oui, celle d\'un autre 403 ; décideur et lecteur 403 ; objet inconnu 404', async () => {
    await post('creerInitiative', { titre: 'À moi', categorie: 'evolution' }, 'porteur')
    await post('creerInitiative', { titre: 'À un autre', categorie: 'evolution', porteur: 'k.leroy' })
    expect((await post('modifierObjet', { id: 'INI-001', champs: { titre: 'Mon titre' } }, 'porteur')).statusCode).toBe(200)
    expect((await post('modifierObjet', { id: 'INI-002', champs: { titre: 'Pas le mien' } }, 'porteur')).statusCode).toBe(403)
    expect((await post('modifierObjet', { id: 'INI-001', champs: { titre: 'x' } }, 'decideur')).statusCode).toBe(403)
    expect((await post('modifierObjet', { id: 'INI-001', champs: { titre: 'x' } }, 'lecteur')).statusCode).toBe(403)
    expect((await post('modifierObjet', { id: 'INI-099', champs: { titre: 'x' } })).statusCode).toBe(404)
    expect((await get('/objets/INI-002')).json().objet.titre).toBe('À un autre')
  })

  it('la fiche dit ce que l\'utilisateur peut modifier maintenant', async () => {
    await post('creerInitiative', { titre: 'À moi', categorie: 'evolution' }, 'porteur')
    await post('creerInitiative', { titre: 'À un autre', categorie: 'evolution', porteur: 'k.leroy' })
    expect((await get('/objets/INI-001', 'porteur')).json().modifiable).toContain('titre')
    expect((await get('/objets/INI-002', 'porteur')).json().modifiable).toEqual([])
    expect((await get('/objets/INI-001', 'lecteur')).json().modifiable).toEqual([])
    expect((await get('/objets/INI-001', 'arch')).json().modifiable).toEqual(expect.arrayContaining(['titre', 'corps', 'valeur']))
  })

  it('empreinte périmée : 409 conflit_modification, rien d\'écrit ; la fiche rend l\'empreinte à jour', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    const avant = (await get('/objets/INI-001')).json()
    expect(typeof avant.empreinte).toBe('string')
    await post('modifierObjet', { id: 'INI-001', champs: { sponsor: 'Quelqu\'un d\'autre' } })
    const refus = await post('modifierObjet', { id: 'INI-001', champs: { titre: 'Ma version' }, empreinte: avant.empreinte })
    expect(refus.statusCode).toBe(409)
    expect(refus.json()).toMatchObject({ erreur: { code: 'conflit_modification', id: 'INI-001' } })
    const apres = (await get('/objets/INI-001')).json()
    expect(apres.objet.titre).toBe('Portail')
    expect(apres.empreinte).not.toBe(avant.empreinte)
    expect((await post('modifierObjet', { id: 'INI-001', champs: { titre: 'Ma version' }, empreinte: apres.empreinte })).statusCode).toBe(200)
  })

  it('JSON hostile : clé __proto__, valeur imbriquée inconnue, mauvais type → 400, objet inchangé', async () => {
    await post('creerInitiative', { titre: 'Portail', categorie: 'evolution' })
    const brut = (corps: string) => serveur.inject({ method: 'PATCH', url: '/objects/INI-001', headers: { ...auth('arch'), 'content-type': 'application/json' }, payload: corps })
    for (const corps of [
      '{"id":"INI-001","champs":{"__proto__":{"statut":"decidee"}}}',
      '{"id":"INI-001","champs":{"valeur":{"inconnu":1}}}',
      '{"id":"INI-001","champs":{"tags":"x"}}',
      '{"id":"INI-001","champs":{"titre":{"a":1}}}',
      '{"id":"INI-001","champs":{"titre":"ok"},"statut":"decidee"}',
    ]) expect((await brut(corps)).statusCode, corps).toBe(400)
    const fiche = (await get('/objets/INI-001')).json()
    expect(fiche.objet).toMatchObject({ titre: 'Portail', statut: 'brouillon' })
  })
})

describe('capacités orphelines (routes)', () => {
  const creerArbre = async () => {
    await post('creerCapacite', { titre: 'Zone', niveau: 'zone' })
    await post('creerCapacite', { titre: 'Quartier', niveau: 'quartier', parent: 'CAP-01' })
    await post('creerCapacite', { titre: 'Îlot', niveau: 'ilot', parent: 'CAP-02' })
    await post('creerCapacite', { titre: 'Autre zone', niveau: 'zone' })
  }

  it('supprimerCapacite : sans cascade, la carte rend l’orpheline et sa sortie est typée', async () => {
    await creerArbre()
    const r = await post('supprimerCapacite', { id: 'CAP-02' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toEqual({ id: 'CAP-02', enfantsDetaches: ['CAP-03'] })
    const carte = (await get('/carte-capacites')).json()
    expect(carte.orphelines.map((o: { id: string }) => o.id)).toEqual(['CAP-03'])
    expect(carte.alertes.orphelines).toEqual([{ id: 'CAP-03', titre: 'Îlot', niveau: 'ilot' }])
  })

  it('supprimerCapacite : 409 capacite_referencee avec les sources, 403 pour un lecteur, 400 pour un ID invalide', async () => {
    await creerArbre()
    await post('creerEnjeu', { titre: 'Enjeu', origine: 'sdsi' })
    expect((await post('gererLien', { id: 'ENJ-01', action: 'ajouter', lien: { type: 'vise', cible: 'CAP-02', niveau: null } })).statusCode).toBe(200)
    const refus = await post('supprimerCapacite', { id: 'CAP-02' })
    expect(refus.statusCode).toBe(409)
    expect(refus.json()).toMatchObject({ erreur: { code: 'capacite_referencee', references: [{ id: 'ENJ-01', type: 'enjeu', lien: 'vise' }] } })
    expect((await post('supprimerCapacite', { id: 'CAP-02' }, 'lecteur')).statusCode).toBe(403)
    expect((await post('supprimerCapacite', { id: 'CAP-02/../x' })).statusCode).toBeGreaterThanOrEqual(400)
    // Une suppression n'a pas de corps : la « cascade » du corps n'existe plus, le chemin ne porte que l'identifiant.
  })

  it('rattacherCapacite : rattache une orpheline, refuse un mauvais niveau et une capacité déjà rattachée', async () => {
    await creerArbre()
    await post('supprimerCapacite', { id: 'CAP-02' })
    expect((await post('rattacherCapacite', { id: 'CAP-03', parent: 'CAP-04' })).statusCode).toBe(400)
    const refus = await post('rattacherCapacite', { id: 'CAP-03', parent: 'CAP-01' })
    expect(refus.json()).toMatchObject({ erreur: { code: 'validation', detail: 'parent_niveau' } })
    await post('creerCapacite', { titre: 'Quartier B', niveau: 'quartier', parent: 'CAP-04' })
    const ok = await post('rattacherCapacite', { id: 'CAP-03', parent: 'CAP-05' })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toMatchObject({ id: 'CAP-03', parent: 'CAP-05' })
    expect((await post('rattacherCapacite', { id: 'CAP-03', parent: 'CAP-05' })).json()).toMatchObject({ erreur: { detail: 'deja_rattachee' } })
    expect((await post('rattacherCapacite', { id: 'CAP-05', parent: 'CAP-01' }, 'porteur')).statusCode).toBe(403)
  })
})

