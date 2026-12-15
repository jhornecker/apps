import { describe, expect, it } from 'vitest'
import { bulle, ecarterBulles, LONGUEUR_NOM_COURT, nomCourt, notesPlacement } from '../../app/utils/carte-time'

describe('nomCourt', () => {
  it('prend le sigle entre parenthèses', () => {
    expect(nomCourt('Dossier patient informatisé (DPI)')).toBe('DPI')
    expect(nomCourt('Gestion administrative des malades (GAM)')).toBe('GAM')
  })
  it('garde un titre court tel quel', () => {
    expect(nomCourt('PACS imagerie')).toBe('PACS imagerie')
  })
  it('coupe un titre long au dernier mot entier', () => {
    const court = nomCourt('Système de gestion du laboratoire')
    expect(court).toBe('Système de gestion…')
    expect(court.length).toBeLessThanOrEqual(LONGUEUR_NOM_COURT + 1)
    expect(nomCourt('Prescription et circuit du médicament')).toBe('Prescription et…')
  })
})

describe('notesPlacement', () => {
  it('garde les notes quand le TIME n\'est pas forcé', () => {
    expect(notesPlacement({ sante: 4, adequation: 4, decide: 'invest', ecart: false })).toEqual({ sante: 4, adequation: 4 })
  })
  it('ramène les notes dans la case décidée', () => {
    expect(notesPlacement({ sante: 4, adequation: 4, decide: 'tolerate', ecart: true })).toEqual({ sante: 4, adequation: 1.5 })
    expect(notesPlacement({ sante: 1, adequation: 1, decide: 'invest', ecart: true })).toEqual({ sante: 4, adequation: 4 })
    expect(notesPlacement({ sante: 5, adequation: 5, decide: 'eliminate', ecart: true })).toEqual({ sante: 1.5, adequation: 1.5 })
  })
})

describe('écartement des bulles de la carte TIME', () => {
  const p = (sante: number, adequation: number, rayon: number) => ({ sante, adequation, rayon, rang: 0, ecart: false })
  it('écarte deux grosses bulles de notes voisines sans les laisser se recouvrir', () => {
    const brutes = [bulle(p(2, 3, 45)), bulle(p(2, 4, 45))]
    const a = ecarterBulles(brutes)
    const [x, y] = a
    expect(Math.hypot((x?.cx ?? 0) - (y?.cx ?? 0), (x?.cy ?? 0) - (y?.cy ?? 0))).toBeGreaterThanOrEqual(90)
  })
  it('laisse en place une bulle qui n’en touche aucune autre', () => {
    const brutes = [bulle(p(1, 1, 12)), bulle(p(5, 5, 12))]
    expect(ecarterBulles(brutes)).toEqual(brutes)
  })
})
