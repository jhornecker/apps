import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import GrilleTemps from '~/components/roadmap/GrilleTemps.vue'
import { creerI18n } from '~/i18n/options'
import { cheminCoude, ecartEnTrimestres, fractionAujourdhui, initialesMois, placeDansFenetre } from '~/utils/piste'

const i18n = creerI18n()
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']

describe('géométrie de la piste des trimestres', () => {
  it('place un bloc dans la fenêtre, le tronque aux bords, ignore ce qui est dehors', () => {
    expect(placeDansFenetre(T, '2027-T2', 2)).toEqual({ colonne: 2, etendue: 2, coupeAvant: false, coupeApres: false })
    expect(placeDansFenetre(T, '2026-T4', 3)).toEqual({ colonne: 1, etendue: 2, coupeAvant: true, coupeApres: false })
    expect(placeDansFenetre(T, '2028-T4', 3)).toEqual({ colonne: 8, etendue: 1, coupeAvant: false, coupeApres: true })
    expect(placeDansFenetre(T, '2030-T1', 1)).toBeNull()
    expect(placeDansFenetre(T, '2026-T1', 2)).toBeNull()
    expect(placeDansFenetre([], '2027-T1', 1)).toBeNull()
  })
  it('convertit un déplacement en écart de trimestres', () => {
    expect(ecartEnTrimestres(160, 100)).toBe(2)
    expect(ecartEnTrimestres(-40, 100)).toBe(0)
    expect(ecartEnTrimestres(-60, 100)).toBe(-1)
    expect(ecartEnTrimestres(10, 0)).toBe(0)
  })
  it('24 initiales de mois', () => {
    expect(initialesMois(2027, 'fr')).toHaveLength(24)
    expect(initialesMois(2027, 'fr').slice(0, 3)).toEqual(['J', 'F', 'M'])
  })
  it('coude : horizontal, vertical, horizontal ; un détour quand la cible finit après le début de la source', () => {
    expect(cheminCoude({ x1: 0.25, x2: 0.5, ligne1: 0, ligne2: 2 })).toBe('M 200 50 H 300 V 250 H 400')
    expect(cheminCoude({ x1: 0.5, x2: 0.25, ligne1: 0, ligne2: 1 })).toBe('M 400 50 H 412 V 150 H 200')
  })
})

describe('« vous êtes ici »', () => {
  it('position du jour dans la fenêtre de 24 mois, au prorata des jours ; hors fenêtre ou illisible : rien', () => {
    expect(fractionAujourdhui(2027, '2027-01-01')).toBe(0)
    expect(fractionAujourdhui(2027, '2028-01-01')).toBe(0.5)
    expect(fractionAujourdhui(2027, '2027-07-01')).toBeCloseTo(0.25, 5)
    expect(fractionAujourdhui(2027, '2027-01-16')).toBeCloseTo(15 / 31 / 24, 5)
    expect(fractionAujourdhui(2027, '2026-12-31')).toBeNull()
    expect(fractionAujourdhui(2027, '2029-01-01')).toBeNull()
    for (const v of ['', 'hier', '2027-13-01', '2027-02-30']) expect(fractionAujourdhui(2027, v)).toBeNull()
  })
  it('la grille trace un filet et une étiquette quand le jour est dans la fenêtre, rien sinon', () => {
    const base = { annee: 2027, trimestres: T, lignes: 2 }
    const monter = (aujourdhui: string) => mount(GrilleTemps, { props: { ...base, aujourdhui }, global: { plugins: [i18n] } })
    const dedans = monter('2028-01-01')
    expect(dedans.find('.ici').attributes('style')).toContain('left: 50%')
    expect(dedans.find('.ici-etiquette').text()).toBe('Vous êtes ici')
    const dehors = monter('2031-05-05')
    expect(dehors.find('.ici').exists()).toBe(false)
    expect(dehors.find('.ici-etiquette').exists()).toBe(false)
  })
})
