import { describe, expect, it } from 'vitest'
import {
  capaciteEquipesPortefeuille, chargeDesEquipes, choixEquipes, Equipe, IniId, niveauDeCharge, ParametragePortefeuilles, reconnaitreEquipe, resoudreEquipe, tauxDeCharge,
  type InitiativeACharger, type LotIniId, type Trimestre,
} from '../src/index.ts'

const eq = (code: string, libelle: string, portefeuille: string | null, personnes: number, active = true): Equipe => Equipe.parse({ code, libelle, portefeuille, personnes, active })
const EQUIPES = [eq('data', 'Équipe Data', 'data', 6), eq('portail', 'Équipe Portail', 'digital', 4), eq('securite', 'Sécurité', null, 2), eq('ancienne', 'Ancienne', 'digital', 3, false)]
const T: Trimestre[] = ['2027-T1', '2027-T2', '2027-T3', '2027-T4']
const ini = (surcharge: Partial<InitiativeACharger> = {}): InitiativeACharger => ({
  id: IniId.parse('INI-001'), statut: 'en_instruction', demarrage: '2027-T1' as Trimestre, dureeTrimestres: 2, equipe: null, lots: [], ...surcharge,
})
const lot = (n: number, s: Record<string, unknown> = {}) => ({ id: `INI-001-L${String(n)}` as LotIniId, statut: 'planifie', dureeTrimestres: 1, demarrage: null, equipe: null, chargeJh: null, ...s })

describe('équipes déclarées', () => {
  it('capacité du portefeuille = somme de ses équipes actives', () => {
    expect(capaciteEquipesPortefeuille(EQUIPES, 'digital')).toBe(4)
    expect(capaciteEquipesPortefeuille(EQUIPES, null)).toBe(2)
  })
  it('reconnaît un code, un libellé normalisé (casse, accents) ; sinon non reconnue', () => {
    expect(reconnaitreEquipe('data', EQUIPES)?.code).toBe('data')
    expect(reconnaitreEquipe(' équipe data ', EQUIPES)?.code).toBe('data')
    expect(reconnaitreEquipe('SECURITE', EQUIPES)?.code).toBe('securite')
    expect(resoudreEquipe('Facturation', EQUIPES)).toEqual({ genre: 'non_reconnue', texte: 'Facturation' })
    expect(resoudreEquipe(null, EQUIPES)).toBeNull()
  })
  it('choix : portefeuille, transverses, autres ; actives seulement', () => {
    expect(choixEquipes(EQUIPES, 'digital').map((c) => `${c.equipe.code}:${c.groupe}`)).toEqual(['portail:portefeuille', 'securite:transverse', 'data:autre'])
  })
  it('le paramétrage refuse un code d\'équipe en double', () => {
    expect(ParametragePortefeuilles.safeParse({ equipes: [EQUIPES[0], EQUIPES[0]] }).success).toBe(false)
  })
})

describe('chargeDesEquipes', () => {
  it('sans Budget : un lot sans estimation occupe 1 ETP pendant sa durée, hérite de l\'équipe de l\'initiative', () => {
    const r = chargeDesEquipes([ini({ equipe: 'portail', lots: [lot(1, { dureeTrimestres: 2 })] })], EQUIPES, T, 50)
    expect(r.parEquipe['portail']).toEqual([1, 1, 0, 0])
  })
  it('sans Budget : jours estimés répartis sur la durée (50 jours = 1 ETP par trimestre) ; un lot remplace l\'équipe', () => {
    const r = chargeDesEquipes([ini({ equipe: 'portail', lots: [lot(1, { dureeTrimestres: 2, chargeJh: 200, equipe: 'data' }), lot(2, { demarrage: '2027-T3' })] })], EQUIPES, T, 50)
    expect(r.parEquipe['data']).toEqual([2, 2, 0, 0])
    expect(r.parEquipe['portail']).toEqual([0, 0, 1, 0])
  })
  it('lots abandonnés ou livrés ne chargent pas ; sans équipe et non reconnue séparées', () => {
    const r = chargeDesEquipes([ini({ lots: [lot(1, { statut: 'livre' }), lot(2, { statut: 'abandonne' }), lot(3, { equipe: 'Facturation', demarrage: '2027-T2' })] })], EQUIPES, T, 50)
    expect(r.sansEquipe).toEqual([0, 0, 0, 0])
    expect(Object.values(r.nonReconnues)[0]).toEqual({ texte: 'Facturation', charge: [0, 1, 0, 0] })
  })
  it('initiative sans lot : le lot implicite porte la charge', () => {
    expect(chargeDesEquipes([ini({ equipe: 'data', dureeTrimestres: 1 })], EQUIPES, T, 50).parEquipe['data']).toEqual([1, 0, 0, 0])
  })
  it('avec Budget : la charge de l\'initiative est répartie entre les lots actifs, prorata des jours si tous estimés, sinon parts égales', () => {
    const base = [2, 0, 0, 0]
    const a = chargeDesEquipes([ini({ chargeBudgetEtp: base, equipe: 'portail', lots: [lot(1, { demarrage: '2027-T1', chargeJh: 30, equipe: 'data' }), lot(2, { demarrage: '2027-T1', chargeJh: 10 })] })], EQUIPES, T, 50)
    expect(a.parEquipe['data']?.[0]).toBe(1.5)
    expect(a.parEquipe['portail']?.[0]).toBe(0.5)
    const b = chargeDesEquipes([ini({ chargeBudgetEtp: base, equipe: 'portail', lots: [lot(1, { demarrage: '2027-T1', chargeJh: 30, equipe: 'data' }), lot(2, { demarrage: '2027-T1' })] })], EQUIPES, T, 50)
    expect(b.parEquipe['data']?.[0]).toBe(1)
  })
})

describe('seuils', () => {
  it('orange sous 50 % (sous-occupation), rouge au-delà de 100 % (surcharge), neutre entre les deux', () => {
    expect(niveauDeCharge(0, 4)).toBeNull()
    expect(niveauDeCharge(1.9, 4)).toBe('orange')
    expect(niveauDeCharge(2, 4)).toBe('normal')
    expect(niveauDeCharge(3.5, 4)).toBe('normal')
    expect(niveauDeCharge(4, 4)).toBe('normal')
    expect(niveauDeCharge(4.1, 4)).toBe('rouge')
    expect(niveauDeCharge(1, 0)).toBe('rouge')
    expect(tauxDeCharge(3, 4)).toBe(75)
    expect(tauxDeCharge(3, 0)).toBeNull()
  })

  it('le niveau se calcule sur le pourcentage entier affiché : couleur et chiffre ne se contredisent jamais', () => {
    expect(niveauDeCharge(2.49, 5)).toBe('normal') // 49,8 % s'affiche 50 %
    expect(tauxDeCharge(2.49, 5)).toBe(50)
    expect(niveauDeCharge(5.02, 5)).toBe('normal') // 100,4 % s'affiche 100 %
    expect(tauxDeCharge(5.02, 5)).toBe(100)
    expect(niveauDeCharge(2.4, 5)).toBe('orange') // 48 %
    expect(tauxDeCharge(2.4, 5)).toBe(48)
    expect(niveauDeCharge(5.1, 5)).toBe('rouge') // 102 %
    expect(tauxDeCharge(5.1, 5)).toBe(102)
    expect(niveauDeCharge(0.5, 0)).toBe('rouge')
  })
})
