import { describe, expect, it } from 'vitest'
import { IniId, optionsArbitrage, type InitiativeArbitrage } from '../src/index.ts'

const ini = (n: number, statut = 'en_instruction', nombreLots = 0): InitiativeArbitrage => ({ id: IniId.parse(`INI-00${String(n)}`), statut, nombreLots })

describe('options d’arbitrage', () => {
  it('dépendance non tenue avec écart : décaler la dépendante de l’écart, avancer la prérequise, déroger', () => {
    expect(optionsArbitrage('dependance_non_tenue', [ini(1), ini(2)], 30)).toEqual([
      { code: 'decaler', initiative: 'INI-001', jours: 30 },
      { code: 'avancer', initiative: 'INI-002', jours: 30 },
      { code: 'abandonner', initiative: 'INI-001', jours: null },
      { code: 'abandonner', initiative: 'INI-002', jours: null },
      { code: 'assumer', initiative: null, jours: null },
    ])
  })
  it('écart inconnu ou nul : options sans durée', () => {
    for (const ecart of [null, 0, -3]) {
      const o = optionsArbitrage('dependance_non_tenue', [ini(1), ini(2)], ecart)
      expect(o.every((x) => x.jours === null)).toBe(true)
    }
  })
  it('un écart décimal est tronqué', () => {
    expect(optionsArbitrage('dependance_non_tenue', [ini(1), ini(2)], 12.9)[0]?.jours).toBe(12)
  })
  it('adhérence en conflit : décaler l’une ou l’autre sans durée', () => {
    const o = optionsArbitrage('adherence_conflit', [ini(1), ini(2)], 15)
    expect(o.filter((x) => x.code === 'decaler')).toEqual([{ code: 'decaler', initiative: 'INI-001', jours: null }, { code: 'decaler', initiative: 'INI-002', jours: null }])
    expect(o.some((x) => x.code === 'avancer')).toBe(false)
  })
  it('découper seulement une initiative de plus d’un lot', () => {
    const o = optionsArbitrage('adherence_conflit', [ini(1, 'en_instruction', 3), ini(2, 'en_instruction', 1)], null)
    expect(o.filter((x) => x.code === 'decouper')).toEqual([{ code: 'decouper', initiative: 'INI-001', jours: null }])
  })
  it('une initiative terminée ou abandonnée n’est ni décalée, ni avancée, ni abandonnée, ni découpée', () => {
    const o = optionsArbitrage('dependance_non_tenue', [ini(1, 'cloturee', 4), ini(2, 'abandonnee', 4)], 10)
    expect(o).toEqual([{ code: 'assumer', initiative: null, jours: null }])
  })
  it('est déterministe et sans doublon', () => {
    const a = optionsArbitrage('adherence_conflit', [ini(1, 'decidee', 2), ini(2, 'brouillon', 2)], 5)
    expect(optionsArbitrage('adherence_conflit', [ini(1, 'decidee', 2), ini(2, 'brouillon', 2)], 5)).toEqual(a)
    expect(new Set(a.map((x) => `${x.code}:${x.initiative ?? ''}`)).size).toBe(a.length)
  })
})
