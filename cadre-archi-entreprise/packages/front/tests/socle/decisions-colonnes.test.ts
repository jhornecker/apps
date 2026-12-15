import { describe, expect, it } from 'vitest'
import { classerDecision } from '~/utils/decisions-colonnes'

const jour = new Date(2026, 11, 15)
const d = (typeDecision: string, statut: string, dateDecision: string | null) => ({ typeDecision, statut, dateDecision })

describe('classerDecision', () => {
  it('range les types : ADR, avis et arbitrage en Design Authority ; porte et arbitrage budgétaire en Gouvernance roadmap', () => {
    for (const t of ['adr', 'avis_architecture', 'arbitrage']) expect(classerDecision(d(t, 'acceptee', '2026-12-10'), null, jour)).toEqual({ colonne: 'design_authority', zone: 'fenetre' })
    for (const t of ['porte', 'arbitrage_budgetaire']) expect(classerDecision(d(t, 'acceptee', '2026-12-10'), null, jour)).toEqual({ colonne: 'gouvernance_roadmap', zone: 'fenetre' })
  })
  it('une décision rendue : fenêtre de -15 à +30 jours, sinon archivée ou à venir', () => {
    expect(classerDecision(d('adr', 'acceptee', '2026-11-30'), null, jour).zone).toBe('fenetre')
    expect(classerDecision(d('adr', 'acceptee', '2026-11-29'), null, jour).zone).toBe('archivee')
    expect(classerDecision(d('adr', 'acceptee', '2027-01-14'), null, jour).zone).toBe('fenetre')
    expect(classerDecision(d('adr', 'acceptee', '2027-01-15'), null, jour).zone).toBe('a_venir')
  })
  it('une décision non rendue dont la séance tombe sous 30 jours, ou est passée, va en « À rendre »', () => {
    expect(classerDecision(d('porte', 'soumise', null), '2026-12-20', jour)).toEqual({ colonne: 'a_rendre', zone: 'fenetre' })
    expect(classerDecision(d('adr', 'soumise', null), '2026-10-01', jour)).toEqual({ colonne: 'a_rendre', zone: 'fenetre' })
  })
  it('non rendue au-delà de 30 jours ou sans séance : sa colonne de type, sous « À venir »', () => {
    expect(classerDecision(d('adr', 'soumise', null), '2027-02-01', jour)).toEqual({ colonne: 'design_authority', zone: 'a_venir' })
    expect(classerDecision(d('porte', 'brouillon', null), null, jour)).toEqual({ colonne: 'gouvernance_roadmap', zone: 'a_venir' })
  })
})
