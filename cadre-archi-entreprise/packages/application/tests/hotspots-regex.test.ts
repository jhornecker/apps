import { describe, expect, it } from 'vitest'
import { numeroFinal } from '@cadre/domaine'
import { motifCellule, tableauDepuisTexte } from '../src/chat/tableau/texte.ts'

// TECH-E02-F03 : une entrée piégée (cellule ou texte collé) ne bloque pas le serveur.
const chrono = (f: () => unknown): number => {
  const debut = Date.now()
  f()
  return Date.now() - debut
}

describe('regex appliquées à une entrée externe (hotspots S5852)', () => {
  it('une cellule de 50 000 chiffres et espaces sans unité est lue en moins de 50 ms', () => {
    const piege = `1${' 1'.repeat(25_000)}x`
    expect(chrono(() => motifCellule(piege))).toBeLessThan(50)
    expect(motifCellule('1 200 k€')).toBe('montant')
  })

  it('une ligne collée « ID : » suivie de 50 000 espaces est lue en moins de 50 ms', () => {
    const piege = `INI-001 :${' '.repeat(50_000)}x\nINI-002 : valeur`
    expect(chrono(() => tableauDepuisTexte(piege))).toBeLessThan(50)
  })

  it('numeroFinal lit le numéro de fin sans regex, en temps linéaire', () => {
    expect([numeroFinal('INI-012'), numeroFinal('IMP-2027-3'), numeroFinal('P-'), numeroFinal('')]).toEqual([12, 3, 0, 0])
    expect(chrono(() => numeroFinal(`${'1'.repeat(50_000)}a`))).toBeLessThan(50)
  })
})
