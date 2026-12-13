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
  await serveur.inject({ method: 'POST', url: '/commandes/creerInitiative', headers: { authorization: 'Bearer arch' }, payload: { titre: 'Refonte CRM', categorie: 'evolution' } })
  await serveur.inject({ method: 'POST', url: '/commandes/creerInitiative', headers: { authorization: 'Bearer arch' }, payload: { titre: 'Portail client', categorie: 'evolution' } })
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

  it('refuse plus de cinq identifiants', async () => {
    const r = await outil('mcp-arch', 'lire', { ids: ['INI-001', 'INI-002', 'INI-003', 'INI-004', 'INI-005', 'INI-006'] })
    expect(r.rpc?.code).toBe(-32602)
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

describe('définition des agrégats', () => {
  it('chaque partie d’agrégat est une lecture GET du catalogue, et l’identifiant dit l’agrégat', () => {
    const lectures = new Set(catalogueDe(serveur).filter((e) => e.methode === 'GET').map((e) => e.chemin))
    for (const a of AGREGATS) for (const p of a.parties) expect(lectures.has(p.chemin), `${a.nom}.${p.nom} → ${p.chemin}`).toBe(true)
    expect(agregatDeId('INI-001')?.nom).toBe('initiative')
    expect(agregatDeId('ADR-012')?.nom).toBe('decision')
    expect(agregatDeId('REV-2026-01')?.nom).toBe('instance')
    expect(agregatDeId('rien')).toBeUndefined()
  })
  it('dix agrégats', () => expect(AGREGATS).toHaveLength(10))
})
