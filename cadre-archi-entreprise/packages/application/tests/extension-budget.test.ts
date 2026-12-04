import { describe, expect, it } from 'vitest'
import { budgetActif, champsSansBudgetInactive, exigerBudget } from '../src/index.ts'

describe('extension Budget (UX-E04)', () => {
  it('est inactive par défaut : extension_inactive pour budget', () => {
    expect(budgetActif({})).toBe(false)
    expect(exigerBudget({})).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect(exigerBudget({ extensions: ['architecture', 'capacite'] }).ok).toBe(false)
  })

  it('est active quand la liste la contient', () => {
    expect(budgetActif({ extensions: ['architecture', 'budget'] })).toBe(true)
    expect(exigerBudget({ extensions: ['budget'] })).toEqual({ ok: true, valeur: true })
  })

  it('retire les champs budget des champs modifiables quand elle est inactive', () => {
    const champs = ['titre', 'demarrage', 'statutBudget', 'corps']
    expect(champsSansBudgetInactive({}, champs)).toEqual(['titre', 'corps'])
    expect(champsSansBudgetInactive({ extensions: ['budget'] }, champs)).toEqual(champs)
  })
})
