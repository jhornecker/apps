import { describe, expect, it } from 'vitest'
import { definirDirections, lireDirections, ParametrageDirectionsMemoire, PERMISSIONS, type DepsDirections } from '../src/index.ts'
import { monde } from './outils.ts'

const DG = { code: 'dg', libelle: 'Direction générale', active: true }

describe('directions du Paramétrage (RG-PB-08)', () => {
  it('tout rôle lit, seul l\'architecte écrit', async () => {
    expect([...PERMISSIONS.definirDirections]).toEqual(['architecte'])
    const m = monde(['lecteur'])
    const deps: DepsDirections = { ...m.deps, directions: new ParametrageDirectionsMemoire({ directions: [DG] }) }
    expect(await lireDirections(deps)()).toEqual({ ok: true, valeur: { directions: [DG], erreur: null } })
    expect(await definirDirections(deps)({ directions: [] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('remplace la liste, refuse un code en double et une entrée invalide', async () => {
    const m = monde(['architecte'])
    const deps: DepsDirections = { ...m.deps, directions: new ParametrageDirectionsMemoire() }
    expect(await definirDirections(deps)({ directions: [DG] })).toEqual({ ok: true, valeur: { directions: [DG], erreur: null } })
    expect(await definirDirections(deps)({ directions: [DG, DG] })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'code_en_double' } })
    expect(await definirDirections(deps)({ directions: [{ code: 'x y', libelle: '', active: true }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('sans paramétrage branché : liste vide en lecture, refus en écriture', async () => {
    const m = monde(['architecte'])
    expect(await lireDirections(m.deps)()).toEqual({ ok: true, valeur: { directions: [], erreur: null } })
    expect(await definirDirections(m.deps)({ directions: [] })).toMatchObject({ ok: false, erreur: { detail: 'parametrage_indisponible' } })
  })
})
