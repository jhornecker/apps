import { describe, expect, it } from 'vitest'
import { etaler, situationAtterrissage, trimestresServis } from '../src/atterrissage.ts'
import { ReleveConsomme } from '../src/budget.ts'

const T = (q: string): `${number}-T${number}` => q as `${number}-T${number}`
const phasage = ['2027-T1', '2027-T2', '2027-T3', '2027-T4'].map((trimestre) => ({ trimestre: T(trimestre), build: 25 }))
const releve = (trimestre: string, euros: number) => ({ trimestre: T(trimestre), euros })

describe('atterrissage (UX-E36)', () => {
  it('un dépassement s\'ajoute : 100 sur 4 trimestres, T1 à 40 → atterrissage 115, écart +15, rien réparti', () => {
    const s = situationAtterrissage(100, phasage, [releve('2027-T1', 40)], [])
    expect(s).toMatchObject({ consomme: 40, atterrissage: 115, ecart: 15, releves: 1, restants: 3 })
    expect(s.trimestres.map((t) => t.etat)).toEqual(['clos', 'en_cours', 'a_venir', 'a_venir'])
    expect(s.trimestres[0]).toMatchObject({ consomme: 40, ecart: 15 })
    expect(s.trimestres[1]).toMatchObject({ consomme: null, ecart: null })
  })

  it('la sous-consommation est symétrique : marge négative', () => {
    const s = situationAtterrissage(100, phasage, [releve('2027-T1', 10)], [])
    expect(s).toMatchObject({ atterrissage: 85, ecart: -15 })
  })

  it('une modulation remplace le prévu d\'un trimestre sans relevé, un relevé la remplace', () => {
    const mod = [{ trimestre: T('2027-T2'), montant: 10 }, { trimestre: T('2027-T3'), montant: 30 }]
    expect(situationAtterrissage(100, phasage, [], mod).atterrissage).toBe(25 + 10 + 30 + 25)
    expect(situationAtterrissage(100, phasage, [releve('2027-T2', 50)], mod).atterrissage).toBe(25 + 50 + 30 + 25)
  })

  it('un trimestre consommé après la fin prévue apparaît et s\'ajoute ; la fin projetée le suit', () => {
    const s = situationAtterrissage(100, phasage, [releve('2027-T1', 25), releve('2028-T1', 5)], [])
    expect(s.trimestres.map((t) => t.trimestre)).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1'])
    expect(s.atterrissage).toBe(25 + 25 + 25 + 25 + 5)
    expect(s.finProjetee).toBe('2028-T1')
  })

  it('un 0 sur le dernier trimestre raccourcit la fin projetée', () => {
    const s = situationAtterrissage(75, phasage, [], [{ trimestre: T('2027-T4'), montant: 0 }])
    expect(s.finProjetee).toBe('2027-T3')
    expect(s.atterrissage).toBe(75)
  })

  it('trimestresServis ignore les prévus nuls du phasage', () => {
    expect(trimestresServis([{ trimestre: T('2027-T1'), build: 0 }, { trimestre: T('2027-T2'), build: 12.4 }], [], []).map((t) => t.trimestre)).toEqual(['2027-T2'])
  })

  describe('étaler (proposition)', () => {
    it('+15 sur 3 trimestres : 25 → 20 chacun, total constant', () => {
      const s = situationAtterrissage(100, phasage, [releve('2027-T1', 40)], [])
      expect(etaler(s)).toEqual({ proposition: { '2027-T2': 20, '2027-T3': 20, '2027-T4': 20 }, nonAbsorbe: 0 })
    })
    it('l\'arrondi à l\'euro va sur le dernier trimestre', () => {
      const s = situationAtterrissage(100, phasage, [releve('2027-T1', 41)], [])
      expect(etaler(s)?.proposition).toEqual({ '2027-T2': 20, '2027-T3': 20, '2027-T4': 19 })
    })
    it('marge : les trimestres restants montent', () => {
      const s = situationAtterrissage(100, phasage, [releve('2027-T1', 10)], [])
      expect(etaler(s)?.proposition).toEqual({ '2027-T2': 30, '2027-T3': 30, '2027-T4': 30 })
    })
    it('jamais sous zéro : le reste est rendu en nonAbsorbe', () => {
      const p = etaler(situationAtterrissage(100, phasage, [releve('2027-T1', 140)], []))
      expect(Object.values(p?.proposition ?? {}).every((v) => v >= 0)).toBe(true)
      expect(p?.nonAbsorbe).toBe(40)
    })
    it('sans écart ou sans trimestre restant : aucune proposition', () => {
      expect(etaler(situationAtterrissage(100, phasage, [], []))).toBeNull()
      expect(etaler(situationAtterrissage(100, phasage.slice(0, 1), [releve('2027-T1', 90)], []))).toBeNull()
    })
    it('jusqua plus tard : le reste à engager sur davantage de trimestres, la durée s\'allonge', () => {
      const s = situationAtterrissage(100, phasage, [releve('2027-T1', 40)], [])
      expect(etaler(s, { jusqua: T('2028-T1') })).toEqual({ proposition: { '2027-T2': 15, '2027-T3': 15, '2027-T4': 15, '2028-T1': 15 }, nonAbsorbe: 0 })
    })
    it('jusqua plus tôt : les trimestres au-delà passent à 0', () => {
      const s = situationAtterrissage(100, phasage, [releve('2027-T1', 40)], [])
      expect(etaler(s, { jusqua: T('2027-T3') })).toEqual({ proposition: { '2027-T2': 30, '2027-T3': 30, '2027-T4': 0 }, nonAbsorbe: 0 })
    })
    it('jusqua au-delà de 8 trimestres après la fin prévue, ou avant le premier restant : refusé', () => {
      const s = situationAtterrissage(100, phasage, [releve('2027-T1', 40)], [])
      expect(etaler(s, { jusqua: T('2030-T1') })).toBeNull()
      expect(etaler(s, { jusqua: T('2027-T1') })).toBeNull()
    })
  })

  it('un relevé du schéma porte ses défauts (jours nul, source saisie)', () => {
    expect(ReleveConsomme.parse({ trimestre: '2027-T1', euros: 40, le: '2027-04-02', par: 'Inès Roux' })).toMatchObject({ jours: null, source: 'saisie' })
  })
})
