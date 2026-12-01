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
    await rendu.packRevue({ revue: { id: 'REV-2026-12', titre: 'T', instance: 'design_authority', date: '2026-12-03', dureeMin: 90, membres: ['A'] }, sujets: [{ ordre: 1, id: 'ADR-001', type: 'decision', titre: 'T', dureeMin: 20 }], adrs: [ADR] })
    expect(corps).toMatchObject({ revue: { duree_min: 90 }, sujets: [{ duree_min: 20, decideur: null }] })
  })

  it('poste le schéma : niveau, titre coupé et disposition telle quelle', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const disposition = { largeur: 400, hauteur: 200, noeuds: [], perimetre: null, liens: [] }
    expect(await rendu.schema({ niveau: 'c2', titre: 'x'.repeat(400), disposition })).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/schema')
    expect(vu?.corps).toMatchObject({ langue: 'fr', niveau: 'c2', disposition })
    expect(String(vu?.corps['titre']).length).toBe(300)
  })

  it('poste le dossier en snake_case, listes bornées et textes coupés', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const dossier = {
      initiative: { id: 'INI-001', titre: 'T', categorie: 'evolution', statut: 'brouillon', classement: null, echeance: null, sponsor: null, porteur: null, completude: 2 },
      photographie: { date: '2026-11-29', version: 3 }, narrationParIa: true,
      narration: { synthese: 'x'.repeat(7000), contexte: 'c', solution: 's', risques: 'r', recommandation: 'q' },
      qualification: [], valeur: { cout: { build: 1, runAnnuel: 2, devise: 'EUR' }, nature: [], valeurAttendue: null, horizonMois: 12 },
      enjeux: [], gaps: [], applications: [], regles: Array.from({ length: 150 }, (_, k) => ({ id: `REG-A-${String(k + 10)}`, titre: 'R', force: 'obligatoire', evaluation: 'ecart' })),
      nonConformites: [], adrs: [], schemas: [],
    }
    expect(await rendu.dossier({ format: 'docx', dossier })).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/dossier')
    expect(vu?.corps).toMatchObject({ format: 'docx', narration_par_ia: true, photographie: { version: 3 }, valeur: { cout: { run_annuel: 2 }, horizon_mois: 12 } })
    expect((vu?.corps['regles'] as unknown[]).length).toBe(100)
    expect(String((vu?.corps['narration'] as { synthese: string }).synthese).length).toBe(6000)
  })

  it('poste le dossier de porte en snake_case, narration coupée, listes bornées', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const r = await rendu.dossierPorte({
      porte: 'b', libelle: 'L'.repeat(400), etat: 'prevue', issue: null, prevue: '2027-06-10', instance: 'comite_dsi',
      initiative: { id: 'INI-001', titre: 'T', validation: 'avant_projet', complexite: 'complexe' }, photographie: { date: '2026-12-01', version: 2 }, narrationParIa: true,
      narration: { synthese: 'x'.repeat(7000), attendus: 'a', risques: 'r', recommandation: 'q' }, score: { fournis: 1, total: 2, pourcent: 50 },
      attendus: Array.from({ length: 60 }, (_, k) => ({ code: `a${String(k)}`, statut: 'fourni', note: null })), alertes: [{ code: 'porte_b_sans_avis', niveau: 'rouge' }], avis: { requis: true, decision: null, avis: null },
    })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/dossier-porte')
    expect(vu?.corps).toMatchObject({ porte: 'b', narration_par_ia: true, photographie: { version: 2 }, score: { pourcent: 50 }, alertes: [{ niveau: 'rouge' }] })
    expect(String(vu?.corps['libelle']).length).toBe(300)
    expect(String((vu?.corps['narration'] as { synthese: string }).synthese).length).toBe(6000)
    expect((vu?.corps['attendus'] as unknown[]).length).toBe(50)
  })

  it('poste la note d\'arbitrage en snake_case, titres coupés, listes bornées', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const ini = (id: string) => ({ id, titre: 'T'.repeat(400), statut: 'en_instruction', portefeuille: null })
    const r = await rendu.noteArbitrage({
      a: ini('INI-001'), b: ini('INI-002'), photographie: { date: '2026-12-01', version: 1 }, score: 9, seuil: 4, etat: 'qualifiee', qualification: 'conflit',
      signaux: [{ code: 'meme_application', poids: 4, elements: Array.from({ length: 40 }, (_, k) => `APP-${String(k)}`) }],
      dependances: [], decision: { id: 'DEC-001', statut: 'brouillon' }, options: [{ code: 'deroger', initiative: null }],
    })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/note-arbitrage')
    expect(vu?.corps).toMatchObject({ score: 9, seuil: 4, qualification: 'conflit', decision: { id: 'DEC-001' }, photographie: { version: 1 } })
    expect(String((vu?.corps['a'] as { titre: string }).titre).length).toBe(300)
    expect(((vu?.corps['signaux'] as { elements: unknown[] }[])[0] as { elements: unknown[] }).elements.length).toBe(30)
  })

  it('roadmap : faits en snake_case coupés aux bornes du service, vers /rendu/roadmap', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const barre = (n: number) => ({
      initiative: `INI-${String(n).padStart(3, '0')}`, titre: 'T'.repeat(400), origine: 'metier', rangOrigine: 1, maturite: 'macro', debut: '2027-T1', duree: 2, ligne: 0, ligneMetro: -1, pointille: true,
      nonTenu: 'rouge' as const, adherences: 1, enRelation: true, losanges: [{ porte: 'a' as const, etat: 'franchie' as const, mois: 2.5 }],
    })
    const insights = { bandeau: [{ code: 'roadmap_attend', ton: 'alerte', params: { attend: 'INI-009', n: 2, portefeuilles: Array.from({ length: 40 }, (_, k) => `p${String(k)}`), titre: 'T'.repeat(400) } }], lecture: [] }
    const r = await rendu.roadmap({
      photographie: { date: '2026-12-01' }, etat: 'simulee', composition: [{ code: 'digital', libelle: 'Digital', source: 'scenario', scenario: 'B', statut: 'brouillon' }],
      fenetre: { annee: 2027, trimestres: ['2027-T1'] }, filtres: { origine: null, maturite: 'macro' }, origines: ['metier'], vues: ['simplifiee', 'dependances'],
      bandes: [{ code: 'digital', libelle: 'Digital', source: 'scenario', scenario: 'B', statut: 'brouillon', lignes: 1, lignesMetro: 1, barres: Array.from({ length: 305 }, (_, k) => barre(k + 1)) }],
      correspondances: [{ fournit: 'INI-041', fournitTitre: 'F', fournitPortefeuille: 'finance', attend: 'INI-009', attendTitre: 'A', attendPortefeuille: 'digital', nature: 'fin_debut', criticite: 'bloquante', etat: 'non_tenue', ecartMois: 12, margeMois: null, dateTenable: '2028-T3', finFournit: '2028-T2', debutAttend: '2027-T3' }],
      flux: [{ fournit: 'finance', attend: 'digital', n: 1, nonTenues: 1, tenues: 0 }], insights: { simplifiee: insights, dependances: { bandeau: [], lecture: [] } },
    })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/roadmap')
    const corps = vu?.corps as { etat: string; vues: string[]; filtres: object; bandes: { lignes_metro: number; barres: { titre: string; rang_origine: number; non_tenu: string; ligne_metro: number }[] }[]; correspondances: { ecart_mois: number; date_tenable: string }[]; flux: { non_tenues: number }[]; insights_simplifiee: { bandeau: { params: { portefeuilles: string[]; titre: string } }[] } }
    expect(corps).toMatchObject({ etat: 'simulee', vues: ['simplifiee', 'dependances'], filtres: { maturite: 'macro' }, langue: 'fr' })
    expect(corps.bandes[0]?.lignes_metro).toBe(1)
    expect(corps.bandes[0]?.barres).toHaveLength(300)
    expect(corps.bandes[0]?.barres[0]).toMatchObject({ rang_origine: 1, non_tenu: 'rouge', ligne_metro: -1 })
    expect(corps.bandes[0]?.barres[0]?.titre.length).toBe(300)
    expect(corps.correspondances[0]).toMatchObject({ ecart_mois: 12, date_tenable: '2028-T3' })
    expect(corps.flux[0]?.non_tenues).toBe(1)
    expect(corps.insights_simplifiee.bandeau[0]?.params.portefeuilles).toHaveLength(30)
    expect(corps.insights_simplifiee.bandeau[0]?.params.titre.length).toBe(300)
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

  it('coupe aux bornes du service au lieu de provoquer un 422 (titre, textes, listes)', async () => {
    let corps: { adr: { titre: string; contexte: string; regles_en_ecart: unknown[] }; adrs?: unknown[] } = { adr: { titre: '', contexte: '', regles_en_ecart: [] } }
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (_u, i) => ((corps = JSON.parse(i.body) as typeof corps), reponse(200)) })
    const grosse = { ...ADR, titre: 'T'.repeat(500), contexte: 'c'.repeat(30_000), reglesEnEcart: Array.from({ length: 80 }, (_, i) => ({ id: `REG-A-${String(i)}`, titre: 'R' })) }
    await rendu.slideDecision({ adr: grosse })
    expect(corps.adr.titre).toHaveLength(300)
    expect(corps.adr.contexte).toHaveLength(20_000)
    expect(corps.adr.regles_en_ecart).toHaveLength(50)
    await rendu.packRevue({ revue: { id: 'REV-2026-12', titre: 'T', instance: 'design_authority', date: '2026-12-03', dureeMin: 90, membres: [] }, sujets: [], adrs: Array.from({ length: 150 }, () => ADR) })
    expect(corps.adrs).toHaveLength(100)
  })

  it('refuse les redirections, applique un délai et ne laisse fuir ni URL ni secret dans l\'erreur', async () => {
    let init: Parameters<Fetch>[1] | undefined
    const r = await new RenduDocumentsHttp({ url: 'http://rendu:8000', delaiMs: 5, fetch: async (_u, i) => { init = i; throw new Error('http://rendu:8000 secret-token') } }).slideDecision({ adr: ADR })
    expect(init?.redirect).toBe('error')
    expect(init?.signal.aborted === false || init?.signal.aborted === true).toBe(true)
    expect(JSON.stringify(r)).not.toMatch(/secret|rendu:8000/)
  })

  it('refuse sur content-length annoncé trop grand, sans lire le corps', async () => {
    let lu = false
    const r = await new RenduDocumentsHttp({
      url: 'http://rendu:8000', tailleMax: 10,
      fetch: async () => ({ status: 200, ok: true, headers: { get: () => '999' }, arrayBuffer: async () => ((lu = true), zip.buffer.slice(0) as ArrayBuffer) }),
    }).slideDecision({ adr: ADR })
    expect(r.ok).toBe(false)
    expect(lu).toBe(false)
  })
})
