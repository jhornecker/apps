import { describe, expect, it } from 'vitest'
import { calculerTransverse, EquipeTransverse, niveauOccupation, suiteDeTrimestres, type InitiativeTransverse } from '../src/index.ts'

const T = suiteDeTrimestres('2027-T1', 8)
const ARCHI = EquipeTransverse.parse({ code: 'archi', capaciteJTrimestre: 110, mode: 'pourcentage', valeurs: { simple: 10, moyenne: 15, complexe: 20 } })
const SECU = EquipeTransverse.parse({ code: 'secu', capaciteJTrimestre: 55, mode: 'forfait', avantProjet: { simple: 3, moyenne: 8, complexe: 15 }, construction: { simple: 2, moyenne: 5, complexe: 10 } })

const ini = (id: string, extra: Partial<InitiativeTransverse> = {}): InitiativeTransverse => ({
  id, titre: id, complexite: 'complexe', surcharges: [], lots: [{ chargeJh: 2000, placement: { debut: '2027-T1', duree: 4 } }], avantProjet: { debut: '2026-T4', fin: '2027-T1' }, ...extra,
})

describe('seuils d’occupation', () => {
  it('vert jusqu’à 85 %, orange au-delà de 85 %, rouge au-delà de 100 %', () => {
    expect(niveauOccupation(85, 100)).toBe('vert')
    expect(niveauOccupation(85.1, 100)).toBe('orange')
    expect(niveauOccupation(100, 100)).toBe('orange')
    expect(niveauOccupation(100.1, 100)).toBe('rouge')
    expect(niveauOccupation(0, 0)).toBe('vert')
    expect(niveauOccupation(1, 0)).toBe('rouge')
  })
})

describe('calculerTransverse (RG-TRV-03 et 04)', () => {
  it('mode pourcentage : part de la charge, sur toute la durée du lot', () => {
    const v = calculerTransverse({ trimestres: T, equipes: [ARCHI], initiatives: [ini('INI-001')] })
    // 2000 jh × 20 % = 400 j sur 4 trimestres = 100 j par trimestre sur 110
    expect(v.equipes[0]?.trimestres.slice(0, 5).map((t) => t.besoin)).toEqual([100, 100, 100, 100, 0])
    expect(v.equipes[0]?.trimestres[0]).toMatchObject({ capacite: 110, niveau: 'orange', occupation: 0.91 })
  })
  it('mode forfait : l’avant-projet entre les portes A et B, la construction sur le placement, répartis uniformément', () => {
    const v = calculerTransverse({ trimestres: [...suiteDeTrimestres('2026-T4', 1), ...T], equipes: [SECU], initiatives: [ini('INI-001')] })
    const b = v.equipes[0]?.trimestres.map((t) => t.besoin)
    // avant-projet complexe : 15 j sur 2 trimestres (2026-T4, 2027-T1) ; construction : 10 j sur 4 trimestres
    expect(b?.slice(0, 6)).toEqual([7.5, 7.5 + 2.5, 2.5, 2.5, 2.5, 0])
  })
  it('une initiative sans complexité validée n’est pas comptée et est signalée (RG-TRV-04)', () => {
    const v = calculerTransverse({ trimestres: T, equipes: [ARCHI], initiatives: [ini('INI-001', { complexite: null })] })
    expect(v.equipes[0]?.trimestres.every((t) => t.besoin === 0)).toBe(true)
    expect(v.alertes).toEqual([{ code: 'complexite_non_validee', initiative: 'INI-001', equipe: null }])
  })
  it('une complexité inconnue de l’équipe n’engage aucun besoin', () => {
    const v = calculerTransverse({ trimestres: T, equipes: [ARCHI], initiatives: [ini('INI-001', { complexite: 'extreme' })] })
    expect(v.equipes[0]?.trimestres.every((t) => t.besoin === 0)).toBe(true)
  })
  it('une période d’avant-projet inconnue exclut le forfait d’avant-projet et le signale', () => {
    const v = calculerTransverse({ trimestres: T, equipes: [SECU], initiatives: [ini('INI-001', { avantProjet: null })] })
    expect(v.alertes).toContainEqual({ code: 'periode_avant_projet_inconnue', initiative: 'INI-001', equipe: 'secu' })
    expect(v.equipes[0]?.trimestres[0]?.besoin).toBe(2.5)
  })
  it('une surcharge remplace la valeur de la complexité ; sans justification, une alerte', () => {
    const v = calculerTransverse({
      trimestres: T, equipes: [ARCHI], initiatives: [ini('INI-001', { surcharges: [{ equipe: 'archi', pourcentage: 40, jours: null, justification: '' }] })],
    })
    expect(v.equipes[0]?.trimestres[0]?.besoin).toBe(200)
    expect(v.alertes).toContainEqual({ code: 'surcharge_sans_justification', initiative: 'INI-001', equipe: 'archi' })
  })
  it('les insights nomment le trimestre, l’équipe, le pourcentage et les initiatives en cause', () => {
    const v = calculerTransverse({ trimestres: T, equipes: [ARCHI], initiatives: [ini('INI-001'), ini('INI-002', { lots: [{ chargeJh: 1000, placement: { debut: '2027-T1', duree: 2 } }] }), ini('INI-003', { complexite: 'simple' })] })
    expect(v.insights[0]).toMatchObject({ equipe: 'archi', trimestre: '2027-T1', niveau: 'rouge', initiatives: ['INI-001', 'INI-002', 'INI-003'], demarrent: 3 })
    expect(v.insights[0]?.pourcentage).toBeGreaterThan(100)
    // un trimestre vert n'a pas d'insight
    expect(v.insights.some((i) => i.trimestre === '2028-T4')).toBe(false)
  })
  it('déterminisme : l’ordre des équipes et des initiatives est sans effet', () => {
    const a = calculerTransverse({ trimestres: T, equipes: [ARCHI, SECU], initiatives: [ini('INI-001'), ini('INI-002')] })
    const b = calculerTransverse({ trimestres: T, equipes: [SECU, ARCHI], initiatives: [ini('INI-002'), ini('INI-001')] })
    expect(JSON.stringify(b)).toBe(JSON.stringify(a))
  })
})
