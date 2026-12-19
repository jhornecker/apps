import { describe, expect, it } from 'vitest'
import { idsAnnuaireDes } from '../src/index.ts'

// M7 (test Haiku N4) : un porteur resté en texte sous forme d'identifiant d'annuaire (UUID) se cherche aussi dans l'annuaire, pour s'afficher par son nom.
describe('idsAnnuaireDes', () => {
  it('garde la forme annuaire et un UUID en texte, pas un texte ordinaire', () => {
    const uuid = '59e14adf-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
    expect(idsAnnuaireDes([{ annuaire: 'abc' }, uuid, 'Direction commerciale', null])).toEqual(['abc', uuid])
  })
})
