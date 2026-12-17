import { describe, expect, it } from 'vitest'
import {
  appliquerOption, automatiquesDe, categoriePoint, Decision, DemandeBudgetaire, natureDemande, sujetAdmis, sujetDeDecision,
  type DecisionId, type InitiativeDuGeste, type IniId, type OptionDecision, type OptionId, type Trimestre,
} from '../src/index.ts'

const A = 'INI-004' as IniId
const demande = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  motif: 'exercice', sens: 'hausse', initiative: A, exercice: 'EXE-2027', montant: 500_000, capex: 420_000, opex: 80_000, justification: 'Besoin de build',
  situation: { budget: 900_000, budgetCapex: 700_000, budgetOpex: 200_000, atterrissage: null, ecart: null }, demandeLe: '2026-12-17', demandePar: 'USR-001', accorde: null, ...extra,
})
const decision = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'DEC-050', type: 'decision', typeDecision: 'arbitrage', statut: 'soumise', titre: 'Demande', typeInstance: 'comite_investissement', demandeBudgetaire: demande(),
  creeLe: '2026-12-17', creePar: 'USR-001', modifieLe: '2026-12-17', modifiePar: 'USR-001', ...extra,
})

describe('demande budgétaire', () => {
  it('accepte une demande cohérente et calcule sa nature', () => {
    const d = DemandeBudgetaire.parse(demande())
    expect(natureDemande(d)).toBe('capex_opex')
    expect(natureDemande({ capex: 100, opex: 0 })).toBe('capex')
    expect(natureDemande({ capex: 0, opex: 100 })).toBe('opex')
  })
  it('refuse capex + opex différent du montant, une rallonge en baisse, un accordé hors demande', () => {
    expect(DemandeBudgetaire.safeParse(demande({ opex: 10 })).success).toBe(false)
    expect(DemandeBudgetaire.safeParse(demande({ motif: 'rallonge', sens: 'baisse' })).success).toBe(false)
    expect(DemandeBudgetaire.safeParse(demande({ accorde: { montant: 450_000, capex: 450_000, opex: 0 } })).success).toBe(false)
    expect(DemandeBudgetaire.safeParse(demande({ accorde: { montant: 300_000, capex: 250_000, opex: 50_000 } })).success).toBe(true)
  })
  it('exige une décision arbitrage du comité d’investissement', () => {
    expect(Decision.safeParse(decision()).success).toBe(true)
    expect(Decision.safeParse(decision({ typeInstance: 'comite_dsi' })).success).toBe(false)
    expect(Decision.safeParse(decision({ typeDecision: 'adr' })).success).toBe(false)
  })
})

describe('sujets admis par comité', () => {
  const d = { typeDecision: 'arbitrage' as const, demandeBudgetaire: demande() }
  it('le comité d’investissement prend demandes et portes seulement', () => {
    expect(sujetAdmis('comite_investissement', sujetDeDecision(d))).toBe(true)
    expect(sujetAdmis('comite_investissement', sujetDeDecision({ typeDecision: 'porte' }))).toBe(true)
    expect(sujetAdmis('comite_investissement', sujetDeDecision({ typeDecision: 'arbitrage' }))).toBe(false)
    expect(sujetAdmis('comite_investissement', sujetDeDecision({ typeDecision: 'adr' }))).toBe(false)
  })
  it('l’architecture ne prend que ses avis et ADR, le comité MEP aucune décision', () => {
    expect(sujetAdmis('revue_architecture', sujetDeDecision({ typeDecision: 'adr' }))).toBe(true)
    expect(sujetAdmis('revue_architecture', sujetDeDecision(d))).toBe(false)
    expect(sujetAdmis('comite_mep', sujetDeDecision({ typeDecision: 'adr' }))).toBe(false)
    expect(sujetAdmis('comite_dsi', sujetDeDecision({ typeDecision: 'arbitrage' }))).toBe(true)
    expect(sujetAdmis('comite_dsi', sujetDeDecision(d))).toBe(false)
  })
  it('catégorie du point', () => {
    expect(categoriePoint(d)).toBe('demande_budgetaire')
  })
})

describe('effet d’une demande accordée', () => {
  const ini: InitiativeDuGeste = { id: A, titre: A, statut: 'en_realisation', portefeuille: 'digital', debut: '2027-T1' as Trimestre, duree: 4, lots: [] }
  const m = new Map<IniId, InitiativeDuGeste>([[A, ini]])
  const option = (code: 'accorder' | 'accorder_partiel'): Pick<OptionDecision, 'effet'> => ({ effet: { code, initiative: A, jours: null, trimestres: null, ...(code === 'accorder' ? { montant: 500_000, capex: 420_000 } : {}) } })
  const id = 'DEC-050' as DecisionId
  it('une option accorder relève le budget en hausse et le baisse en baisse', () => {
    expect(automatiquesDe(option('accorder').effet ?? null, { budget: true, dependanceTenue: false })).toEqual(['releve_budget'])
    const hausse = appliquerOption(option('accorder'), m, ['releve_budget'], new Set(), id, { sens: 'hausse', montant: 500_000, capex: 420_000, opex: 80_000 })
    expect(hausse.ecritures).toEqual([{ initiative: A, demande: { sens: 'hausse', montant: 500_000, capex: 420_000, opex: 80_000 } }])
    expect(hausse.lignes[0]?.apres).toBe('+500000')
    const baisse = appliquerOption(option('accorder_partiel'), m, ['releve_budget'], new Set(), id, { sens: 'baisse', montant: 200_000, capex: 200_000, opex: 0 })
    expect(baisse.lignes[0]?.apres).toBe('-200000')
  })
  it('décochée, la ligne devient une tâche ; sans montant, rien n’est écrit', () => {
    const r = appliquerOption(option('accorder'), m, ['releve_budget'], new Set(['releve_budget']), id, { sens: 'hausse', montant: 500_000, capex: 420_000, opex: 80_000 })
    expect(r.ecritures).toEqual([])
    expect(r.taches).toHaveLength(1)
    expect(appliquerOption(option('accorder_partiel'), m, ['releve_budget'], new Set(), id, null).ecritures).toEqual([])
  })
})
