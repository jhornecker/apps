import { describe, expect, it } from 'vitest'
import { AttenduRevue, Initiative, IssueRevue, RevueEngagement, RevueIniId, sansRevuesVides, issueDuType } from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'
import { revue, revueTranchee } from './fixtures/revues.ts'

describe('RevueIniId', () => {
  it('accepte INI-001-E3 et refuse les autres préfixes et les chemins', () => {
    expect(RevueIniId.safeParse('INI-001-E3').success).toBe(true)
    expect(RevueIniId.safeParse('INI-001-R3').success).toBe(false)
    expect(RevueIniId.safeParse('INI-001-E0').success).toBe(false)
    expect(RevueIniId.safeParse('../INI-001-E3').success).toBe(false)
  })
})

describe('issues par type', () => {
  it('les portes ont go, go_reserves, go_partiel, ajourne, no_go ; l\'intermédiaire ses cinq issues', () => {
    expect(IssueRevue.options).toHaveLength(10)
    expect(['go', 'go_reserves', 'go_partiel', 'ajourne', 'no_go'].every((i) => issueDuType('b', IssueRevue.parse(i)))).toBe(true)
    expect(issueDuType('intermediaire', 'go')).toBe(false)
    expect(issueDuType('b', 'confirme')).toBe(false)
    expect(['confirme', 'reduit', 'refuse', 'suspendu', 'arrete'].every((i) => issueDuType('intermediaire', IssueRevue.parse(i)))).toBe(true)
  })
})

describe('RevueEngagement', () => {
  it('une revue minimale prend ses défauts', () => {
    const r = revue()
    expect(r).toMatchObject({ perimetre: { portee: 'initiative' }, motif: null, seance: null, instance: null, budgetPropose: null, attendus: [], instantane: null, issue: null, decision: null })
  })
  it('refuse un champ inconnu (schéma strict)', () => {
    expect(RevueEngagement.safeParse({ id: 'INI-009-E1', type: 'b', creeLe: '2027-01-05', creePar: 'x', declencheur: 'trimestre' }).success).toBe(false)
  })
  it('l\'intermédiaire exige un motif ; une porte n\'en a pas', () => {
    expect(RevueEngagement.safeParse({ id: 'INI-009-E2', type: 'intermediaire', creeLe: '2027-01-05', creePar: 'x' }).success).toBe(false)
    expect(revue({ id: 'INI-009-E2', type: 'intermediaire', motif: 'budget' }).motif).toBe('budget')
    expect(RevueEngagement.safeParse({ id: 'INI-009-E1', type: 'b', motif: 'budget', creeLe: '2027-01-05', creePar: 'x' }).success).toBe(false)
  })
  it('la porte A porte toujours l\'initiative entière (perimetre_lots_porte_a)', () => {
    expect(RevueEngagement.safeParse({ id: 'INI-009-E1', type: 'a', perimetre: { portee: 'lots', lots: ['INI-009-L1'] }, creeLe: '2027-01-05', creePar: 'x' }).success).toBe(false)
    expect(revue({ perimetre: { portee: 'lots', lots: ['INI-009-L1', 'INI-009-L2'] } }).perimetre).toEqual({ portee: 'lots', lots: ['INI-009-L1', 'INI-009-L2'] })
  })
  it('l\'issue doit exister pour le type, et vient avec sa date', () => {
    expect(RevueEngagement.safeParse({ id: 'INI-009-E1', type: 'b', issue: 'confirme', trancheeLe: '2027-02-02', creeLe: '2027-01-05', creePar: 'x' }).success).toBe(false)
    expect(RevueEngagement.safeParse({ id: 'INI-009-E1', type: 'b', issue: 'go', creeLe: '2027-01-05', creePar: 'x' }).success).toBe(false)
    expect(revueTranchee({ issue: 'go_partiel' }).issue).toBe('go_partiel')
  })
  it('l\'avis et sa décision vont ensemble', () => {
    expect(RevueEngagement.safeParse({ id: 'INI-009-E1', type: 'b', avis: 'favorable', creeLe: '2027-01-05', creePar: 'x' }).success).toBe(false)
    expect(revue({ avisArchi: 'DEC-040', avis: 'favorable' }).avis).toBe('favorable')
  })
  it('le budget proposé range le budget vu et l\'écart demandé', () => {
    const r = revue({ budgetPropose: { avantVu: { montant: 120000, dureeTrimestres: 4 }, ecart: { montant: 40000, dureeTrimestres: 1 } } })
    expect(r.budgetPropose?.ecart).toEqual({ montant: 40000, dureeTrimestres: 1 })
    expect(revue({ budgetPropose: {} }).budgetPropose).toEqual({ avantVu: { montant: null, dureeTrimestres: null }, ecart: { montant: null, dureeTrimestres: null }, trace: null })
  })
})

describe('AttenduRevue : forçage', () => {
  it('un forçage porte statut fourni, motif, auteur et date', () => {
    expect(AttenduRevue.safeParse({ code: 'hld', statut: 'fourni', force: true, motif: 'réserves levées en séance', par: 'a.durand', le: '2027-01-20' }).success).toBe(true)
    expect(AttenduRevue.safeParse({ code: 'hld', statut: 'fourni', force: true }).success).toBe(false)
    expect(AttenduRevue.safeParse({ code: 'hld', statut: 'partiel', force: true, motif: 'x', par: 'a', le: '2027-01-20' }).success).toBe(false)
    expect(AttenduRevue.safeParse({ code: 'cadrage', statut: 'fourni', motif: 'x', par: 'a', le: '2027-01-20' }).success).toBe(false)
    expect(AttenduRevue.parse({ code: 'cadrage', statut: 'fourni' })).toMatchObject({ force: false, motif: null })
  })
})

describe('initiative : revues et compteurRevues', () => {
  it('défauts : aucune revue, compteur à 0, plus de champ `portes`', () => {
    const i = Initiative.parse(INITIATIVE)
    expect(i.revues).toEqual([])
    expect(i.compteurRevues).toBe(0)
    expect('portes' in i).toBe(false)
  })
  it('accepte jusqu\'à 60 revues, pas 61', () => {
    const r = (n: number) => ({ id: `INI-009-E${n}`, type: 'intermediaire', motif: 'budget', creeLe: '2027-01-05', creePar: 'x' })
    expect(Initiative.safeParse({ ...INITIATIVE, revues: Array.from({ length: 60 }, (_, k) => r(k + 1)) }).success).toBe(true)
    expect(Initiative.safeParse({ ...INITIATIVE, revues: Array.from({ length: 61 }, (_, k) => r(k + 1)) }).success).toBe(false)
  })
  it('l\'état de validation « suspendue » existe', () => {
    expect(Initiative.parse({ ...INITIATIVE, validation: 'suspendue' }).validation).toBe('suspendue')
  })
  it('sansRevuesVides retire les champs vides et garde les revues posées', () => {
    expect(sansRevuesVides({ type: 'initiative', revues: [], compteurRevues: 0, id: 'INI-009' })).toEqual({ type: 'initiative', id: 'INI-009' })
    expect(sansRevuesVides({ type: 'initiative', revues: [{}], compteurRevues: 1 })).toEqual({ type: 'initiative', revues: [{}], compteurRevues: 1 })
    expect(sansRevuesVides({ type: 'decision', revues: [] })).toEqual({ type: 'decision', revues: [] })
    // UX-E35 : `reouvertures` vides est omis de chaque revue, rempli il est gardé.
    expect(sansRevuesVides({ type: 'initiative', revues: [{ id: 'a', reouvertures: [] }, { id: 'b', reouvertures: [{ motif: 'x' }] }], compteurRevues: 2 })).toEqual({
      type: 'initiative', revues: [{ id: 'a' }, { id: 'b', reouvertures: [{ motif: 'x' }] }], compteurRevues: 2,
    })
    expect(RevueEngagement.parse(revue()).reouvertures).toEqual([])
  })
})
