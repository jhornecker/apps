import { describe, expect, it } from 'vitest'
import {
  AXES_VALEUR, compacterWsjf, ECHELLE_TAILLE, ECHELLE_VALEUR, fusionnerWsjf, niveauValeur, noteSurCinq, SaisieWsjf, scoreWsjf, Wsjf, wsjfDepuisAncienneEchelle,
} from '../src/index.ts'

// UX-E08-F01 : axes de valeur sur 5, valeur moyenne, passage de l'échelle 1, 2, 3, 5, 8 à 1..5. Données fictives de la maquette (INI-004).

const w = (notes: Partial<Wsjf>): Wsjf => Wsjf.parse(notes)

describe('échelles et schéma (RG-VAL-01, 02)', () => {
  it('quatre axes sur 5, taille inchangée', () => {
    expect(AXES_VALEUR).toEqual(['valeurMetier', 'urgence', 'reductionRisque', 'effetLevier'])
    expect(ECHELLE_VALEUR).toEqual([1, 2, 3, 4, 5])
    expect(ECHELLE_TAILLE).toEqual([1, 2, 3, 5, 8])
    for (const axe of AXES_VALEUR) {
      expect(Wsjf.safeParse({ [axe]: 4 }).success).toBe(true)
      expect(Wsjf.safeParse({ [axe]: 8 }).success).toBe(false)
      expect(Wsjf.safeParse({ [axe]: 0 }).success).toBe(false)
    }
    expect(Wsjf.safeParse({ taille: 4 }).success).toBe(false)
  })
  it('saisie partielle : clé absente inchangée, null efface', () => {
    expect(SaisieWsjf.safeParse({ valeurMetier: 4 }).success).toBe(true)
    expect(SaisieWsjf.safeParse({ valeurMetier: 8 }).success).toBe(false)
    const enPlace = w({ valeurMetier: 2, taille: 3, effetLevier: 5 })
    expect(fusionnerWsjf(enPlace, { valeurMetier: 4, taille: null })).toEqual({ valeurMetier: 4, urgence: null, reductionRisque: null, taille: null, effetLevier: 5 })
    expect(fusionnerWsjf(null, { urgence: 1 })).toEqual(w({ urgence: 1 }))
  })
  it('aucune note : wsjf nul', () => {
    expect(compacterWsjf(w({}))).toBeNull()
    expect(compacterWsjf(w({ taille: 3 }))).toEqual(w({ taille: 3 }))
    expect(compacterWsjf(null)).toBeNull()
  })
})

describe('niveau de valeur (RG-VAL-04) et WSJF (RG-VAL-05)', () => {
  it('quatre notes : 3,5 sur 4 notes ; coût du retard 9, score 3', () => {
    const notes = w({ valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5, taille: 3 })
    expect(niveauValeur(notes)).toEqual({ valeur: 3.5, notes: { valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5 }, comptees: 4, total: 4 })
    expect(scoreWsjf(notes)).toEqual({ coutDuRetard: 9, score: 3 })
  })
  it('deux notes : 4,5 sur 2 notes, pas de WSJF', () => {
    const notes = w({ valeurMetier: 4, effetLevier: 5 })
    expect(niveauValeur(notes)).toMatchObject({ valeur: 4.5, comptees: 2 })
    expect(scoreWsjf(notes)).toEqual({ coutDuRetard: null, score: null })
  })
  it('aucune note : valeur nulle, une note vide ne vaut jamais 0', () => {
    expect(niveauValeur(null)).toMatchObject({ valeur: null, comptees: 0, total: 4 })
    expect(niveauValeur(w({ taille: 8 }))).toMatchObject({ valeur: null, comptees: 0 })
    expect(niveauValeur(w({ urgence: 1 }))).toMatchObject({ valeur: 1, comptees: 1 })
  })
  it('arrondi au dixième', () => {
    expect(niveauValeur(w({ valeurMetier: 4, urgence: 3, reductionRisque: 3 })).valeur).toBe(3.3)
    expect(niveauValeur(w({ valeurMetier: 5, urgence: 5, reductionRisque: 4 })).valeur).toBe(4.7)
  })
})

describe('passage de l\'échelle 1, 2, 3, 5, 8 à 1..5 (RG-VAL-08)', () => {
  it('correspondance : 5 → 4, 8 → 5, 1 à 3 inchangées ; hors échelle : undefined', () => {
    expect([1, 2, 3, 5, 8].map(noteSurCinq)).toEqual([1, 2, 3, 4, 5])
    expect(noteSurCinq(null)).toBeNull()
    expect(noteSurCinq(4)).toBeUndefined()
    expect(noteSurCinq('8')).toBeUndefined()
  })
  it('wsjf d\'avant : trois notes remappées, taille intacte, levier ajouté nul', () => {
    expect(wsjfDepuisAncienneEchelle({ valeurMetier: 8, urgence: 5, reductionRisque: 3, taille: 8 })).toEqual({ valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 8, effetLevier: null })
    expect(Wsjf.safeParse(wsjfDepuisAncienneEchelle({ valeurMetier: 8, urgence: null, reductionRisque: 1, taille: 5 })).success).toBe(true)
  })
  it('une note hors de l\'ancienne échelle (4, 7) : refusée (null), comme par la migration', () => {
    expect(wsjfDepuisAncienneEchelle({ valeurMetier: 4, urgence: 5, reductionRisque: 3, taille: 3 })).toBeNull()
    expect(wsjfDepuisAncienneEchelle({ valeurMetier: 1, urgence: 7, reductionRisque: null, taille: 3 })).toBeNull()
  })
})
