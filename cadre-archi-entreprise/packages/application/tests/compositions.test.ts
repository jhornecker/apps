import { describe, expect, it } from 'vitest'
import type { CmpId } from '@cadre/domaine'
import { enregistrerComposition, lireRoadmap, listerCompositions, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }] })
const avecParam = (m: Monde) => ({ ...m.deps, portefeuilles: PARAM })
const jeu = (m: Monde) =>
  m.poser(
    objets.initiative({ id: 'INI-001', portefeuille: 'digital', dateSouhaitee: '2027-T1' }), objets.initiative({ id: 'INI-002', portefeuille: 'finance', dateSouhaitee: '2027-T3' }),
    objets.scenario({ id: 'SCN-001', statut: 'elu', placements: [{ lot: 'INI-001', debut: '2028-T1', duree: 1 }] }),
    objets.scenario({ id: 'SCN-002', statut: 'brouillon', placements: [{ lot: 'INI-001', debut: '2029-T1', duree: 1 }] }),
    objets.scenario({ id: 'SCN-003', statut: 'archive' }),
  )

describe('lireRoadmap : composition par défaut et simulée (F02)', () => {
  it('par défaut : dates des initiatives (UX-E12-F01), un scénario élu n\'y change rien ; état non arbitrée tant qu\'une initiative est à dater ; sélecteurs sans archives', async () => {
    const m = monde(['lecteur']); await jeu(m)
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', dateSouhaitee: '2027-T1', demarrage: '2027-T2' }))
    const r = await lireRoadmap(avecParam(m))()
    expect(r.ok && r.valeur).toMatchObject({
      etat: 'non_arbitree', composition: null, raisons: { simules: [], nonArbitres: ['finance'] },
      portefeuilles: [{ portefeuille: 'digital', source: { type: 'initiatives' }, elu: 'SCN-001', placements: [{ lot: 'INI-001', debut: '2027-T2', duree: 1 }] }, { portefeuille: 'finance', source: { type: 'initiatives' }, placements: [] }],
    })
    expect(r.ok && r.valeur.choix[0]?.scenarios.map((s) => s.id)).toEqual(['SCN-001', 'SCN-002'])
    expect(r.ok && r.valeur.choix[1]?.scenarios).toEqual([])
  })
  it('simulation : un scénario non élu choisi donne `simulee`, rien n\'est écrit', async () => {
    const m = monde(); await jeu(m)
    const r = await lireRoadmap(avecParam(m))({ selection: [{ portefeuille: 'digital', choix: 'SCN-002' as never }] })
    expect(r.ok && r.valeur).toMatchObject({ etat: 'simulee', raisons: { simules: ['digital'] }, portefeuilles: [{ placements: [{ debut: '2029-T1' }] }, {}] })
    expect((await m.depot.lister('scenario')).map((s) => s.statut)).toEqual(['elu', 'brouillon', 'archive'])
  })
  it('officielle quand aucune initiative n\'est à dater (sans aucun scénario)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: '2027-T1' }), objets.initiative({ id: 'INI-002', portefeuille: 'finance', demarrage: '2027-T3' }))
    expect((await lireRoadmap(avecParam(m))()).ok && (await lireRoadmap(avecParam(m))())).toMatchObject({ valeur: { etat: 'officielle' } })
  })
  it('portefeuilles cités par les scénarios ou les initiatives mais absents du paramétrage : ajoutés après ceux du paramétrage', async () => {
    const m = monde(); await m.poser(objets.scenario({ portefeuille: 'data' }), objets.initiative({ portefeuille: 'zeta' }))
    const r = await lireRoadmap(avecParam(m))()
    expect(r.ok && r.valeur.portefeuilles.map((p) => p.portefeuille)).toEqual(['digital', 'finance', 'data', 'zeta'])
  })
  it('refuse une sélection mal formée, ou sélection et composition ensemble ; composition absente : introuvable', async () => {
    const m = monde()
    expect(await lireRoadmap(avecParam(m))({ selection: [{ portefeuille: '../x', choix: 'souhaite' }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireRoadmap(avecParam(m))({ selection: [], composition: 'CMP-2026-01' })).toMatchObject({ ok: false, erreur: { detail: 'selection_ou_composition' } })
    expect(await lireRoadmap(avecParam(m))({ composition: 'CMP-2026-01' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireRoadmap(avecParam(m))({ composition: '../x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('enregistrerComposition : enregistrable et partageable', () => {
  it('écrit une fois, numérote dans l\'année, relue par son ID avec un état recalculé à la lecture', async () => {
    const m = monde(['porteur']); await jeu(m)
    const a = await enregistrerComposition(avecParam(m))({ titre: 'Comité DSI', selection: [{ portefeuille: 'digital', choix: 'SCN-002' as never }] })
    const b = await enregistrerComposition(avecParam(m))({ titre: 'Autre', selection: [] })
    expect(a).toMatchObject({ ok: true, valeur: { id: 'CMP-2026-01', titre: 'Comité DSI', auteur: 'a.durand', date: '2026-11-29' } })
    expect(b.ok && b.valeur.id).toBe('CMP-2026-02')
    const r = await lireRoadmap(avecParam(m))({ composition: 'CMP-2026-01' })
    expect(r.ok && r.valeur).toMatchObject({ etat: 'simulee', composition: { id: 'CMP-2026-01', titre: 'Comité DSI' } })
    // Le scénario change après l'enregistrement : l'état suit, la composition enregistrée ne bouge pas.
    await m.poser(objets.scenario({ id: 'SCN-002', statut: 'archive' }))
    const apres = await lireRoadmap(avecParam(m))({ composition: 'CMP-2026-01' })
    expect(apres.ok && apres.valeur.portefeuilles[0]).toMatchObject({ alerte: 'choix_invalide', source: { type: 'initiatives' } })
    expect((await m.deps.compositions.lire('CMP-2026-01'))?.selection).toEqual([{ portefeuille: 'digital', choix: 'SCN-002' }])
  })
  it('liste, plus récentes d\'abord ; deux enregistrements simultanés ont deux ID', async () => {
    const m = monde()
    await Promise.all([1, 2, 3].map((n) => enregistrerComposition(avecParam(m))({ titre: `C${String(n)}`, selection: [] })))
    const l = await listerCompositions(avecParam(m))()
    expect(l.ok && l.valeur.map((c) => c.id)).toEqual(['CMP-2026-03', 'CMP-2026-02', 'CMP-2026-01'])
  })
  it('refuse titre vide, portefeuille en double, choix mal formé ; dépôt absent : erreur claire', async () => {
    const m = monde()
    expect(await enregistrerComposition(avecParam(m))({ titre: ' ', selection: [] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await enregistrerComposition(avecParam(m))({ titre: 'x', selection: [{ portefeuille: 'a', choix: 'souhaite' }, { portefeuille: 'a', choix: 'souhaite' }] })).toMatchObject({ ok: false, erreur: { detail: 'portefeuille_en_double' } })
    expect(await enregistrerComposition(avecParam(m))({ titre: 'x', selection: [{ portefeuille: 'a', choix: 'INI-001' as never }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await enregistrerComposition({ ...avecParam(m), compositions: undefined })({ titre: 'x', selection: [] })).toMatchObject({ ok: false, erreur: { detail: 'depot_absent' } })
  })
  it('lecteur et décideur n\'enregistrent pas ; tout rôle lit et liste', async () => {
    for (const roles of [['lecteur'], ['decideur']] as const) expect(await enregistrerComposition(avecParam(monde(roles)))({ titre: 'x', selection: [] }), roles.join()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const m = monde(['lecteur'])
    expect((await listerCompositions(avecParam(m))()).ok).toBe(true)
    expect((await lireRoadmap(avecParam(m))()).ok).toBe(true)
  })
  it('un ID de composition valide n\'est jamais confondu avec un autre type', async () => {
    const m = monde()
    expect(await lireRoadmap(avecParam(m))({ composition: 'CMP-2026-1' as CmpId })).toMatchObject({ ok: false })
  })
})
