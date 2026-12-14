import { describe, expect, it } from 'vitest'
import { calendrierDe, finCalendrier, resoudreCalendrier, type Initiative, type Trimestre } from '../src/index.ts'

const T = (t: string): Trimestre => t as Trimestre
const ini = (s: Partial<Pick<Initiative, 'demarrage' | 'dateSouhaitee' | 'dureeTrimestres' | 'lots'>> = {}): Parameters<typeof calendrierDe>[0] => ({
  id: 'INI-001' as never, statut: 'brouillon', demarrage: null, dateSouhaitee: null, dureeTrimestres: null, lots: [], ...s,
})
const SANS_COUT = { build: null, coutTrimestriel: null }

describe('calendrierDe : début, durée, fin calculée', () => {
  it('RG-CAL-01 : fin = début + durée − 1, à cheval sur deux années', () => {
    expect(calendrierDe(ini({ demarrage: T('2027-T4'), dureeTrimestres: 3 }))).toMatchObject({ debut: '2027-T4', duree: 3, fin: '2028-T2', provisoire: false })
  })
  it('début = demarrage ?? dateSouhaitee ; provisoire tant que demarrage est nul', () => {
    expect(calendrierDe(ini({ dateSouhaitee: T('2027-T2'), dureeTrimestres: 2 }))).toMatchObject({ debut: '2027-T2', fin: '2027-T3', provisoire: true })
    expect(calendrierDe(ini({ demarrage: T('2027-T1'), dateSouhaitee: T('2027-T2') }))).toMatchObject({ debut: '2027-T1', provisoire: false })
  })
  it('durée nulle : un trimestre ; sans début : pas de fin', () => {
    expect(calendrierDe(ini({ demarrage: T('2027-T3') }))).toMatchObject({ duree: 1, fin: '2027-T3' })
    expect(calendrierDe(ini())).toEqual({ debut: null, duree: 1, fin: null, provisoire: true, lotsFinissentLe: null })
  })
  it('un lot qui finit plus tard est signalé sans changer la fin de l’initiative', () => {
    const lots = [
      { id: 'INI-001-L1', statut: 'planifie', dureeTrimestres: 2, demarrage: null },
      { id: 'INI-001-L2', statut: 'a_planifier', dureeTrimestres: 3, demarrage: null },
    ] as never
    const c = calendrierDe(ini({ demarrage: T('2027-T1'), dureeTrimestres: 2, lots }))
    expect(c.fin).toBe('2027-T2')
    expect(c.lotsFinissentLe).toBe('2028-T1')
  })
  it('des lots qui tiennent dans la durée : rien à signaler', () => {
    const lots = [{ id: 'INI-001-L1', statut: 'planifie', dureeTrimestres: 1, demarrage: null }] as never
    expect(calendrierDe(ini({ demarrage: T('2027-T1'), dureeTrimestres: 2, lots })).lotsFinissentLe).toBeNull()
  })
  it('finCalendrier lit la même fin', () => {
    expect(finCalendrier({ demarrage: null, dateSouhaitee: T('2027-T3'), dureeTrimestres: 2 })).toBe('2027-T4')
    expect(finCalendrier({ demarrage: null, dateSouhaitee: null, dureeTrimestres: 2 })).toBeNull()
  })
})

describe('resoudreCalendrier', () => {
  it('RG-CAL-01 : début + durée', () => {
    expect(resoudreCalendrier({ mode: 'debut', debut: T('2027-T2'), duree: 4 }, SANS_COUT)).toEqual({ ok: true, valeur: { debut: '2027-T2', duree: 4 } })
  })
  it('RG-CAL-02 : fin + durée → début = fin − durée + 1', () => {
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: 3 }, SANS_COUT)).toEqual({ ok: true, valeur: { debut: '2027-T2', duree: 3 } })
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T1'), duree: 3 }, SANS_COUT)).toEqual({ ok: true, valeur: { debut: '2026-T3', duree: 3 } })
  })
  it('RG-CAL-03 : fin sans durée, avec équipe → durée = ⌈ build ÷ coût trimestriel ⌉', () => {
    const r = resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 687_000, coutTrimestriel: 159_000 })
    expect(r).toEqual({ ok: true, valeur: { debut: '2026-T4', duree: 5 } })
  })
  it('RG-CAL-03 : la durée exacte n’est pas arrondie au-dessus', () => {
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 400_000, coutTrimestriel: 100_000 })).toEqual({ ok: true, valeur: { debut: '2027-T1', duree: 4 } })
  })
  it('RG-CAL-03 : le build est pris à l’euro près (les centimes de l’accompagnement n’ajoutent pas un trimestre)', () => {
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 400_000.15, coutTrimestriel: 100_000 })).toEqual({ ok: true, valeur: { debut: '2027-T1', duree: 4 } })
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 400_000.5, coutTrimestriel: 100_000 })).toEqual({ ok: true, valeur: { debut: '2026-T4', duree: 5 } })
  })
  it('RG-CAL-03 : valeurs de la démo (INI-001 de la maquette : 687 000 € de build, équipe Paiement à 75 000 € par trimestre, fin T4 2027)', () => {
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 687_000, coutTrimestriel: 75_000 })).toEqual({ ok: true, valeur: { debut: '2025-T3', duree: 10 } })
  })
  it('RG-CAL-03 (Q3) : sans équipe, la durée est requise', () => {
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 500_000, coutTrimestriel: null, avecEquipe: false })).toEqual({
      ok: false, erreur: { code: 'calendrier_incomplet', manque: 'duree' },
    })
  })
  it('RG-CAL-04 : dit ce qui manque (coût de build, coût de l’équipe)', () => {
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: null, coutTrimestriel: 100_000 })).toEqual({ ok: false, erreur: { code: 'calendrier_incomplet', manque: 'cout_build' } })
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 0, coutTrimestriel: 100_000 })).toEqual({ ok: false, erreur: { code: 'calendrier_incomplet', manque: 'cout_build' } })
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 500_000, coutTrimestriel: null })).toEqual({ ok: false, erreur: { code: 'calendrier_incomplet', manque: 'cout_equipe' } })
  })
  it('RG-CAL-05 : durée calculée hors de 1 à 40 refusée', () => {
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 20_000_000, coutTrimestriel: 250_000 })).toEqual({ ok: false, erreur: { code: 'duree_hors_bornes', duree: 80 } })
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T4'), duree: null }, { build: 10_000_000, coutTrimestriel: 250_000 }).ok).toBe(true)
  })
  it('RG-CAL-05 : une durée saisie hors bornes est refusée aussi', () => {
    expect(resoudreCalendrier({ mode: 'debut', debut: T('2027-T1'), duree: 41 }, SANS_COUT)).toEqual({ ok: false, erreur: { code: 'duree_hors_bornes', duree: 41 } })
    expect(resoudreCalendrier({ mode: 'fin', fin: T('2027-T1'), duree: 0 }, SANS_COUT)).toEqual({ ok: false, erreur: { code: 'duree_hors_bornes', duree: 0 } })
  })
})
