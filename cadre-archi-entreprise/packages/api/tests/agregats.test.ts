import { enRequete } from './requete-commande.ts'
import {
  DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire, StockageDocumentsMemoire, RenduFactice, ZonePreparationMemoire, type Utilisateur,
  JournalEnvoisMemoire, NotificationMemoire, ParametrageNotificationsMemoire,
} from '@cadre/application'
import { FabriqueGabaritsXlsx, LecteurXlsx } from '@cadre/adaptateur-xlsx'
import { LecteurDocumentsFichiers } from '@cadre/adaptateur-documents'
import type { FastifyInstance } from 'fastify'
import { beforeEach, describe, expect, it } from 'vitest'
import { creerServeur } from '../src/index.ts'
import { agregatDeId, AGREGATS } from '../src/agregats.ts'
import { catalogueDe } from '../src/catalogue.ts'

// UX-E18-F14 : lire (grappes) et chercher (liste sur critères), par le MCP, avec les droits de l'appelant.
const UTILISATEURS: Record<string, Utilisateur> = { arch: { id: 'a.durand', roles: ['architecte'] }, lecteur: { id: 'l.petit', roles: ['lecteur'] } }
let serveur: FastifyInstance

beforeEach(async () => {
  const horloge = new HorlogeFixe()
  serveur = await creerServeur({
    authentifier: async (j) => UTILISATEURS[j],
    authentifierMcp: async (j) => UTILISATEURS[j.replace('mcp-', '')],
    application: {
      depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), documents: new StockageDocumentsMemoire(), rendu: new RenduFactice(), tailleMaxDocument: 1024,
      preparation: new ZonePreparationMemoire(), lecteur: new LecteurXlsx(), lecteurDocuments: new LecteurDocumentsFichiers(), gabarits: new FabriqueGabaritsXlsx(),
      notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(), envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://cadre.exemple.fr', langue: 'fr' },
    },
    mcp: {},
  })
  await serveur.inject({ ...enRequete('creerInitiative', { titre: 'Refonte CRM', categorie: 'evolution' }), headers: { authorization: 'Bearer arch' } })
  await serveur.inject({ ...enRequete('creerInitiative', { titre: 'Portail client', categorie: 'evolution' }), headers: { authorization: 'Bearer arch' } })
})

const outil = async (jeton: string, nom: string, args: Record<string, unknown>) => {
  const r = await serveur.inject({ method: 'POST', url: '/mcp', headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json' }, payload: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: nom, arguments: args } } })
  const res = r.json<{ result?: { content: { text: string }[]; isError: boolean }; error?: { code: number } }>()
  const texte = res.result?.content[0]?.text.replace(/^<donnee>|<\/donnee>$/g, '') ?? ''
  return { erreur: res.result?.isError, texte, rpc: res.error }
}

describe('lire (grappes)', () => {
  it('rend la fiche d’une initiative et ses parties, avec les parties disponibles en détail', async () => {
    const r = await outil('mcp-arch', 'lire', { ids: ['INI-001'] })
    expect(r.erreur).toBe(false)
    const [g] = JSON.parse(r.texte) as { id: string; agregat: string; parties: { partie: string; etat: string; donnee?: { objet?: { titre?: string } } }[]; partiesDisponibles: string[] }[]
    expect(g).toMatchObject({ id: 'INI-001', agregat: 'initiative' })
    expect(g?.parties.find((p) => p.partie === 'fiche')).toMatchObject({ etat: 'ok', donnee: { objet: { titre: 'Refonte CRM' } } })
    expect(g?.partiesDisponibles).toEqual(expect.arrayContaining(['documents', 'historique']))
  })

  it('detail développe une partie nommée', async () => {
    const r = await outil('mcp-arch', 'lire', { ids: ['INI-001'], detail: ['historique'] })
    const [g] = JSON.parse(r.texte) as { parties: { partie: string }[] }[]
    expect(g?.parties.map((p) => p.partie)).toContain('historique')
  })

  it('un objet inexistant et un identifiant inconnu rendent la même réponse « introuvable »', async () => {
    const r = await outil('mcp-arch', 'lire', { ids: ['INI-999', 'ZZZ-1'] })
    expect(JSON.parse(r.texte)).toEqual([{ id: 'INI-999', etat: 'introuvable' }, { id: 'ZZZ-1', etat: 'introuvable' }])
  })

  it('une partie refusée par l’API sort en « non_autorise », sans contenu', async () => {
    const r = await outil('mcp-lecteur', 'lire', { ids: ['INI-001'] })
    const [g] = JSON.parse(r.texte) as { parties: { partie: string; etat: string; donnee?: unknown }[] }[]
    const refusees = g?.parties.filter((p) => p.etat === 'non_autorise') ?? []
    for (const p of refusees) expect(p).toEqual({ partie: p.partie, etat: 'non_autorise' })
    expect(g?.parties.some((p) => p.etat === 'ok')).toBe(true)
  })

  it('l\'initiative rend ses adhérences (UX-E33-F05) : l\'autre initiative avec son titre, par la route /adherences?parmi=', async () => {
    const [g] = JSON.parse((await outil('mcp-arch', 'lire', { ids: ['INI-001'] })).texte) as { parties: { partie: string; etat: string; donnee?: { adherences: { a: string; b: string; aTitre: string; bTitre: string }[] } }[] }[]
    const p = g?.parties.find((x) => x.partie === 'adherences')
    expect(p?.etat).toBe('ok')
    expect(p?.donnee).toMatchObject({ seuil: expect.any(Number), adherences: expect.any(Array) })
    // Un lecteur lit les adhérences comme le reste ; un identifiant mal formé n'atteint jamais la route (l'identifiant est encodé).
    const [l] = JSON.parse((await outil('mcp-lecteur', 'lire', { ids: ['INI-001'] })).texte) as { parties: { partie: string; etat: string }[] }[]
    expect(l?.parties.find((x) => x.partie === 'adherences')?.etat).toBe('ok')
    expect(JSON.parse((await outil('mcp-arch', 'lire', { ids: ['INI-001'] })).texte)[0].partiesDisponibles).not.toContain('adherences')
  })

  it('refuse plus de cinq identifiants', async () => {
    const r = await outil('mcp-arch', 'lire', { ids: ['INI-001', 'INI-002', 'INI-003', 'INI-004', 'INI-005', 'INI-006'] })
    expect(r.rpc?.code).toBe(-32602)
  })
})

describe('lire un gap (rejeu du 16 décembre, Q1 et Q53)', () => {
  it('chaque gap trouvé par chercher se lit par son identifiant (8 gaps)', async () => {
    const h = { authorization: 'Bearer arch' }
    await serveur.inject({ ...enRequete('creerEnjeu', { titre: 'Distribution', origine: 'sdsi' }), headers: h })
    for (let i = 1; i <= 8; i++) await serveur.inject({ ...enRequete('creerGap', { titre: `Écart ${String(i)}`, priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-01' }), headers: h })
    const trouves = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'gap', limite: 50 })).texte) as { total: number; lignes: { id: string }[] }
    expect(trouves.total).toBe(8)
    const lus = JSON.parse((await outil('mcp-arch', 'lire', { ids: trouves.lignes.map((l) => l.id).slice(0, 5) })).texte) as { id: string; agregat?: string; etat?: string }[]
    const lus2 = JSON.parse((await outil('mcp-arch', 'lire', { ids: trouves.lignes.map((l) => l.id).slice(5) })).texte) as { id: string; agregat?: string; etat?: string }[]
    for (const g of [...lus, ...lus2]) expect(g, g.id).toMatchObject({ agregat: 'gap' })
    expect(agregatDeId('G-01')?.nom).toBe('gap')
  })
})

describe('chercher (liste sur critères)', () => {
  it('liste les initiatives, filtre par statut et par égalité sur une colonne, trie et limite', async () => {
    const tout = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'initiative' })).texte) as { total: number; lignes: { id: string; statut: string }[] }
    expect(tout.total).toBe(2)
    const brouillons = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'initiative', criteres: { statut: 'brouillon' }, limite: 1 })).texte) as { total: number; retournes: number }
    expect(brouillons).toMatchObject({ total: 2, retournes: 1 })
    const aucun = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'initiative', criteres: { egalite: { titre: 'portail client' } } })).texte) as { total: number; lignes: { id: string }[] }
    expect(aucun.lignes.map((l) => l.id)).toEqual(['INI-002'])
    const trie = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'initiative', tri: { colonne: 'titre', ordre: 'desc' } })).texte) as { lignes: { id: string }[] }
    expect(trie.lignes.map((l) => l.id)).toEqual(['INI-001', 'INI-002'])
  })

  it('« rien » est une réponse : total 0, pas une erreur', async () => {
    const r = await outil('mcp-arch', 'chercher', { agregat: 'decision' })
    expect(r.erreur).toBe(false)
    expect(JSON.parse(r.texte)).toMatchObject({ total: 0, lignes: [] })
  })

  it('un agrégat inconnu est refusé', async () => {
    expect((await outil('mcp-arch', 'chercher', { agregat: 'meteo' })).rpc?.code).toBe(-32602)
  })
})

describe('chercher avec un signal calculé par le serveur (UX-E33-F04)', () => {
  it('signal en_retard : ne rend que les initiatives en retard, avec le motif, et le dit à l\'outil', async () => {
    const creer = (charge: Record<string, unknown>) => serveur.inject({ ...enRequete('creerInitiative', charge), headers: { authorization: 'Bearer arch' } })
    // Horloge fixe au 29 novembre 2026 (2026-T4) : INI-003 devait finir en 2026-T2, INI-004 finit en 2027-T1.
    await creer({ titre: 'Migration messagerie', categorie: 'evolution', dateSouhaitee: '2026-T1', dureeTrimestres: 2 })
    await creer({ titre: 'Refonte intranet', categorie: 'evolution', dateSouhaitee: '2026-T4', dureeTrimestres: 2 })
    const r = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'initiative', criteres: { signal: 'en_retard' } })).texte) as { total: number; lignes: { id: string; signaux?: { code: string; motif: string; depuis: string }[] }[] }
    expect(r.total).toBe(1)
    // Le tool rend le trimestre comme l'écran l'écrit (« T2 2026 »), jamais le code.
    expect(r.lignes[0]).toMatchObject({ id: 'INI-003', signaux: [{ code: 'en_retard', motif: 'echeance_depassee', depuis: 'T2 2026' }] })
    // Sans signal, la liste est inchangée et ne porte aucun signal.
    const tout = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'initiative' })).texte) as { total: number; lignes: { signaux?: unknown }[] }
    expect(tout.total).toBe(4)
    expect(tout.lignes.every((l) => l.signaux === undefined)).toBe(true)
  })
  it('un signal inconnu est refusé par le tool ; un signal sur un type qui ne le porte pas, par l\'API', async () => {
    expect((await outil('mcp-arch', 'chercher', { agregat: 'initiative', criteres: { signal: 'bizarre' } })).rpc?.code).toBe(-32602)
    const r = await outil('mcp-arch', 'chercher', { agregat: 'decision', criteres: { signal: 'en_retard' } })
    expect(r.erreur).toBe(true)
  })
  it('GET /objects?signal= : paramètre nommé, jamais un filtre de colonne ; refusé pour une valeur inconnue', async () => {
    const get = (url: string) => serveur.inject({ method: 'GET', url, headers: { authorization: 'Bearer arch' } })
    expect((await get('/objects?type=initiative&signal=en_retard')).statusCode).toBe(200)
    expect((await get('/objects?type=initiative&signal=bizarre')).statusCode).toBe(400)
  })
})

describe('chercher les applications en fin de support (UX-E33-F06)', () => {
  const commande = (nom: string, charge: Record<string, unknown>) => serveur.inject({ ...enRequete(nom, charge), headers: { authorization: 'Bearer arch' } })
  const lignes = async (criteres: Record<string, unknown>) => JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'application', criteres })).texte) as { total: number; lignes: { id: string; signaux?: { code: string }[]; colonnes?: unknown; finSupport?: { le: string | null; atteinte: boolean; technologie: unknown } }[] }
  beforeEach(async () => {
    // Horloge fixe au 29 novembre 2026 : APP-001 a perdu son support en 2024, APP-002 le perdra en 2030, APP-003 n'a pas de fin connue.
    await commande('creerApplication', { titre: 'Archivage', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute' })
    await commande('creerApplication', { titre: 'Compta', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute' })
    await commande('creerApplication', { titre: 'Intranet', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute' })
    await commande('mettreAJourApplication', { id: 'APP-001', finSupport: 2024 })
    await commande('mettreAJourApplication', { id: 'APP-002', finSupport: 2030 })
  })
  it('signal hors_support : seules les applications hors support, avec la fin de support', async () => {
    const r = await lignes({ signal: 'hors_support' })
    expect(r.lignes).toMatchObject([{ id: 'APP-001', signaux: [{ code: 'hors_support' }], finSupport: { le: '2024-12-31', atteinte: true, technologie: null } }])
  })
  it('finSupportAvant : fin au plus tard à la date ; sans date de fin connue, exclue', async () => {
    expect((await lignes({ finSupportAvant: '2030-12-31' })).lignes.map((l) => l.id)).toEqual(['APP-001', 'APP-002'])
    expect((await lignes({ finSupportAvant: '2029-12-31' })).lignes.map((l) => l.id)).toEqual(['APP-001'])
    expect((await lignes({})).lignes.every((l) => l.finSupport === undefined)).toBe(true)
  })
  it('une date impossible est refusée par l\'API, un signal d\'initiative sur les applications aussi', async () => {
    const get = (url: string) => serveur.inject({ method: 'GET', url, headers: { authorization: 'Bearer arch' } })
    expect((await get('/objects?type=application&finSupportAvant=2027-02-30')).statusCode).toBe(400)
    expect((await get('/objects?type=application&finSupportAvant=2027-02-28')).statusCode).toBe(200)
    expect((await get('/objects?type=application&signal=en_retard')).statusCode).toBe(400)
    expect((await outil('mcp-arch', 'chercher', { agregat: 'application', criteres: { finSupportAvant: 'bientot' } })).rpc?.code).toBe(-32602)
  })
})

describe('chercher : porte bloquée, sans initiative active, statut budget (rejeu du 14 décembre)', () => {
  const commande = (nom: string, charge: Record<string, unknown>) => serveur.inject({ ...enRequete(nom, charge), headers: { authorization: 'Bearer arch' } })
  const get = (url: string) => serveur.inject({ method: 'GET', url, headers: { authorization: 'Bearer arch' } })
  it('porte_bloquee passe par chercher (aucune initiative bloquée dans ce jeu) ; sur une application, l\'API refuse', async () => {
    const r = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'initiative', criteres: { signal: 'porte_bloquee' } })).texte) as { total: number; lignes: unknown[] }
    expect(r).toMatchObject({ total: 0, lignes: [] })
    expect((await outil('mcp-arch', 'chercher', { agregat: 'application', criteres: { signal: 'porte_bloquee' } })).erreur).toBe(true)
  })
  it('sans_initiative_active : les applications qu\'aucune initiative active ne touche, avec le signal ; refusé hors application', async () => {
    await commande('creerApplication', { titre: 'Archivage', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute' })
    const r = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'application', criteres: { signal: 'sans_initiative_active' } })).texte) as { total: number; lignes: { id: string; signaux?: { code: string }[] }[] }
    expect(r.lignes).toMatchObject([{ id: 'APP-001', signaux: [{ code: 'sans_initiative_active' }] }])
    expect((await outil('mcp-arch', 'chercher', { agregat: 'initiative', criteres: { signal: 'sans_initiative_active' } })).erreur).toBe(true)
  })
  it('statutBudget : paramètre nommé de la liste, valeur validée ; refusé hors initiative et sans l\'extension Budget', async () => {
    expect((await get('/objects?type=initiative&statutBudget=bizarre')).statusCode).toBe(400)
    expect((await get('/objects?type=application&statutBudget=engagee')).statusCode).toBe(400)
    expect((await get('/objects?type=initiative&statutBudget=engagee')).statusCode).toBe(400)
    expect((await outil('mcp-arch', 'chercher', { agregat: 'initiative', criteres: { statutBudget: 'bizarre' } })).rpc?.code).toBe(-32602)
  })
})

describe('appeler_operation : réponse longue paginée, jamais coupée (rejeu du 14 décembre)', () => {
  it('une liste trop longue sort en pages avec le reste ; limite et décalage donnent la suite ; une réponse courte est intacte', async () => {
    for (let i = 0; i < 40; i++) await serveur.inject({ ...enRequete('creerInitiative', { titre: `Initiative de masse ${String(i)} ${'x'.repeat(60)}`, categorie: 'evolution' }), headers: { authorization: 'Bearer arch' } })
    const p1 = JSON.parse((await outil('mcp-arch', 'appeler_operation', { operation: 'get_objects', parametres: { type: 'initiative' } })).texte) as { pagination: { total: number; retournes: number; reste: number; suivant: number | null }; donnees: { id: string }[] }
    expect(p1.pagination.total).toBe(42)
    expect(p1.pagination.retournes).toBe(p1.donnees.length)
    expect(p1.pagination.reste).toBe(42 - p1.pagination.retournes)
    const p2 = JSON.parse((await outil('mcp-arch', 'appeler_operation', { operation: 'get_objects', parametres: { type: 'initiative' }, decalage: p1.pagination.suivant ?? 0, limite: 5 })).texte) as { pagination: { decalage: number; retournes: number }; donnees: { id: string }[] }
    expect(p2.pagination).toMatchObject({ decalage: p1.pagination.retournes, retournes: 5 })
    expect(p2.donnees[0]?.id).not.toBe(p1.donnees[0]?.id)
    const court = JSON.parse((await outil('mcp-arch', 'appeler_operation', { operation: 'get_objects', parametres: { type: 'enjeu' } })).texte) as unknown
    expect(court).toEqual([])
    expect((await outil('mcp-arch', 'appeler_operation', { operation: 'get_objects', limite: 0 })).rpc?.code).toBe(-32602)
  })
})

describe('définition des agrégats', () => {
  it('chaque partie d’agrégat est une lecture GET du catalogue, et l’identifiant dit l’agrégat', () => {
    const lectures = new Set(catalogueDe(serveur).filter((e) => e.methode === 'GET').map((e) => e.chemin))
    for (const a of AGREGATS) for (const p of a.parties) expect(lectures.has(p.chemin.split('?')[0] ?? ''), `${a.nom}.${p.nom} → ${p.chemin}`).toBe(true)
    expect(agregatDeId('INI-001')?.nom).toBe('initiative')
    expect(agregatDeId('ADR-012')?.nom).toBe('decision')
    expect(agregatDeId('REV-2026-01')?.nom).toBe('instance')
    expect(agregatDeId('rien')).toBeUndefined()
  })
  it('douze agrégats', () => expect(AGREGATS).toHaveLength(12))
})

describe('noms lisibles à la place des identifiants (rejeu du 16 décembre)', () => {
  it('remplace l’identifiant d’une personne par son nom dans les champs de personne, avec ou sans table noms', async () => {
    const { avecNomsLisibles } = await import('../src/noms-lisibles.ts')
    const lu = avecNomsLisibles({ objet: { porteur: 'dr.lacroix', responsable: { annuaire: 'h.vidal' }, sponsor: 'Direction commerciale et ADV', titre: 'dr.lacroix' }, historique: [{ par: 'p.morel' }], noms: { 'e.girard': { nom: 'Élise Girard' } }, membres: 'e.girard, x' })
    expect(lu).toEqual({ objet: { porteur: 'Dr Lacroix', responsable: 'H. Vidal', sponsor: 'Direction commerciale et ADV', titre: 'dr.lacroix' }, historique: [{ par: 'P. Morel' }], noms: { 'e.girard': { nom: 'Élise Girard' } }, membres: 'Élise Girard, x' })
  })
})

describe('chercher une technologie par un bout de nom (rejeu du 15 décembre, point 11)', () => {
  it('recherche : un texte contenu dans le titre, sans casse ni accents', async () => {
    const h = { authorization: 'Bearer arch' }
    await serveur.inject({ ...enRequete('creerTechnologie', { titre: 'PostgreSQL 14', categorie: 'base_de_donnees', produitEndoflife: 'postgresql' }), headers: h })
    await serveur.inject({ ...enRequete('creerTechnologie', { titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' }), headers: h })
    const r = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'technologie', criteres: { recherche: 'POSTGRE' } })).texte) as { total: number; lignes: { titre: string }[] }
    expect(r.lignes.map((l) => l.titre)).toEqual(['PostgreSQL 14'])
    const p = JSON.parse((await outil('mcp-arch', 'chercher', { agregat: 'technologie', criteres: { recherche: 'nodejs' } })).texte) as { lignes: { titre: string }[] }
    expect(p.lignes.map((l) => l.titre)).toEqual(['Node.js'])
  })
})

describe('dates de titres lisibles (rejeu du 16 décembre, Q5)', () => {
  it('une date ISO dans un titre se dit JJ/MM/AAAA, rien d’autre ne bouge', async () => {
    const { titreLisible, avecNomsLisibles } = await import('../src/noms-lisibles.ts')
    expect(titreLisible('Design authority du 2026-12-17')).toBe('Design authority du 17/12/2026')
    expect(titreLisible('Refonte CRM 2027')).toBe('Refonte CRM 2027')
    expect(avecNomsLisibles({ objet: { titre: 'Comité du 2026-09-17', echeance: '2026-09-17' } })).toEqual({ objet: { titre: 'Comité du 17/09/2026', echeance: '2026-09-17' } })
  })
  it('l’exercice se lit aussi par l’identifiant d’une de ses campagnes (EXE-2027-A)', () => {
    expect(agregatDeId('EXE-2027-A')?.nom).toBe('exercice')
    expect(agregatDeId('EXE-2027-T2')?.nom).toBe('exercice')
    expect(agregatDeId('EXE-2027-X')).toBeUndefined()
  })
})
