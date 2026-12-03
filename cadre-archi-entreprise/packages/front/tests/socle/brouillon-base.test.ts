import { describe, expect, it } from 'vitest'
import { parametresBrouillonDepuisVue, parametresDepuisRequete, requeteBrouillon } from '~/utils/brouillon-base'
import type { VueRoadmapApi } from '~/utils/roadmap'

// Base du brouillon (UX-E03-F07) : conversion entre l'écran de la roadmap, l'adresse et l'API.
const VUE = { fenetre: { annee: 2028 }, selection: [{ portefeuille: 'digital', choix: 'SCN-DIG-B' }, { portefeuille: 'data', choix: 'souhaite' }] } as unknown as VueRoadmapApi
const REGLAGES = { annee: null, exercice: 2028, origine: '', maturite: '' as const, priorite: 'p1' as const, vue: 'dependances' as const, mode: 'capacite' as const, composition: '' }

describe('base du brouillon', () => {
  it('reprend tout ce que la roadmap affiche : année, sélection servie, filtres, vue, mode', () => {
    expect(parametresBrouillonDepuisVue(VUE, REGLAGES)).toEqual({
      annee: 2028, exercice: 2028, composition: null, selection: [{ portefeuille: 'digital', choix: 'SCN-DIG-B' }, { portefeuille: 'data', choix: 'souhaite' }],
      origine: null, maturite: null, priorite: 'p1', vue: 'dependances', mode: 'capacite',
    })
  })
  it('une composition enregistrée remplace la sélection', () => {
    const p = parametresBrouillonDepuisVue(VUE, { ...REGLAGES, composition: 'CMP-2026-01' })
    expect(p).toMatchObject({ composition: 'CMP-2026-01', selection: [] })
    expect(requeteBrouillon(p)).not.toHaveProperty('selection')
  })
  it('aller-retour par l\'adresse', () => {
    const p = parametresBrouillonDepuisVue(VUE, REGLAGES)
    const q = requeteBrouillon(p)
    expect(q).toEqual({ annee: '2028', exercice: '2028', selection: 'digital:SCN-DIG-B,data:souhaite', priorite: 'p1', vue: 'dependances', mode: 'capacite' })
    expect(parametresDepuisRequete(q)).toEqual(p)
  })
  it('une adresse sans paramètre ne propose aucune base ; les valeurs invalides retombent sur les défauts', () => {
    expect(parametresDepuisRequete({})).toBeUndefined()
    expect(parametresDepuisRequete({ maturite: 'x', priorite: 'y', vue: 'z', annee: 'abc', mode: 'q' })).toMatchObject({ maturite: null, priorite: null, vue: 'simplifiee', annee: null, mode: 'planning' })
  })
})
