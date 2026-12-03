import { describe, expect, it } from 'vitest'
import { annulerDernierGeste, appliquerEcartsAuxPlacements, appliquerGestes, BrouillonRoadmap, JOURNAL_BROUILLON_MAX, prochainGroupe, retablirGeste, type EcartBrouillon, type GesteBrouillon } from '../src/index.ts'

const vide = (): BrouillonRoadmap => BrouillonRoadmap.parse({ nom: 'N', creePar: 'a', creeLe: '2026-12-03T10:00:00Z', modifieLe: '2026-12-03T10:00:00Z', version: 1, empreinteVigueur: 'h', ecarts: [], journal: [], curseur: 0, postits: [] })
const ecart = (initiative: string, debut: string | null, fin: string | null = null, annulee = false) => ({ initiative, debut, fin, annulee }) as EcartBrouillon
const geste = (avant: EcartBrouillon | null, apres: EcartBrouillon | null, groupe: number | null = null): GesteBrouillon =>
  ({ type: 'ecart', groupe, initiative: (apres ?? avant)?.initiative as never, avant, apres, date: '2026-12-03T10:00:00Z', auteur: 'a' })

describe('écarts sur les placements', () => {
  const vigueur = { 'INI-001': { debut: '2027-T1', duree: 4 }, 'INI-002-L1': { debut: '2027-T1', duree: 1 }, 'INI-002-L2': { debut: '2027-T2', duree: 2 } }
  it('décale tous les placements d\'une initiative', () => {
    const r = appliquerEcartsAuxPlacements(vigueur, [ecart('INI-001', '2028-T1', '2028-T4')])
    expect(r['INI-001']).toEqual({ debut: '2028-T1', duree: 4 })
  })
  it('redimensionne : la fin allonge les lots qui finissaient avec l\'initiative', () => {
    const r = appliquerEcartsAuxPlacements(vigueur, [ecart('INI-002', null, '2028-T1')])
    expect(r['INI-002-L1']).toEqual({ debut: '2027-T1', duree: 1 })
    expect(r['INI-002-L2']).toEqual({ debut: '2027-T2', duree: 4 })
  })
  it('une initiative annulée n\'est plus placée ; les autres sont intactes', () => {
    const r = appliquerEcartsAuxPlacements(vigueur, [ecart('INI-002', null, null, true)])
    expect(Object.keys(r)).toEqual(['INI-001'])
  })
  it('sans placement en vigueur, l\'écart de dates est sans effet', () => {
    expect(appliquerEcartsAuxPlacements(vigueur, [ecart('INI-009', '2030-T1')])).toEqual(vigueur)
  })
})

describe('journal des gestes', () => {
  it('annule, rétablit, et oublie le rétablissable après un nouveau geste', () => {
    let b = appliquerGestes(vide(), [geste(null, ecart('INI-001', '2027-T2'))])
    b = appliquerGestes(b, [geste(ecart('INI-001', '2027-T2'), ecart('INI-001', '2027-T3'))])
    expect(b.curseur).toBe(2)
    const a = annulerDernierGeste(b, 'd')
    expect(a?.ecarts[0]?.debut).toBe('2027-T2')
    expect(retablirGeste(a as BrouillonRoadmap, 'd')?.ecarts[0]?.debut).toBe('2027-T3')
    const c = appliquerGestes(a as BrouillonRoadmap, [geste(ecart('INI-001', '2027-T2'), ecart('INI-001', '2027-T4'))])
    expect(c.journal).toHaveLength(2)
    expect(retablirGeste(c, 'd')).toBeNull()
  })
  it('12 gestes, 3 annulations : les 3 derniers sont défaits et rétablissables', () => {
    let b = vide()
    for (let i = 1; i <= 12; i++) b = appliquerGestes(b, [geste(i === 1 ? null : ecart('INI-001', `2027-T${String(((i - 2) % 4) + 1)}`), ecart('INI-001', `2027-T${String(((i - 1) % 4) + 1)}`, i === 12 ? '2030-T4' : null))])
    for (let i = 0; i < 3; i++) b = annulerDernierGeste(b, 'd') as BrouillonRoadmap
    expect(b.curseur).toBe(9)
    expect(b.journal).toHaveLength(12)
  })
  it('un geste sans effet n\'entre pas au journal', () => {
    expect(appliquerGestes(vide(), [geste(null, null)]).journal).toEqual([])
  })
  it('un groupe s\'annule d\'un coup', () => {
    let b = appliquerGestes(vide(), [geste(null, ecart('INI-001', '2027-T2')), geste(null, ecart('INI-002', '2027-T2'))])
    const g = prochainGroupe(b)
    b = appliquerGestes(b, [geste(ecart('INI-001', '2027-T2'), null, g), geste(ecart('INI-002', '2027-T2'), null, g)])
    expect(b.ecarts).toEqual([])
    expect(annulerDernierGeste(b, 'd')?.ecarts).toHaveLength(2)
  })
  it('le journal est plafonné : le plus ancien est oublié', () => {
    let b = vide()
    for (let i = 0; i < JOURNAL_BROUILLON_MAX + 5; i++) b = appliquerGestes(b, [geste(i % 2 === 0 ? null : ecart('INI-001', '2027-T1'), i % 2 === 0 ? ecart('INI-001', '2027-T1') : null)])
    expect(b.journal).toHaveLength(JOURNAL_BROUILLON_MAX)
    expect(b.curseur).toBe(JOURNAL_BROUILLON_MAX)
  })
})
