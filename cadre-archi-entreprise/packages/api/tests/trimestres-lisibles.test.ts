import { describe, expect, it } from 'vitest'
import { trimestresEnCode, trimestresLisibles } from '../src/trimestres-lisibles.ts'

describe('trimestres lisibles dans les tools', () => {
  it('une valeur qui est un trimestre devient « T3 2027 »', () => {
    expect(trimestresLisibles(JSON.stringify({ debut: '2027-T3', fin: '2028-T1' }))).toBe('{"debut":"T3 2027","fin":"T1 2028"}')
  })
  it('un identifiant ou une phrase qui cite un code ne change pas', () => {
    const texte = JSON.stringify({ campagne: 'EXE-2027-T1', titre: 'Décaler au 2027-T3' })
    expect(trimestresLisibles(texte)).toBe(texte)
  })
  it('les critères de chercher reviennent au code', () => {
    expect(trimestresEnCode({ criteres: { plages: [{ colonne: 'echeance', de: 'T3 2027', a: 't4  2027' }], egalite: { dateSouhaitee: 'T1 2028' } } }))
      .toEqual({ criteres: { plages: [{ colonne: 'echeance', de: '2027-T3', a: '2027-T4' }], egalite: { dateSouhaitee: '2028-T1' } } })
    expect(trimestresEnCode({ agregat: 'initiative', limite: 5 })).toEqual({ agregat: 'initiative', limite: 5 })
  })
})
