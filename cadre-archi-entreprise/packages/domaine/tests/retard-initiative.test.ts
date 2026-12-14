import { describe, expect, it } from 'vitest'
import type { IniId, LotIniId } from '../src/id.ts'
import { retardInitiative, type InitiativeRetard } from '../src/retard-initiative.ts'
import type { Trimestre } from '../src/temps.ts'

const lot = (n: number, surcharge: Partial<InitiativeRetard['lots'][number]> = {}) => ({ id: `INI-001-L${String(n)}` as LotIniId, statut: 'planifie', dureeTrimestres: 1, ...surcharge })
const ini = (surcharge: Partial<InitiativeRetard> = {}): InitiativeRetard => ({
  id: 'INI-001' as IniId, statut: 'en_realisation', demarrage: '2026-T1' as Trimestre, dureeTrimestres: 2, dateSouhaitee: null, lots: [], ...surcharge,
})
// 2026-12-14 : le trimestre du jour est 2026-T4.
const JOUR = '2026-12-14'

describe('retardInitiative', () => {
  it('échéance dépassée : la fin calculée (début + durée − 1) précède le trimestre du jour', () => {
    expect(retardInitiative(ini(), JOUR)).toEqual({ enRetard: true, motif: 'echeance_depassee', depuis: '2026-T2' })
  })
  it('fin dans le trimestre du jour ou plus tard : pas en retard', () => {
    expect(retardInitiative(ini({ demarrage: '2026-T3' as Trimestre }), JOUR).enRetard).toBe(false)
    expect(retardInitiative(ini({ demarrage: '2026-T4' as Trimestre, dureeTrimestres: 1 }), JOUR).enRetard).toBe(false)
  })
  it('le statut final n\'est pas compté, même échéance passée ou lot en retard', () => {
    for (const statut of ['cloturee', 'abandonnee']) expect(retardInitiative(ini({ statut, lots: [lot(1)] }), JOUR)).toEqual({ enRetard: false, motif: null, depuis: null })
  })
  it('sans début ni trimestre souhaité, pas de fin : pas en retard ; le trimestre souhaité compte pour une initiative non datée', () => {
    expect(retardInitiative(ini({ demarrage: null }), JOUR).enRetard).toBe(false)
    expect(retardInitiative(ini({ demarrage: null, dateSouhaitee: '2026-T1' }), JOUR)).toMatchObject({ enRetard: true, motif: 'echeance_depassee', depuis: '2026-T2' })
  })
  it('lot en retard : un lot ni livré ni abandonné dont la fin est passée, l\'initiative étant à l\'heure', () => {
    const i = ini({ demarrage: '2026-T1' as Trimestre, dureeTrimestres: 8, lots: [lot(1, { dureeTrimestres: 2 }), lot(2, { dureeTrimestres: 4 })] })
    expect(retardInitiative(i, JOUR)).toEqual({ enRetard: true, motif: 'lot_en_retard', depuis: '2026-T2', lot: 'INI-001-L1' })
  })
  it('un lot livré ou abandonné ne retarde pas ; on retient le lot non livré le plus ancien', () => {
    const livre = ini({ dureeTrimestres: 8, lots: [lot(1, { statut: 'livre' }), lot(2, { statut: 'abandonne' }), lot(3, { dureeTrimestres: 4 })] })
    // L1 livré (T1), L2 abandonné (ignoré), L3 démarre en T2 pour 4 trimestres : fin 2027-T1, à l'heure.
    expect(retardInitiative(livre, JOUR).enRetard).toBe(false)
    const mixte = ini({ dureeTrimestres: 8, lots: [lot(1, { statut: 'livre' }), lot(2, { statut: 'en_cours' }), lot(3, { statut: 'planifie' })] })
    expect(retardInitiative(mixte, JOUR)).toMatchObject({ motif: 'lot_en_retard', lot: 'INI-001-L2', depuis: '2026-T2' })
  })
  it('un lot daté explicitement est jugé à son trimestre ; un lot à dater ne retarde jamais', () => {
    expect(retardInitiative(ini({ dureeTrimestres: 8, lots: [lot(1, { demarrage: '2025-T1' as Trimestre })] }), JOUR)).toMatchObject({ motif: 'lot_en_retard', depuis: '2025-T1' })
    expect(retardInitiative(ini({ demarrage: null, dateSouhaitee: '2027-T1', lots: [lot(1)] }), JOUR).enRetard).toBe(false)
  })
  it('l\'échéance l\'emporte sur le lot quand les deux jouent', () => {
    expect(retardInitiative(ini({ lots: [lot(1)] }), JOUR)).toMatchObject({ motif: 'echeance_depassee' })
  })
})
