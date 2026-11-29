import { describe, expect, it } from 'vitest'
import { RenduDocumentsHttp, type Fetch } from '../src/index.ts'

const ADR = { id: 'ADR-001', titre: 'T', statut: 'propose', decideur: 'D', contexte: 'c', options: 'o', decision: 'd', consequences: 'q', reglesEnEcart: [{ id: 'REG-A-01', titre: 'R' }] }
const zip = new Uint8Array([0x50, 0x4b, 3, 4])
const reponse = (status: number, octets: Uint8Array = zip): Awaited<ReturnType<Fetch>> => ({ status, ok: status < 400, arrayBuffer: async () => octets.buffer.slice(0) as ArrayBuffer })

describe('RenduDocumentsHttp', () => {
  it('poste la slide en snake_case avec langue et client, et rend les octets', async () => {
    const vus: { url: string; corps: Record<string, unknown> }[] = []
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000/', client: 'acme', fetch: async (url, init) => (vus.push({ url, corps: JSON.parse(init.body) as Record<string, unknown> }), reponse(200)) })
    const r = await rendu.slideDecision({ adr: ADR })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vus[0]?.url).toBe('http://rendu:8000/rendu/slide-decision')
    expect(vus[0]?.corps).toMatchObject({ langue: 'fr', client: 'acme', adr: { regles_en_ecart: [{ id: 'REG-A-01' }], initiative: null } })
  })

  it('poste le pack avec durées et statuts neutres', async () => {
    let corps: Record<string, unknown> = {}
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (_u, i) => ((corps = JSON.parse(i.body) as Record<string, unknown>), reponse(200)) })
    await rendu.packRevue({ revue: { id: 'REV-2026-12', titre: 'T', instance: 'design_authority', date: '2026-12-03', dureeMin: 90, membres: ['A'] }, sujets: [{ ordre: 1, id: 'ADR-001', type: 'adr', titre: 'T', dureeMin: 20 }], adrs: [ADR] })
    expect(corps).toMatchObject({ revue: { duree_min: 90 }, sujets: [{ duree_min: 20, decideur: null }] })
  })

  it.each([
    ['réseau coupé', () => Promise.reject(new Error('http://secret')), 'rendu_indisponible'],
    ['503', async () => reponse(503), 'rendu_indisponible'],
    ['422', async () => reponse(422), 'rendu_refuse'],
    ['500', async () => reponse(500), 'rendu_refuse'],
    ['réponse qui n\'est pas un pptx', async () => reponse(200, new Uint8Array([1, 2, 3])), 'rendu_refuse'],
  ])('%s', async (_nom, f, code) => {
    const r = await new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: f }).slideDecision({ adr: ADR })
    expect(r).toEqual({ ok: false, erreur: { code } })
  })

  it('refuse une réponse trop grosse', async () => {
    const r = await new RenduDocumentsHttp({ url: 'http://rendu:8000', tailleMax: 3, fetch: async () => reponse(200) }).slideDecision({ adr: ADR })
    expect(r.ok).toBe(false)
  })
})
