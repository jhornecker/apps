import { describe, expect, it } from 'vitest'
import { listerObjets, technologies } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const app = (id: string, stack: string[], surcharge: object = {}) => objets.application({ id, titre: `Appli ${id}`, stack, ...surcharge })

const scene = async () => {
  const m = monde()
  await m.poser(
    app('APP-001', ['Java', 'Oracle', 'java']),
    app('APP-002', ['java', 'Kafka']),
    app('APP-003', ['Oracle', 'Cobol']),
    app('APP-004', ['Oracle'], { statut: 'decommissionnee' }),
    app('APP-005', []),
  )
  return m
}

describe('Technologies', () => {
  it('compte les applications par technologie, sans casse, hors décommissionnées, par nombre décroissant puis nom', async () => {
    const r = await technologies((await scene()).deps)()
    expect(r.ok && r.valeur.principales).toEqual([
      { nom: 'Java', nombre: 2 },
      { nom: 'Oracle', nombre: 2 },
      { nom: 'Cobol', nombre: 1 },
      { nom: 'Kafka', nombre: 1 },
    ])
    expect(r.ok && r.valeur.distinctes).toBe(4)
  })

  it('ne retient que les 10 premières', async () => {
    const m = monde()
    await m.poser(app('APP-001', Array.from({ length: 12 }, (_, i) => `T${String(i).padStart(2, '0')}`)))
    const r = await technologies(m.deps)()
    expect(r.ok && r.valeur.principales).toHaveLength(10)
    expect(r.ok && r.valeur.distinctes).toBe(12)
  })

  it('filtre la liste des applications sur une technologie de la pile', async () => {
    const r = await listerObjets((await scene()).deps)({ type: 'application', filtres: { stack: 'JAVA' } })
    expect(r.ok && r.valeur.map((l) => l.id)).toEqual(['APP-001', 'APP-002'])
  })
})
