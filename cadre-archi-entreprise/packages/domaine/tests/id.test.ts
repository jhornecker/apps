import { describe, expect, it } from 'vitest'
import { DecisionId, AppId, CapId, EnjId, GapId, IniId, NcId, ScnId, ObjetId, PREFIXE_PAR_TYPE, RegId, InstanceId, TYPES_OBJET, typeDepuisId } from '../src/index.ts'

const VALIDES = [
  [IniId, 'INI-009'], [IniId, 'INI-1234'],
  [DecisionId, 'ADR-034'],
  [RegId, 'REG-DON-01'], [RegId, 'REG-SAAS-02'],
  [GapId, 'G-03'], [GapId, 'G-123'],
  [EnjId, 'ENJ-02'],
  [CapId, 'CAP-05'],
  [AppId, 'APP-007'],
  [InstanceId, 'REV-2026-12'],
  [NcId, 'NC-014'],
  [ScnId, 'SCN-001'], [ScnId, 'SCN-DIG-B'], [ScnId, 'SCN-MA-DSI-REF'],
] as const

const INVALIDES = ['', 'INI-9', 'INI-009 ', ' INI-009', 'ini-009', 'INI-009/../x', '../INI-009', 'INI-009\n', 'ADR-34', 'REG-don-01', 'REG-01', 'G-3', 'REV-2026-1', 'REV-26-12', 'NC-14', 'APP-07']

describe('ID typés', () => {
  it.each(VALIDES)('accepte %#', (schema, valeur) => {
    expect(schema.safeParse(valeur).success).toBe(true)
  })

  it.each(INVALIDES)('refuse « %s » pour tous les types', (valeur) => {
    for (const schema of [IniId, DecisionId, RegId, GapId, EnjId, CapId, AppId, InstanceId, NcId]) {
      expect(schema.safeParse(valeur).success, `${schema.constructor.name} ${JSON.stringify(valeur)}`).toBe(false)
    }
  })

  it('refuse l’ID d’un autre type', () => {
    expect(DecisionId.safeParse('INI-009').success).toBe(false)
    expect(IniId.safeParse('ADR-034').success).toBe(false)
  })

  it('aucun ID valide ne contient « / » ni « .. »', () => {
    for (const [, valeur] of VALIDES) {
      expect(valeur).not.toMatch(/\/|\.\./)
    }
    for (const dangereux of ['INI-009/..', 'INI-../009', 'REG-../..-01', 'INI-009%2F', 'APP-007\\x']) {
      expect(ObjetId.safeParse(dangereux).success).toBe(false)
    }
  })

  it('déduit le type d’objet depuis l’ID', () => {
    expect(typeDepuisId('INI-009')).toBe('initiative')
    expect(typeDepuisId('G-03')).toBe('gap')
    expect(typeDepuisId('REG-SAAS-02')).toBe('regle')
    expect(typeDepuisId('REV-2026-12')).toBe('instance')
    expect(typeDepuisId('NC-014')).toBe('nc')
    expect(typeDepuisId('XXX-001')).toBeNull()
    expect(typeDepuisId('INI-009/..')).toBeNull()
  })

  it('un ID de scénario est reconnu et ne confond pas les types', () => {
    expect(typeDepuisId('SCN-DIG-B')).toBe('scenario')
    expect(typeDepuisId('SCN-014')).toBe('scenario')
    for (const faux of ['SCN-', 'SCN-dig', 'SCN-DIG/..', 'SCN-DIG-', 'scn-001', 'SCN-DIG-B\n']) expect(ScnId.safeParse(faux).success, faux).toBe(false)
  })

  it('couvre les treize types, chacun avec un préfixe distinct', () => {
    expect(TYPES_OBJET).toHaveLength(13)
    expect(new Set(Object.values(PREFIXE_PAR_TYPE)).size).toBe(13)
  })
})

describe('typage (compilation)', () => {
  it('le compilateur distingue les ID', () => {
    const ini = IniId.parse('INI-009')
    const accepteIni = (valeur: typeof ini): string => valeur
    expect(accepteIni(ini)).toBe('INI-009')
    // @ts-expect-error un DecisionId n'est pas un IniId
    accepteIni(DecisionId.parse('ADR-034'))
  })
})
