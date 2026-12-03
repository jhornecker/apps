import { describe, expect, it } from 'vitest'
import { debutDeDemarrage, Demarrage, demarrageAbsolu, DemarrageSaisi, Initiative, placementsSouhaites, sansDemarrageVide } from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'

// UX-E03-F08 : le démarrage décidé.
describe('demarrage', () => {
  it('accepte un trimestre absolu ou « année suivante », refuse le reste', () => {
    expect(Demarrage.safeParse('2026-T2').success).toBe(true)
    expect(Demarrage.safeParse('annee_suivante').success).toBe(true)
    expect(Demarrage.safeParse('T2').success).toBe(false)
    expect(DemarrageSaisi.safeParse('T2').success).toBe(true)
    expect(DemarrageSaisi.safeParse('2026-T5').success).toBe(false)
  })
  it('T1 à T4 s’interprètent par rapport à l’année en cours', () => {
    expect(demarrageAbsolu('T3', 2026)).toBe('2026-T3')
    expect(demarrageAbsolu('2027-T1', 2026)).toBe('2027-T1')
    expect(demarrageAbsolu('annee_suivante', 2026)).toBe('annee_suivante')
  })
  it('année suivante = premier trimestre de l’année suivante, à affiner', () => {
    expect(debutDeDemarrage('annee_suivante', 2026)).toEqual({ debut: '2027-T1', decide: false })
    expect(debutDeDemarrage('2026-T2', null)).toEqual({ debut: '2026-T2', decide: true })
    expect(debutDeDemarrage('annee_suivante', null)).toBeNull()
    expect(debutDeDemarrage(null, 2026)).toBeNull()
  })
  it('facultatif sur l’initiative, nul par défaut', () => {
    expect(Initiative.parse({ ...INITIATIVE, liens: [] }).demarrage).toBeNull()
  })
  it('sansDemarrageVide retire la clé vide d’une initiative seulement', () => {
    expect(sansDemarrageVide({ type: 'initiative', demarrage: null, a: 1 })).toEqual({ type: 'initiative', a: 1 })
    expect(sansDemarrageVide({ type: 'initiative', demarrage: '2026-T2' })).toEqual({ type: 'initiative', demarrage: '2026-T2' })
  })
  it('placementsSouhaites : le démarrage prime sur la date souhaitée', () => {
    const base = { id: 'INI-001' as never, statut: 'en_instruction', portefeuille: 'digital', lots: [], dureeTrimestres: 2 }
    expect(placementsSouhaites([{ ...base, dateSouhaitee: '2027-T3', demarrage: '2026-T2' }], 'digital')).toEqual([{ lot: 'INI-001', debut: '2026-T2', duree: 2 }])
    expect(placementsSouhaites([{ ...base, dateSouhaitee: '2027-T3', demarrage: 'annee_suivante' }], 'digital', '2026-12-03')[0]?.debut).toBe('2027-T1')
  })
})
