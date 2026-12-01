import { describe, expect, it } from 'vitest'
import { analyserPlacements, analyserSquads, analyserTailles, idEcart, textePourTableur, type EtatScenario, type EtatTaille } from '../src/index.ts'

const etat: ReadonlyMap<string, EtatTaille> = new Map([
  ['INI-001', { taille: 'M', chargeJh: null, confiance: null, accompagnementPct: 10, modifiable: true, estLot: false }],
  ['INI-001-L1', { taille: null, chargeJh: 100, confiance: 'haute', accompagnementPct: null, modifiable: true, estLot: true }],
  ['INI-002', { taille: null, chargeJh: null, confiance: null, accompagnementPct: null, modifiable: false, estLot: false }],
])
const ligne = (n: number, valeurs: Record<string, unknown>) => ({ ligne: n, valeurs })

describe('analyserTailles : cellules, jamais de formule', () => {
  it('lit nombres et textes numériques, vide = nul ; compare au référentiel champ par champ', () => {
    const a = analyserTailles([ligne(2, { id: 'INI-001', taille: 'M', charge_jh: '300', confiance: '', accompagnement_pct: 10 }), ligne(3, { id: 'INI-001-L1', taille: null, charge_jh: 100, confiance: 'haute' })], etat)
    expect(a.ecarts).toEqual([{ feuille: 'tailles', cle: 'INI-001', champ: 'charge_jh', avant: null, apres: 300, ligne: 2 }])
    expect(a.erreurs).toEqual([])
    expect(a.valides).toHaveLength(1)
    expect(idEcart(a.ecarts[0] ?? { feuille: 'tailles', cle: '', champ: '' })).toBe('tailles|INI-001|charge_jh')
  })
  it('rejette sans lever : valeur invalide (y compris une formule), identifiant inconnu, double, objet non modifiable', () => {
    const a = analyserTailles([
      ligne(2, { id: 'INI-001', charge_jh: '=SUM(A1:A9)' }), ligne(3, { id: 'INI-001', taille: 'XXL' }), ligne(4, { id: 'INI-001', accompagnement_pct: 120 }), ligne(5, { id: '../x' }),
      ligne(6, { id: 'INI-009', taille: 'S' }), ligne(7, { id: 'INI-002', taille: 'S' }), ligne(8, { id: 'INI-001', taille: 'M', charge_jh: 4.5 }), ligne(9, { id: 'INI-001', taille: 'M', accompagnement_pct: 10 }), ligne(10, { id: 'INI-001', taille: 'M' }),
    ], etat)
    expect(a.ecarts).toEqual([])
    expect(a.erreurs.map((e) => [e.ligne, e.code, e.champ])).toEqual([[2, 'valeur_invalide', 'charge_jh'], [3, 'valeur_invalide', 'taille'], [4, 'valeur_invalide', 'accompagnement_pct'], [5, 'valeur_invalide', 'id'], [6, 'objet_introuvable', 'id'], [7, 'non_modifiable', null], [8, 'valeur_invalide', 'charge_jh'], [10, 'en_double', 'id']])
  })
  it('un lot n\'a pas d\'accompagnement : la colonne est ignorée pour lui', () => {
    const a = analyserTailles([ligne(2, { id: 'INI-001-L1', charge_jh: 100, confiance: 'haute', accompagnement_pct: 50 })], etat)
    expect(a.ecarts).toEqual([])
  })
})

const scenarios: ReadonlyMap<string, EtatScenario> = new Map([
  ['SCN-001', { modifiable: true, squads: new Map([['D3', { debut: '2027-07', fin: '2028-06', pretePar: null, decision: null }]]), placements: new Map([['INI-001', { debut: '2027-T1', duree: 2 }]]) }],
  ['SCN-002', { modifiable: false, squads: new Map(), placements: new Map() }],
])
describe('analyserSquads et analyserPlacements', () => {
  it('ajout ou modification, jamais de suppression ; scénario non modifiable ou inconnu rejeté', () => {
    const s = analyserSquads([
      ligne(2, { scenario: 'SCN-001', code: 'D3', debut: '2027-07', fin: '2028-06' }), ligne(3, { scenario: 'SCN-001', code: 'D4', debut: '2027-10', fin: '2028-09', prete_par: 'finance', decision: 'DEC-001' }),
      ligne(4, { scenario: 'SCN-002', code: 'X', debut: '2027-10', fin: '2028-09' }), ligne(5, { scenario: 'SCN-404', code: 'X', debut: '2027-10', fin: '2028-09' }), ligne(6, { scenario: 'SCN-001', code: 'D5', debut: '2027-00', fin: '2028-09' }),
    ], scenarios)
    expect(s.ecarts.map((e) => `${e.cle}:${e.champ}`)).toEqual(['SCN-001/D4:debut', 'SCN-001/D4:fin', 'SCN-001/D4:prete_par', 'SCN-001/D4:decision'])
    expect(s.erreurs.map((e) => [e.ligne, e.code])).toEqual([[4, 'non_modifiable'], [5, 'objet_introuvable'], [6, 'valeur_invalide']])
    const p = analyserPlacements([ligne(2, { scenario: 'SCN-001', lot: 'INI-001', debut: '2027-T1', duree: 2 }), ligne(3, { scenario: 'SCN-001', lot: 'INI-002', debut: '2027-T2', duree: '3' }), ligne(4, { scenario: 'SCN-001', lot: 'INI-003', debut: '2027-T5', duree: 1 })], scenarios)
    expect(p.ecarts.map((e) => `${e.cle}:${e.champ}:${String(e.apres)}`)).toEqual(['SCN-001/INI-002:debut:2027-T2', 'SCN-001/INI-002:duree:3'])
    expect(p.erreurs).toEqual([{ feuille: 'placements', ligne: 4, code: 'valeur_invalide', champ: 'debut' }])
  })
})

describe('textePourTableur', () => {
  it('neutralise ce qui commence comme une formule', () => {
    for (const t of ['=1+1', '+SUM(A1)', '-2', '@x', '\tx']) expect(textePourTableur(t)).toBe(`'${t}`)
    expect(textePourTableur('Portail client')).toBe('Portail client')
  })
})
