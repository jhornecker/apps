import { describe, expect, it } from 'vitest'
import { Enjeu, Gap, ResultatCle, erreursCoherence, progressionResultat, type NiveauxEnjeux } from '../src/index.ts'

const base = { type: 'enjeu', statut: 'valide', origine: 'sdsi', titre: 'T', creeLe: '2026-12-01', creePar: 'a', modifieLe: '2026-12-01', modifiePar: 'a' }
const enjeu = (s: Record<string, unknown>) => Enjeu.parse({ ...base, id: 'ENJ-01', ...s })
const kr = (s: Record<string, unknown>) => ResultatCle.safeParse({ id: 'KR-1', libelle: 'x', mode: 'saisi', unite: 'pourcentage', depart: 10, actuel: 20, cible: 60, ...s })
const NIV: NiveauxEnjeux = new Map([['ENJ-01', 'strategique'], ['ENJ-02', 'operationnel']])
const ctx = { adrs: [], niveauxEnjeux: NIV }

describe('enjeu OKR', () => {
  it('lit un ancien fichier comme opérationnel sans résultat clé', () => {
    const e = enjeu({})
    expect(e.niveau).toBe('operationnel')
    expect(e.resultatsCles).toEqual([])
  })

  it('garde au plus 20 résultats clés, dépréciés compris (UX-E42 : le plafond de 5 actifs est contrôlé par les commandes)', () => {
    const krs = Array.from({ length: 21 }, (_, i) => ({ id: `KR-${i + 1}`, libelle: 'x', mode: 'saisi', unite: 'nombre', cible: 5 }))
    expect(Enjeu.safeParse({ ...base, id: 'ENJ-02', resultatsCles: krs }).success).toBe(false)
  })

  it('RG-ENJ-04 : calcul requis si et seulement si mode calculé', () => {
    expect(kr({ mode: 'calcule', actuel: null }).success).toBe(false)
    expect(kr({ mode: 'calcule', actuel: null, calcul: { code: 'part_applications_hors_support', critiques: true } }).success).toBe(true)
    expect(kr({ calcul: { code: 'part_applications_hors_support', critiques: true } }).success).toBe(false)
    expect(kr({ mode: 'calcule', actuel: 5, calcul: { code: 'part_applications_hors_support', critiques: true } }).success).toBe(false)
  })

  it('RG-ENJ-04 : jalon entier borné ; cible nulle seulement sans valeurs', () => {
    expect(kr({ mode: 'jalon', unite: 'nombre', depart: null, actuel: 2, cible: 4 }).success).toBe(true)
    expect(kr({ mode: 'jalon', unite: 'nombre', depart: null, actuel: 5, cible: 4 }).success).toBe(false)
    expect(kr({ mode: 'jalon', unite: 'nombre', depart: null, actuel: 1, cible: 2.5 }).success).toBe(false)
    expect(kr({ cible: null, depart: null, actuel: null }).success).toBe(true)
    expect(kr({ cible: null }).success).toBe(false)
  })

  it('RG-ENJ-07 : progression', () => {
    expect(progressionResultat({ mode: 'saisi', depart: 10, actuel: 20, cible: 60 })).toBe(20)
    expect(progressionResultat({ mode: 'saisi', depart: null, actuel: 30, cible: 60 })).toBe(50)
    expect(progressionResultat({ mode: 'saisi', depart: 80, actuel: 60, cible: 40 })).toBe(50)
    expect(progressionResultat({ mode: 'saisi', depart: 10, actuel: 90, cible: 60 })).toBe(100)
    expect(progressionResultat({ mode: 'saisi', depart: 10, actuel: -5, cible: 60 })).toBe(0)
    expect(progressionResultat({ mode: 'saisi', depart: 10, actuel: null, cible: 60 })).toBeNull()
    expect(progressionResultat({ mode: 'saisi', depart: 60, actuel: 60, cible: 60 })).toBeNull()
    expect(progressionResultat({ mode: 'jalon', depart: null, actuel: 1, cible: 4 })).toBe(25)
    expect(progressionResultat({ mode: 'calcule', depart: 0, actuel: null, cible: 100 }, 42)).toBe(42)
  })

  it('RG-ENJ-02 : repond_a unique et vers un stratégique', () => {
    const lien = (cible: string) => ({ type: 'repond_a', cible })
    expect(erreursCoherence(enjeu({ id: 'ENJ-02', liens: [lien('ENJ-01')] }), ctx)).toEqual([])
    expect(erreursCoherence(enjeu({ id: 'ENJ-03', liens: [lien('ENJ-02')] }), ctx)).toHaveLength(1)
    expect(erreursCoherence(enjeu({ id: 'ENJ-03', liens: [lien('ENJ-01'), lien('ENJ-04')] }), ctx).length).toBeGreaterThan(0)
    expect(erreursCoherence(enjeu({ liens: [lien('ENJ-04')], niveau: 'strategique' }), ctx)).not.toEqual([])
  })

  it('RG-ENJ-03 : un stratégique ne porte ni résultat clé, ni capacité visée ; un gap ne le sert pas', () => {
    const k = { id: 'KR-1', libelle: 'x', mode: 'saisi', unite: 'nombre', cible: 5 }
    expect(erreursCoherence(enjeu({ niveau: 'strategique', resultatsCles: [k] }), ctx)).not.toEqual([])
    expect(erreursCoherence(enjeu({ niveau: 'strategique', liens: [{ type: 'vise', cible: 'CAP-001' }] }), ctx)).not.toEqual([])
    const gap = Gap.parse({ id: 'G-001', type: 'gap', statut: 'ouvert', priorite: 'haute', etatActuel: 'a', etatCible: 'b', titre: 'g', creeLe: '2026-12-01', creePar: 'a', modifieLe: '2026-12-01', modifiePar: 'a', liens: [{ type: 'sert', cible: 'ENJ-01' }] })
    expect(erreursCoherence(gap, ctx)).not.toEqual([])
    expect(Gap.parse({ ...gap, echeance: '2027-06-30' }).echeance).toBe('2027-06-30')
    expect(gap.echeance).toBeNull()
  })

  it('RG-ENJ-05 : un stratégique n’est jamais proposé ni d’origine initiative', () => {
    expect(erreursCoherence(enjeu({ niveau: 'strategique', statut: 'propose' }), ctx)).toMatchObject([{ detail: 'strategique_valide' }])
    expect(erreursCoherence(enjeu({ niveau: 'strategique', origine: 'initiative', statut: 'valide' }), ctx)).toMatchObject([{ detail: 'strategique_origine_sdsi' }])
    expect(erreursCoherence(enjeu({ niveau: 'strategique', statut: 'deprecie', depreciation: { le: '2026-11-28', par: 'a.durand', motif: 'Abandonné', avant: 'valide' } }), ctx)).toEqual([])
  })
})
