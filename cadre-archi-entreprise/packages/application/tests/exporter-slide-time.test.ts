import { describe, expect, it } from 'vitest'
import { donneesSlideTime } from '../src/requetes/exporter-slide-time.ts'
import type { CarteTime } from '../src/requetes/notation-ecrans-sorties.ts'
import { bulleTime } from '../src/requetes/carte-time-geometrie.ts'
import { exporterSlideTime, lireCarteTime, nomExportSlideTime } from '../src/index.ts'
import { mondeParc } from './parc-fictif.ts'

// La slide TIME rend la carte TIME : mêmes points, bulles placées avec la géométrie de l'écran, panneaux, légende.

type Pt = { titre: string; sous_titre: string; cx: number; cy: number; r: number; ton: string; inconnu: boolean; a_revoir: boolean; decide: string | null }
type Pan = { titre: string; badge: number; lignes: string[] }

describe('exporterSlideTime : carte TIME par le port RenduDocuments', () => {
  it('rend les points de la carte, les panneaux et la légende', async () => {
    const m = await mondeParc()
    const r = await exporterSlideTime(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideTime(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('time')
    const points = (f?.contenu['points'] ?? []) as Pt[]
    expect(points.map((p) => p.sous_titre)).toEqual(['APP-001', 'APP-002', 'APP-003', 'APP-004', 'APP-005', 'APP-006', 'APP-007', 'APP-008'])
    expect(points.find((p) => p.sous_titre === 'APP-001')).toMatchObject({ ton: 'rouge', a_revoir: true, decide: 'Migrate', inconnu: false })
    expect(points.find((p) => p.sous_titre === 'APP-004')?.inconnu).toBe(true)
    const panneaux = (f?.contenu['panneaux'] ?? []) as Pan[]
    expect(panneaux.map((p) => [p.titre, p.badge])).toEqual([['Non placées', 2], ['À revoir', 4], ['Écart proposé / décidé', 1]])
    expect(panneaux[0]?.lignes[0]).toBe('APP-009 Application mobile terrain : pas de santé ni d\'adéquation')
    expect(panneaux[2]?.lignes[0]).toBe('APP-001 ERP gestion commerciale : Eliminate → Migrate')
    expect(f?.contenu['sous_titre']).toBe('10 applications · 8 placées · 2 non placées · 1 écart TIME')
  })

  it('les filtres de l\'écran s\'appliquent à l\'export ; une erreur du rendu est relayée', async () => {
    const m = await mondeParc()
    await exporterSlideTime(m.deps)({ domaine: 'Ventes', criticite: 'haute' })
    const points = (m.rendu.slidesObjet[0]?.contenu['points'] ?? []) as Pt[]
    expect(points.map((p) => p.sous_titre)).toEqual(['APP-001', 'APP-002'])
    expect(await exporterSlideTime(m.deps)({ criticite: 'extreme' })).toMatchObject({ ok: false, erreur: { chemin: 'criticite' } })
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideTime(m.deps)()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })

  it('des bulles de mêmes notes en bord de grille restent dans la vue 780 × 560 (sinon le rendu les refuse : erreur 502)', () => {
    const point = (i: number, rang: number) => ({ titre: `A${i}`, application: `APP-${i}`, sante: 5, adequation: 5.9, rayon: 40, rang, ecart: false, decide: null, criticite: 'haute', aRevoir: false })
    const carte = { points: [0, 1, 2, 3].map((i) => point(i, i)), nonPlacees: [], aRevoir: [], ecarts: [], compteurs: { applications: 4, placees: 4, nonPlacees: 0, ecarts: 0 } } as unknown as CarteTime
    const points = donneesSlideTime(carte, '2026-12-16').contenu['points'] as Pt[]
    expect(points).toHaveLength(4)
    for (const p of points) { expect(p.cx).toBeGreaterThanOrEqual(0); expect(p.cx).toBeLessThanOrEqual(780); expect(p.cy).toBeGreaterThanOrEqual(0); expect(p.cy).toBeLessThanOrEqual(560) }
  })

  it('un gros parc : le rayon d\'une bulle reste dans les bornes du service de rendu (2 à 60), sinon 422 puis 502 à l\'écran', () => {
    const point = (i: number, rayon: number) => ({ titre: `A${i}`, application: `APP-${i}`, sante: 3, adequation: 3, rayon, rang: 0, ecart: false, decide: null, criticite: 'basse', aRevoir: false })
    const carte = { points: [point(1, 97.4), point(2, 0.5)], nonPlacees: [], aRevoir: [], ecarts: [], compteurs: { applications: 2, placees: 2, nonPlacees: 0, ecarts: 0 } } as unknown as CarteTime
    const points = donneesSlideTime(carte, '2026-12-16').contenu['points'] as Pt[]
    expect(points.map((p) => p.r)).toEqual([60, 2])
  })

  it('la géométrie est celle de l\'écran (valeurs relevées sur `front/app/utils/carte-time.ts`, parc fictif)', async () => {
    const m = await mondeParc()
    const lu = await lireCarteTime(m.deps)()
    if (!lu.ok) throw new Error('carte attendue')
    const calcule = lu.valeur.points.map((p) => { const b = bulleTime(p, lu.valeur.points); return [p.application, b.cx, b.cy, b.r, b.inconnu, b.etiquette] })
    expect(calcule).toEqual(ECRAN)
  })
})

// Positions rendues par `bulle()` du front pour le parc fictif : si l'écran change, ces valeurs et `carte-time-geometrie.ts` changent ensemble.
const ECRAN = [["APP-001", 247.8, 348.42105263157896, 16, false, {"x": 217.8, "y": 349.42105263157896, "ancre": "end"}], ["APP-002", 415, 264.2105263157895, 20.6, false, {"x": 443.6, "y": 265.2105263157895, "ancre": "start"}], ["APP-003", 553, 180.00000000000003, 9.8, false, {"x": 570.8, "y": 181.00000000000003, "ancre": "start"}], ["APP-004", 415, 95.78947368421055, 10, true, {"x": 415, "y": 121.78947368421055, "ancre": "middle"}], ["APP-005", 553, 348.42105263157896, 8, false, {"x": 569, "y": 349.42105263157896, "ancre": "start"}], ["APP-006", 306.2, 348.42105263157896, 25.2, false, {"x": 339.4, "y": 349.42105263157896, "ancre": "start"}], ["APP-007", 277, 180.00000000000003, 8, false, {"x": 277, "y": 204.00000000000003, "ancre": "middle"}], ["APP-008", 691, 95.78947368421055, 33.9, false, {"x": 649.1, "y": 96.78947368421055, "ancre": "end"}]]
