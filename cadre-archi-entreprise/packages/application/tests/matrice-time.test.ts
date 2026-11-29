import { describe, expect, it } from 'vitest'
import { matriceTime } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const app = (id: string, surcharge: object = {}) => objets.application({ id, titre: `Appli ${id}`, ...surcharge })

const scene = async () => {
  const m = monde()
  await m.poser(
    app('APP-002', { time: 'invest', adequationFonctionnelle: 5, santeTechnique: 4 }),
    app('APP-001', { time: 'migrate', adequationFonctionnelle: 4, santeTechnique: 2 }),
    app('APP-003', { time: 'invest', adequationFonctionnelle: 2, santeTechnique: 2 }),
    app('APP-004', { time: 'tolerate', adequationFonctionnelle: 2, santeTechnique: 5 }),
    app('APP-005', { time: 'eliminate' }),
    app('APP-006'),
    app('APP-007', { statut: 'decommissionnee', time: 'eliminate' }),
  )
  return m
}

describe('MatriceTime', () => {
  it('place chaque application dans le quadrant de son classement enregistré, triée par ID', async () => {
    const r = await matriceTime((await scene()).deps)()
    const ids = (q: 'migrate' | 'invest' | 'eliminate' | 'tolerate') => (r.ok ? r.valeur.quadrants[q].map((p) => p.id) : [])
    expect(ids('migrate')).toEqual(['APP-001'])
    expect(ids('invest')).toEqual(['APP-002', 'APP-003'])
    expect(ids('tolerate')).toEqual(['APP-004'])
    expect(ids('eliminate')).toEqual(['APP-005'])
  })

  it('range les applications sans classement à part et exclut les décommissionnées', async () => {
    const r = await matriceTime((await scene()).deps)()
    expect(r.ok && r.valeur.nonClassees.map((p) => p.id)).toEqual(['APP-006'])
    expect(r.ok && r.valeur.total).toBe(6)
  })

  it('signale l’écart quand les notes disent un autre quadrant, jamais quand une note manque', async () => {
    const r = await matriceTime((await scene()).deps)()
    const parId = Object.fromEntries((r.ok ? Object.values(r.valeur.quadrants).flat() : []).map((p) => [p.id, p]))
    expect(parId['APP-003']?.ecart).toBe(true)
    expect(parId['APP-001']?.ecart).toBe(false)
    expect(parId['APP-005']).toMatchObject({ ecart: false, adequationFonctionnelle: null, santeTechnique: null })
  })

  it('une matrice vide reste valide', async () => {
    const r = await matriceTime(monde().deps)()
    expect(r.ok && r.valeur).toEqual({ total: 0, quadrants: { migrate: [], invest: [], eliminate: [], tolerate: [] }, nonClassees: [] })
  })

  it('est ouverte à tout rôle reconnu', async () => {
    for (const role of ['lecteur', 'porteur', 'decideur'] as const) expect((await matriceTime(monde([role]).deps)()).ok).toBe(true)
  })
})
