import { describe, expect, it } from 'vitest'
import { lirePreparationPorte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

describe('lecture de la préparation d\'une porte', () => {
  it('sert qualification, calendrier, lots, chiffrage et documents sans écrire', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: '2027-T4', dureeTrimestres: 2 }))
    const r = await lirePreparationPorte({ ...m.deps, extensions: ['budget', 'architecture'] as never })({ id: 'INI-001' as never, porte: 'b' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- lecture d'une sortie volumineuse, seules les clés vérifiées comptent
    const v = r.valeur as Record<string, any>
    expect(v.porte).toBe('b')
    expect(v.qualification.total).toBe(10)
    expect(v.calendrier.dureeMax).toBe(8)
    expect(v.documentsFournis).toBe(0)
    expect(v.documents).toHaveLength(3)
    expect(v.chiffrage.reference.genre).toBe('estimation_initiale')
  })
  it('refuse une initiative inconnue', async () => {
    const m = monde()
    expect(await lirePreparationPorte(m.deps)({ id: 'INI-099' as never, porte: 'a' })).toMatchObject({ ok: false })
  })
})
