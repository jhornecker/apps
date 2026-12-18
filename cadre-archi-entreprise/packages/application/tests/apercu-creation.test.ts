import { describe, expect, it } from 'vitest'
import { previsualiserCreation } from '../src/index.ts'
import { etapesCreation, trimestresProposes } from '@cadre/domaine'
import { monde, objets } from './outils.ts'

describe('aperçu de la création (wizard du porteur)', () => {
  it('liste les cinq étapes dans l\'ordre C1 et propose 8 trimestres', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', titre: 'Portail client', portefeuille: 'digital' }))
    const r = await previsualiserCreation(m.deps)({ titre: 'Portail client', description: 'Portail client' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.etapes.map((e) => e.code)).toEqual(['quoi', 'que_fait_on', 'pourquoi', 'combien', 'recapitulatif'])
    expect(r.valeur.dureeMax).toBe(8)
    expect(r.valeur.trimestresProposes.length).toBeGreaterThan(0)
  })

  it('le placement reste vide sans taille ni notes', async () => {
    const m = monde()
    const r = await previsualiserCreation(m.deps)({})
    expect(r.ok).toBe(true)
    if (r.ok) { expect(r.valeur.placement.cout).toBeNull(); expect(r.valeur.placement.quadrant).toBeNull() }
  })

  it('refuse une reprise inconnue', async () => {
    const m = monde()
    expect(await previsualiserCreation(m.deps)({ reprise: 'INI-099' })).toMatchObject({ ok: false })
  })

  it('domaine : trimestresProposes et etapesCreation exportés', () => {
    expect(trimestresProposes('2027-01-05', 8)).toHaveLength(8)
    expect(typeof etapesCreation).toBe('function')
  })
})
