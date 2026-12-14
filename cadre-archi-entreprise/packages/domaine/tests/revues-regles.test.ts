import { describe, expect, it } from 'vitest'
import {
  PARAMETRAGE_VALIDATION_PAR_DEFAUT, ParametrageValidation, alertesRevues, controlerSeance, rattacherAvis, refusFranchissementRevue, refusIssue, refusModification, refusPerimetre, refusPreparation,
  type DateIso, type DecisionId, type InstanceId, type LotIniId,
} from '../src/index.ts'
import { initiativeRevues, revue, revueTranchee } from './fixtures/revues.ts'

const code = (e: { code: string; raison?: string } | null) => (e === null ? null : e.raison ?? e.code)
const L = (n: number) => `INI-009-L${n}` as LotIniId

describe('RG-REV-01 et RG-REV-03 : préparer une revue', () => {
  it('nominal : une première revue A, B ou intermédiaire', () => {
    expect(refusPreparation(initiativeRevues({ validation: 'idee' }), 'a')).toBeNull()
    expect(refusPreparation(initiativeRevues({ validation: 'avant_projet' }), 'b')).toBeNull()
    expect(refusPreparation(initiativeRevues(), 'intermediaire')).toBeNull()
  })
  it('une revue a ou b franchie : pas de seconde', () => {
    const i = initiativeRevues({ revues: [revueTranchee({ id: 'INI-009-E1', type: 'a' })] })
    expect(code(refusPreparation(i, 'a'))).toBe('revue_deja_franchie')
    expect(code(refusPreparation(i, 'b'))).toBeNull()
  })
  it('une seule revue non tranchée par type, intermédiaire comprise', () => {
    const i = initiativeRevues({ revues: [revue({ id: 'INI-009-E1', type: 'intermediaire', motif: 'budget' })] })
    expect(refusPreparation(i, 'intermediaire')).toMatchObject({ code: 'revue_refusee', raison: 'revue_non_tranchee_existante', revue: 'INI-009-E1' })
    expect(code(refusPreparation(initiativeRevues({ validation: 'avant_projet', revues: [revue({ id: 'INI-009-E1', type: 'b' })] }), 'b'))).toBe('revue_non_tranchee_existante')
  })
  it('une A ou une B ajournée peut être suivie d\'une nouvelle ; les intermédiaires tranchées ne limitent pas', () => {
    const ajournee = revueTranchee({ id: 'INI-009-E1', type: 'b', issue: 'ajourne' })
    expect(refusPreparation(initiativeRevues({ validation: 'ajournee', revues: [ajournee] }), 'b')).toBeNull()
    const inter = [1, 2, 3].map((n) => revueTranchee({ id: `INI-009-E${n}`, type: 'intermediaire', motif: 'budget', issue: 'confirme' }))
    expect(refusPreparation(initiativeRevues({ revues: inter }), 'intermediaire')).toBeNull()
  })
  it('RG-REV-03 : une intermédiaire suppose un projet en réalisation ou suspendu', () => {
    for (const v of ['idee', 'avant_projet', 'ajournee', 'livree', 'abandonnee']) expect(code(refusPreparation(initiativeRevues({ validation: v }), 'intermediaire'))).toBe('revue_intermediaire_hors_realisation')
    expect(refusPreparation(initiativeRevues({ validation: 'suspendue' }), 'intermediaire')).toBeNull()
  })
})

describe('RG-REV-04 : modifier, retirer, rattacher un avis', () => {
  it('une revue tranchée ne se modifie plus', () => {
    expect(code(refusModification(revueTranchee(), 'modifier', false))).toBe('revue_tranchee')
    expect(code(refusModification(revueTranchee(), 'seance', false))).toBe('revue_tranchee')
  })
  it('décision soumise : ni retrait ni modification, sauf la séance', () => {
    expect(code(refusModification(revue(), 'retirer', true))).toBe('decision_soumise')
    expect(code(refusModification(revue(), 'modifier', true))).toBe('decision_soumise')
    expect(refusModification(revue(), 'seance', true)).toBeNull()
    expect(refusModification(revue(), 'retirer', false)).toBeNull()
  })
  it('l\'avis rendu après la revue se rattache sans toucher à l\'instantané', () => {
    const r = revueTranchee()
    const apres = rattacherAvis(r, { decision: 'DEC-050' as DecisionId, avis: 'favorable' })
    expect(apres).toMatchObject({ avisArchi: 'DEC-050', avis: 'favorable', issue: 'go', instantane: r.instantane })
  })
})

describe('RG-REV-05 : la séance choisie doit convenir', () => {
  const seance = (surcharge: object = {}) => ({ typeInstance: 'comite_investissement' as const, portefeuille: null, statut: 'planifiee' as const, date: '2027-03-10' as DateIso, ...surcharge })
  const ctx = { portefeuille: 'digital', instanceDuType: 'comite_investissement' as const, aujourdhui: '2027-02-01' as DateIso }
  it('nominal : même type d\'instance, séance sans portefeuille', () => {
    expect(controlerSeance(revue(), seance(), ctx)).toEqual({ ok: true, valeur: { regularisation: false } })
  })
  it('refus : autre type d\'instance ou autre portefeuille', () => {
    expect(controlerSeance(revue(), seance({ typeInstance: 'comite_dsi' }), ctx)).toMatchObject({ ok: false, erreur: { raison: 'seance_ne_convient_pas' } })
    expect(controlerSeance(revue(), seance({ portefeuille: 'finance' }), ctx)).toMatchObject({ ok: false })
    expect(controlerSeance(revue(), seance({ portefeuille: 'digital' }), ctx).ok).toBe(true)
  })
  it('l\'instance propre de la revue l\'emporte sur celle du paramétrage', () => {
    expect(controlerSeance(revue({ instance: 'comite_dsi' }), seance({ typeInstance: 'comite_dsi' }), ctx).ok).toBe(true)
  })
  it('une séance passée ou close est acceptée et signalée régularisation', () => {
    expect(controlerSeance(revue(), seance({ date: '2027-01-10' }), ctx)).toEqual({ ok: true, valeur: { regularisation: true } })
    expect(controlerSeance(revue(), seance({ statut: 'close' }), ctx)).toEqual({ ok: true, valeur: { regularisation: true } })
  })
})

describe('RG-REV-25 : périmètre en lots', () => {
  const i = initiativeRevues({ lots: [{ id: 'INI-009-L1', titre: 'a', statut: 'planifie' }, { id: 'INI-009-L2', titre: 'b', statut: 'abandonne' }], compteurLots: 2 })
  it('nominal : l\'initiative, ou des lots existants non abandonnés', () => {
    expect(refusPerimetre(i, 'b', { portee: 'initiative' })).toBeNull()
    expect(refusPerimetre(i, 'intermediaire', { portee: 'lots', lots: [L(1)] })).toBeNull()
  })
  it('refus : porte A en lots, lot inconnu, lot abandonné', () => {
    expect(code(refusPerimetre(i, 'a', { portee: 'lots', lots: [L(1)] }))).toBe('perimetre_lots_porte_a')
    expect(refusPerimetre(i, 'b', { portee: 'lots', lots: [L(1), L(7)] })).toMatchObject({ raison: 'lot_inconnu', detail: 'INI-009-L7' })
    expect(code(refusPerimetre(i, 'b', { portee: 'lots', lots: [L(2)] }))).toBe('lot_abandonne')
  })
})

describe('issues permises par type et par paramétrage', () => {
  it('nominal et refus', () => {
    const p = PARAMETRAGE_VALIDATION_PAR_DEFAUT
    expect(refusIssue(p, 'b', 'go_partiel')).toBeNull()
    expect(code(refusIssue(p, 'b', 'reduit'))).toBe('issue_hors_type')
    expect(code(refusIssue(ParametrageValidation.parse({ portes: { a: { issues: ['go'] } } }), 'a', 'no_go'))).toBe('issue_non_parametree')
  })
})

describe('RG-REV-26 et RG-VPB-06 : on n\'engage pas sans valeur ni sans chiffre', () => {
  const ini = initiativeRevues()
  const b = (ecart: object) => revue({ type: 'b', budgetPropose: { avantVu: {}, ecart } })
  it('porte B : go, go avec réserves et validé en partie exigent durée et montant', () => {
    for (const issue of ['go', 'go_reserves', 'go_partiel'] as const) {
      expect(refusFranchissementRevue(ini, b({ montant: 40000, dureeTrimestres: 2 }), issue, { budgetActif: true })).toBeNull()
      expect(refusFranchissementRevue(ini, b({ montant: 40000 }), issue, { budgetActif: true })).toBe('chiffre_manquant')
      expect(refusFranchissementRevue(ini, b({ dureeTrimestres: 2 }), issue, { budgetActif: true })).toBe('chiffre_manquant')
    }
    expect(refusFranchissementRevue(ini, revue({ type: 'b' }), 'go', { budgetActif: true })).toBe('chiffre_manquant')
  })
  it('sans l\'extension Budget, seule la durée est requise', () => {
    expect(refusFranchissementRevue(ini, b({ dureeTrimestres: 2 }), 'go', { budgetActif: false })).toBeNull()
    expect(refusFranchissementRevue(ini, b({ montant: 5 }), 'go', { budgetActif: false })).toBe('chiffre_manquant')
  })
  it('les autres issues de la porte B restent libres (RG-GAT-04)', () => {
    for (const issue of ['ajourne', 'no_go'] as const) expect(refusFranchissementRevue(initiativeRevues({ wsjf: null }), revue({ type: 'b' }), issue, { budgetActif: true })).toBeNull()
  })
  it('RG-VPB-06 : sans valeur déclarée, la porte B ne se franchit pas', () => {
    expect(refusFranchissementRevue(initiativeRevues({ wsjf: null }), b({ montant: 1, dureeTrimestres: 1 }), 'go', { budgetActif: true })).toBe('valeur_non_declaree')
    expect(refusFranchissementRevue(initiativeRevues({ wsjf: null }), revue({ type: 'a' }), 'go', { budgetActif: true })).toBeNull()
  })
  it('validé en partie exige un montant demandé, portes A et B', () => {
    expect(refusFranchissementRevue(ini, revue({ type: 'a' }), 'go_partiel', { budgetActif: true })).toBe('partiel_sans_budget')
    expect(refusFranchissementRevue(ini, revue({ type: 'a', budgetPropose: { ecart: { montant: 20000 } } }), 'go_partiel', { budgetActif: true })).toBeNull()
  })
  it('réduit et suspendu exigent le budget de l\'issue (montant avec Budget, sinon durée)', () => {
    const inter = revue({ type: 'intermediaire', motif: 'budget' })
    expect(refusFranchissementRevue(ini, inter, 'reduit', { budgetActif: true })).toBe('budget_issue_manquant')
    expect(refusFranchissementRevue(ini, inter, 'suspendu', { budgetActif: true, budgetIssue: { montant: null, dureeTrimestres: 3 } })).toBe('budget_issue_manquant')
    expect(refusFranchissementRevue(ini, inter, 'suspendu', { budgetActif: true, budgetIssue: { montant: 90000, dureeTrimestres: null } })).toBeNull()
    expect(refusFranchissementRevue(ini, inter, 'reduit', { budgetActif: false, budgetIssue: { montant: null, dureeTrimestres: 2 } })).toBeNull()
    expect(refusFranchissementRevue(ini, inter, 'confirme', { budgetActif: true })).toBeNull()
  })
})

describe('alertes (jamais bloquantes)', () => {
  it('RG-REV-02 : revue B préparée alors que la porte A n\'est ni franchie ni non passée', () => {
    const b = revue({ id: 'INI-009-E1', type: 'b' })
    expect(alertesRevues(initiativeRevues({ validation: 'idee', revues: [b] }))).toEqual([{ code: 'revue_b_avant_a', revue: 'INI-009-E1', lot: null }])
    const a = revueTranchee({ id: 'INI-009-E2', type: 'a' })
    expect(alertesRevues(initiativeRevues({ validation: 'avant_projet', revues: [a, b] }))).toEqual([])
    expect(alertesRevues(initiativeRevues({ validation: 'en_realisation', revues: [b] }))).toEqual([])
  })
  it('RG-REV-19 : avis dont la séance est postérieure à celle de la revue', () => {
    const r = revue({ id: 'INI-009-E1', type: 'b', avisArchi: 'DEC-040', avis: 'favorable' })
    const i = initiativeRevues({ validation: 'idee', revues: [revueTranchee({ id: 'INI-009-E2', type: 'a' }), r] })
    const tard = alertesRevues(i, { dateSeanceRevue: { 'INI-009-E1': '2027-02-01' }, dateSeanceAvis: { 'INI-009-E1': '2027-02-15' } })
    expect(tard).toEqual([{ code: 'avis_apres_revue', revue: 'INI-009-E1', lot: null }])
    expect(alertesRevues(i, { dateSeanceRevue: { 'INI-009-E1': '2027-02-15' }, dateSeanceAvis: { 'INI-009-E1': '2027-02-01' } })).toEqual([])
    expect(alertesRevues(i)).toEqual([])
  })
  it('RG-REV-27 : lot qui démarre hors des lots couverts, jamais avant qu\'il démarre', () => {
    const b = revueTranchee({ id: 'INI-009-E1', type: 'b', perimetre: { portee: 'lots', lots: [L(1), L(2)] } })
    const lots = [{ id: 'INI-009-L1', titre: 'a', statut: 'en_cours' }, { id: 'INI-009-L2', titre: 'b', statut: 'planifie' }, { id: 'INI-009-L3', titre: 'c', statut: 'en_cours' }, { id: 'INI-009-L4', titre: 'd', statut: 'planifie' }]
    expect(alertesRevues(initiativeRevues({ revues: [b], lots }))).toEqual([{ code: 'lot_hors_perimetre', revue: null, lot: 'INI-009-L3' }])
    expect(alertesRevues(initiativeRevues({ validation: 'avant_projet', revues: [], lots }))).toHaveLength(2)
  })
  it('RG-REV-27 : aucune alerte pour une porte B non passée ou une portée initiative', () => {
    const lots = [{ id: 'INI-009-L1', titre: 'a', statut: 'en_cours' }]
    expect(alertesRevues(initiativeRevues({ lots }))).toEqual([])
    expect(alertesRevues(initiativeRevues({ lots, revues: [revueTranchee({ id: 'INI-009-E1', type: 'b' })] }))).toEqual([])
  })
})

it('les identifiants d\'instance sont typés', () => {
  const s: InstanceId = 'INS-04' as InstanceId
  expect(revue({ seance: s }).seance).toBe('INS-04')
})
