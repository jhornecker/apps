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
      qualification: [], valeur: { cout: { build: 1, runAnnuel: 2, devise: 'EUR' as const }, nature: [], valeurAttendue: null, horizonMois: 12 },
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

  it('poste le dossier d\'une revue intermédiaire avec son volet en snake_case, lots bornés', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const ligne = (montant: number | null, duree: number | null) => ({ montant, dureeTrimestres: duree })
    const r = await rendu.dossierPorte({
      porte: 'intermediaire', libelle: 'Revue intermédiaire', etat: 'prevue', issue: null, prevue: null, instance: 'comite_investissement',
      initiative: { id: 'INI-001', titre: 'T', validation: 'en_realisation', complexite: null }, photographie: { date: '2026-12-01', version: 1 }, narrationParIa: false,
      narration: { synthese: 's', attendus: 'a', risques: 'r', recommandation: 'q' }, score: { fournis: 1, total: 2, pourcent: 50 }, attendus: [], alertes: [], avis: null,
      revue: {
        id: 'INI-001-E3', motif: 'budget', precision: 'p'.repeat(600), nature: 'supplementaire',
        lots: { tous: false, lots: Array.from({ length: 120 }, (_, k) => ({ id: `INI-001-L${String(k + 1)}`, titre: 'Lot' })) },
        volet: { avant: ligne(290_000, 4), demande: ligne(40_000, 1), apres: ligne(330_000, 5), inchange: false, decision: 'en_attente' },
      },
    })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vu?.corps).toMatchObject({ porte: 'intermediaire', revue: { id: 'INI-001-E3', nature: 'supplementaire', volet: { demande: { montant: 40_000, duree_trimestres: 1 }, decision: 'en_attente' } } })
    const revue = vu?.corps['revue'] as { precision: string; lots: { lots: unknown[] } }
    expect(revue.precision.length).toBe(500)
    expect(revue.lots.lots).toHaveLength(100)
  })

  it('poste le deck de la porte B en snake_case profond, recit nul en mode dégradé, corps borné', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const faits = {
      garde: { initiative: { id: 'INI-001', titre: 'T', validation: 'avant_projet', complexite: null }, portefeuille: null, porte: { code: 'b', libelle: 'Lancement', etat: 'prevue', issue: null, prevue: null, instance: 'comite_dsi' }, score: { fournis: 1, total: 2, pourcent: 50 }, photographie: { date: '2026-12-10', version: 1 } },
      enjeux: { statut: 'inaccessible' }, okr: { statut: 'inaccessible' }, budget: { statut: 'inaccessible' }, porteurs: { statut: 'inaccessible' }, trajectoire: { statut: 'inaccessible' }, decision: { attendus: [], alertes: [] },
    } as const
    const r = await rendu.deckPorteB({ faits, narrationParIa: false, recit: null, libres: [] })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/deck-porte-b')
    expect(vu?.corps).toMatchObject({ narration_par_ia: false, recit: null, libres: [], faits: { garde: { porte: { code: 'b' }, score: { pourcent: 50 }, photographie: { version: 1 } } } })
    const enorme = await rendu.deckPorteB({ faits, narrationParIa: true, recit: null, libres: Array.from({ length: 3 }, () => ({ apres: 'decision', titre: 'x'.repeat(100_000), sousTitre: null, gauche: [], droite: [] })) })
    expect(enorme).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
  })

  it('poste la note d\'arbitrage en snake_case, titres coupés, listes bornées', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const ini = (id: string) => ({ id, titre: 'T'.repeat(400), statut: 'en_instruction', portefeuille: null })
    const r = await rendu.noteArbitrage({
      a: ini('INI-001'), b: ini('INI-002'), photographie: { date: '2026-12-01', version: 1 }, score: 9, seuil: 4, etat: 'qualifiee', qualification: 'conflit',
      signaux: [{ code: 'meme_application', poids: 4, elements: Array.from({ length: 40 }, (_, k) => `APP-${String(k)}`) }],
      dependances: [], decision: { id: 'DEC-001', statut: 'brouillon' }, options: [{ code: 'assumer', initiative: null }],
    })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/note-arbitrage')
    expect(vu?.corps).toMatchObject({ score: 9, seuil: 4, qualification: 'conflit', decision: { id: 'DEC-001' }, photographie: { version: 1 } })
    expect(String((vu?.corps['a'] as { titre: string }).titre).length).toBe(300)
    expect(((vu?.corps['signaux'] as { elements: unknown[] }[])[0] as { elements: unknown[] }).elements.length).toBe(30)
  })

  it('roadmap : faits en snake_case coupés aux bornes du service, vers /rendu/roadmap ; aucun champ retiré n\'est envoyé', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const ligne = (n: number) => ({
      initiative: `INI-${String(n).padStart(3, '0')}`, titre: 'T'.repeat(400), teinte: 2, debut: '2027-T1', duree: 2, situation: 'projetee' as const, dependancesNonTenues: 1,
    })
    const bande = (n: number) => ({ genre: 'portefeuille' as const, code: `p${String(n)}`, libelle: 'L'.repeat(400), lignes: Array.from({ length: 305 }, (_, k) => ligne(k + 1)) })
    const r = await rendu.roadmap({
      photographie: { date: '2026-12-01' }, exercice: 2027, fenetre: { trimestres: ['2027-T1'] },
      bandes: [...Array.from({ length: 101 }, (_, k) => bande(k)), { genre: 'priorite', code: 'p1', libelle: null, lignes: [] }],
      aDater: Array.from({ length: 205 }, (_, k) => ({ initiative: `INI-${String(k + 1).padStart(3, '0')}`, titre: 'T'.repeat(400), portefeuille: null, dateSouhaitee: '2028-T1' })),
    })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/roadmap')
    const corps = vu?.corps as { exercice: number; bandes: { genre: string; libelle: string; lignes: { titre: string; teinte: number; dependances_non_tenues: number; situation: string }[] }[]; a_dater: { titre: string; date_souhaitee: string }[] }
    expect(corps).toMatchObject({ exercice: 2027, langue: 'fr', fenetre: { trimestres: ['2027-T1'] }, photographie: { date: '2026-12-01' } })
    expect(Object.keys(corps).sort()).toEqual(['a_dater', 'bandes', 'client', 'exercice', 'fenetre', 'langue', 'photographie'])
    expect(corps.bandes).toHaveLength(100)
    expect(corps.bandes[0]?.lignes).toHaveLength(300)
    expect(corps.bandes[0]?.lignes[0]).toMatchObject({ teinte: 2, dependances_non_tenues: 1, situation: 'projetee' })
    expect(corps.bandes[0]?.lignes[0]?.titre.length).toBe(300)
    expect(corps.bandes[0]?.libelle.length).toBe(300)
    expect(corps.a_dater).toHaveLength(200)
    expect(corps.a_dater[0]).toMatchObject({ date_souhaitee: '2028-T1' })
    expect(corps.a_dater[0]?.titre.length).toBe(300)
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

  it('poste une slide par objet : type imposé, date, contenu tel quel', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), reponse(200)) })
    const r = await rendu.slideObjet({ type: 'gap', date: '2026-12-10', contenu: { type: 'budget', lignes: [] } })
    expect(r).toEqual({ ok: true, valeur: zip })
    expect(vu?.url).toBe('http://rendu:8000/rendu/slide-objet')
    expect(vu?.corps).toEqual({ langue: 'fr', client: 'defaut', objet: { type: 'gap', lignes: [] }, date: '2026-12-10' })
  })

  it('refuse sans appel un type inconnu ou un corps démesuré', async () => {
    let appels = 0
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async () => (appels++, reponse(200)) })
    expect(await rendu.slideObjet({ type: 'inconnu' as never, contenu: {} })).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
    expect(await rendu.slideObjet({ type: 'gap', contenu: { lignes: 'x'.repeat(1_100_000) } })).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
    expect(appels).toBe(0)
  })

  it('traduit un 422 du service en refus', async () => {
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async () => reponse(422) })
    expect(await rendu.slideObjet({ type: 'gap', contenu: {} })).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
  })
})

describe('RenduDocumentsHttp.lireDiapositive', () => {
  const json = (status: number, corps: unknown): Awaited<ReturnType<Fetch>> => reponse(status, new TextEncoder().encode(JSON.stringify(corps)))
  const service = {
    largeur: 12_192_000, hauteur: 6_858_000, nombre_diapositives: 2,
    formes: [{ id: 2, texte: 'Portail', forme: 'rectangle', x: 10, y: 20, l: 300, h: 100 }],
    connecteurs: [{ depart: 2, arrivee: null, texte: '', sens: 'deux', liaison_depart: 'accroche', liaison_arrivee: 'aucune', texte_voisin: 'Lit' }],
    images: [{ type: 'image/png', octets_base64: Buffer.from([1, 2, 3]).toString('base64'), x: 0, y: 0, l: 5, h: 5 }],
  }

  it('poste le pptx en base64 et rend la diapositive en camelCase', async () => {
    let vu: { url: string; corps: Record<string, unknown> } | undefined
    const rendu = new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async (url, i) => ((vu = { url, corps: JSON.parse(i.body) as Record<string, unknown> }), json(200, service)) })
    const r = await rendu.lireDiapositive({ pptx: zip, diapositive: 2 })
    expect(vu?.url).toBe('http://rendu:8000/lecture/diapositive')
    expect(vu?.corps).toEqual({ pptx_base64: Buffer.from(zip).toString('base64'), diapositive: 2 })
    expect(r.ok && r.valeur.nombreDiapositives).toBe(2)
    expect(r.ok && r.valeur.formes[0]).toEqual({ id: 2, texte: 'Portail', forme: 'rectangle', x: 10, y: 20, l: 300, h: 100 })
    expect(r.ok && r.valeur.connecteurs[0]).toEqual({ depart: 2, arrivee: null, texte: '', sens: 'deux', liaisonDepart: 'accroche', liaisonArrivee: 'aucune', texteVoisin: 'Lit' })
    expect(r.ok && Array.from(r.valeur.images[0]?.octets ?? [])).toEqual([1, 2, 3])
  })

  it('transmet la raison d\'un refus connu, ignore une raison inconnue, refuse une réponse mal formée', async () => {
    const via = (status: number, corps: unknown) => new RenduDocumentsHttp({ url: 'http://rendu:8000', fetch: async () => json(status, corps) }).lireDiapositive({ pptx: zip, diapositive: 1 })
    expect(await via(422, { erreur: 'diapositive_inconnue' })).toEqual({ ok: false, erreur: { code: 'rendu_refuse', raison: 'diapositive_inconnue' } })
    expect(await via(422, { erreur: 'autre' })).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
    expect(await via(200, { ...service, formes: [{ id: 'x' }] })).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
    expect(await via(200, { ...service, connecteurs: [{ ...service.connecteurs[0], sens: 'arriere' }] })).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
    expect(await via(503, {})).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
