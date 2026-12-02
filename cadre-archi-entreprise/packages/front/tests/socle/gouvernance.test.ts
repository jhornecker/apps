import { describe, expect, it } from 'vitest'
import { couleurMeteo, etapeCourante, syntheseGouvernance } from '~/utils/gouvernance'
import type { PorteApi, ValidationApi } from '~/utils/validation'

const porte = (code: 'a' | 'b', etat: PorteApi['etat'], prevue: string | null, pourcent: number): PorteApi => ({
  code, libelle: code, etat, issue: null, issuesPermises: [], prevue, franchieLe: null, instance: 'comite_dsi', decision: null, decisionOuverte: null,
  attendus: [], score: { fournis: pourcent / 10, total: 10, pourcent }, avis: null,
})
const base = (portes: PorteApi[], alertes: ValidationApi['alertes'] = []): ValidationApi => ({
  initiative: 'INI-001', validation: 'idee', modifiable: true, complexite: { valeur: null, proposee: null, validePar: null, choix: [] }, maturiteChiffrage: 'indicative',
  parcours: [{ code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'courant' }, { code: 'avant_projet', etat: 'a_venir' }],
  portes, alertes,
})
const AUJOURDHUI = '2026-12-02'

describe('météo de la gouvernance', () => {
  it('sans porte planifiée : neutre, ou orage si une alerte rouge', () => {
    expect(syntheseGouvernance(base([porte('a', 'a_preparer', null, 0)]), AUJOURDHUI)).toMatchObject({ meteo: 'neutre', raison: 'sans_echeance', prochaine: null })
    expect(syntheseGouvernance(base([porte('a', 'a_preparer', null, 0)], [{ code: 'porte_b_sans_avis', niveau: 'rouge' }]), AUJOURDHUI).meteo).toBe('orage')
  })
  it('prochaine échéance : la plus proche des portes encore ouvertes, jours restants calculés', () => {
    const s = syntheseGouvernance(base([porte('a', 'franchie', '2026-01-10', 100), porte('b', 'prevue', '2027-01-01', 100)]), AUJOURDHUI)
    expect(s.prochaine).toEqual({ porte: 'b', date: '2027-01-01', jours: 30, pourcent: 100 })
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2026-12-20', 100), porte('b', 'prevue', '2026-12-10', 100)]), AUJOURDHUI).prochaine?.porte).toBe('b')
  })
  it('échéance dépassée avec attendus incomplets : orage ; complète : soleil', () => {
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2026-11-20', 60)]), AUJOURDHUI)).toMatchObject({ meteo: 'orage', raison: 'echeance_depassee' })
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2026-11-20', 100)]), AUJOURDHUI).meteo).toBe('soleil')
  })
  it('seuils : moins de 14 jours sous 50 % = orage, moins de 30 jours sous 80 % = nuage, sinon soleil', () => {
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2026-12-10', 40)]), AUJOURDHUI)).toMatchObject({ meteo: 'orage', raison: 'retard' })
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2026-12-10', 60)]), AUJOURDHUI).meteo).toBe('nuage')
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2026-12-25', 70)]), AUJOURDHUI).meteo).toBe('nuage')
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2026-12-25', 90)]), AUJOURDHUI).meteo).toBe('soleil')
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2027-03-01', 10)]), AUJOURDHUI)).toMatchObject({ meteo: 'soleil', raison: 'a_jour' })
  })
  it('les alertes pèsent : rouge = orage, orange = nuage (même sans retard)', () => {
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2027-03-01', 90)], [{ code: 'porte_b_sans_avis', niveau: 'rouge' }]), AUJOURDHUI)).toMatchObject({ meteo: 'orage', raison: 'alerte_rouge' })
    expect(syntheseGouvernance(base([porte('a', 'prevue', '2027-03-01', 90)], [{ code: 'porte_b_sans_avis', niveau: 'orange' }]), AUJOURDHUI)).toMatchObject({ meteo: 'nuage', raison: 'alerte_orange' })
  })
  it('étape courante et couleur', () => {
    expect(etapeCourante(base([]).parcours)).toBe('porte_a')
    expect(etapeCourante([{ code: 'idee', etat: 'fait' }, { code: 'livree', etat: 'fait' }])).toBe('livree')
    expect([couleurMeteo('soleil'), couleurMeteo('nuage'), couleurMeteo('orage'), couleurMeteo('neutre')]).toEqual(['conforme', 'attente', 'ecart', 'brouillon'])
  })
})
