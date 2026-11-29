import { describe, expect, it } from 'vitest'
import { err, estErr, estOk, mapResult, ok, type Result } from '../src/index.ts'

describe('Result', () => {
  it('distingue un succès d’une erreur métier', () => {
    const succes: Result<number, string> = ok(2)
    const echec: Result<number, string> = err('refuse')
    expect(estOk(succes)).toBe(true)
    expect(estErr(echec)).toBe(true)
  })

  it('transforme la valeur d’un succès et laisse passer une erreur', () => {
    expect(mapResult(ok(2), (v) => v * 3)).toEqual(ok(6))
    expect(mapResult(err('refuse') as Result<number, string>, (v) => v * 3)).toEqual(err('refuse'))
  })
})
