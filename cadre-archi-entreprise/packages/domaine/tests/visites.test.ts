import { describe, expect, it } from 'vitest'
import { derniereVisite, noterVisite, VisitesParUtilisateur } from '../src/index.ts'

describe('noterVisite (RG-FLP-06)', () => {
  it('premier passage : precedente nulle, courante = le jour', () => {
    expect(noterVisite(null, '2026-12-10')).toEqual({ precedente: null, courante: '2026-12-10' })
  })
  it('le même jour : inchangé (plusieurs visites ne vident pas « depuis votre dernière visite »)', () => {
    const etat = { precedente: '2026-12-01', courante: '2026-12-10' }
    expect(noterVisite(etat, '2026-12-10')).toEqual(etat)
  })
  it('jour suivant : courante devient precedente', () => {
    expect(noterVisite({ precedente: '2026-12-01', courante: '2026-12-10' }, '2026-12-11')).toEqual({ precedente: '2026-12-10', courante: '2026-12-11' })
    expect(noterVisite({ precedente: null, courante: '2026-12-10' }, '2026-12-12')).toEqual({ precedente: '2026-12-10', courante: '2026-12-12' })
  })
  it('un jour antérieur à la courante ne change rien (horloge en retard)', () => {
    const etat = { precedente: null, courante: '2026-12-10' }
    expect(noterVisite(etat, '2026-12-09')).toEqual(etat)
  })
})

describe('derniereVisite', () => {
  it('la visite précédente, sinon aujourd\'hui moins 7 jours', () => {
    expect(derniereVisite({ precedente: '2026-11-24', courante: '2026-12-09' }, '2026-12-10')).toBe('2026-11-24')
    expect(derniereVisite({ precedente: null, courante: '2026-12-09' }, '2026-12-10')).toBe('2026-12-03')
    expect(derniereVisite(null, '2026-12-10')).toBe('2026-12-03')
    expect(derniereVisite(null, '2027-01-03')).toBe('2026-12-27')
  })
})

describe('VisitesParUtilisateur', () => {
  it('lit un fichier valide ; refuse un identifiant mal formé, une date inexistante, une clé inconnue', () => {
    expect(VisitesParUtilisateur.safeParse({ 'm.martin': { precedente: null, courante: '2026-12-10' } }).success).toBe(true)
    expect(VisitesParUtilisateur.safeParse({}).success).toBe(true)
    expect(VisitesParUtilisateur.safeParse({ '../x': { precedente: null, courante: '2026-12-10' } }).success).toBe(false)
    expect(VisitesParUtilisateur.safeParse({ a: { precedente: null, courante: '2026-02-30' } }).success).toBe(false)
    expect(VisitesParUtilisateur.safeParse({ a: { precedente: null, courante: '2026-12-10', autre: 1 } }).success).toBe(false)
    expect(VisitesParUtilisateur.safeParse({ a: { courante: '2026-12-10' } }).success).toBe(false)
  })
})
