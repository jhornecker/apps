import { describe, expect, it } from 'vitest'
import { Cliche, ClicheId } from '../src/index.ts'

// UX-E12-L3 (F06) : un cliché n'est plus qu'un snapshot d'exercice budgétaire ; la partie « roadmap » est retirée, `budget` est requis.

const BUDGET = {
  exercice: 'EXE-2027', enveloppe: 3_000_000, fraisStructure: null, runExistant: null, portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000 }], initiatives: [], buildExercice: 0,
}
const SNAPSHOT = { id: 'CLI-2026-01', date: '2026-12-01', auteur: 'a.durand', motif: 'Ouverture de l\'exercice 2027', horodatage: '2026-12-01T09:00:00.000Z', nature: 'ouverture_exercice', officiel: true, restaure: null, budget: BUDGET }

describe('Cliche : snapshot d\'exercice (UX-E12-F06)', () => {
  it('accepte le snapshot d\'ouverture : budget, nature, officiel', () => {
    expect(Cliche.parse(SNAPSHOT)).toMatchObject({ id: 'CLI-2026-01', nature: 'ouverture_exercice', officiel: true, restaure: null })
  })
  it('refuse un cliché sans budget', () => {
    const { budget, ...sans } = SNAPSHOT
    void budget
    expect(Cliche.safeParse(sans).success).toBe(false)
    expect(Cliche.safeParse({ ...SNAPSHOT, budget: null }).success).toBe(false)
  })
  it('refuse une clé de l\'ancienne partie roadmap', () => {
    for (const cle of ['composition', 'etat', 'simules', 'nonArbitres', 'portefeuilles', 'initiatives', 'verdicts']) {
      expect(Cliche.safeParse({ ...SNAPSHOT, [cle]: [] }).success, cle).toBe(false)
    }
  })
  it('les champs de snapshot ont leurs défauts : un snapshot d\'avant les champs nouveaux reste valide', () => {
    const { horodatage, nature, officiel, restaure, ...avant } = SNAPSHOT
    void [horodatage, nature, officiel, restaure]
    expect(Cliche.parse(avant)).toMatchObject({ horodatage: null, nature: 'manuel', officiel: false, restaure: null })
  })
  it('officiel exige la nature ouverture_exercice ou cloture_exercice', () => {
    expect(Cliche.safeParse({ ...SNAPSHOT, nature: 'manuel', officiel: true }).success).toBe(false)
    expect(Cliche.safeParse({ ...SNAPSHOT, nature: 'cloture_exercice', officiel: true }).success).toBe(true)
  })
  it('restaure non nul ⇔ nature avant_restauration (ancien snapshot, lu seulement)', () => {
    const base = { ...SNAPSHOT, officiel: false }
    expect(Cliche.safeParse({ ...base, nature: 'avant_restauration', restaure: 'CLI-2026-02' }).success).toBe(true)
    expect(Cliche.safeParse({ ...base, nature: 'avant_restauration', restaure: null }).success).toBe(false)
    expect(Cliche.safeParse({ ...base, nature: 'manuel', restaure: 'CLI-2026-02' }).success).toBe(false)
  })
  it('le schéma refuse un champ en trop, un motif vide ou trop long, un ID mal formé', () => {
    for (const faux of [{ extra: 1 }, { motif: '  ' }, { id: 'CLI-26-1' }, { motif: 'x'.repeat(501) }]) expect(Cliche.safeParse({ ...SNAPSHOT, ...faux }).success, JSON.stringify(faux)).toBe(false)
    expect(ClicheId.safeParse('CLI-2026-01').success).toBe(true)
    expect(ClicheId.safeParse('CLI-2026-1/../x').success).toBe(false)
  })
})
