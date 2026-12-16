import { describe, expect, it } from 'vitest'
import { attendusDeriveRevue, attenduDerive, attendusEvalues, forcageApplicable, forcerAttendu, refusDeclaration, scoreRevue, type ContexteAttendus, type DateIso } from '../src/index.ts'
import { initiativeRevues, revue, revueTranchee } from './fixtures/revues.ts'

const CTX: ContexteAttendus = { aujourdhui: '2027-05-10' as DateIso, budgetActif: true }
const LIEN = { url: 'https://documents.exemple.fr/hld.pdf', libelle: 'HLD', par: 'a.durand', le: '2027-01-10' }

describe('attendus dérivés d\'une porte A', () => {
  it('macro_chiffrage suit le coût saisi ; archi_simple suit l\'avis de la Design Authority', () => {
    const i = initiativeRevues()
    expect(attendusDeriveRevue(i, revue({ type: 'a' }), CTX)).toMatchObject({ macro_chiffrage: 'fourni', archi_simple: 'non_demarre' })
    expect(attendusDeriveRevue(initiativeRevues({ sousEnveloppes: [] }), revue({ type: 'a' }), CTX).macro_chiffrage).toBe('non_demarre')
    expect(attendusDeriveRevue(i, revue({ type: 'a', avisArchi: 'DEC-040', avis: 'favorable' }), CTX).archi_simple).toBe('fourni')
    expect(attendusDeriveRevue(i, revue({ type: 'a', avisArchi: 'DEC-040', avis: 'avec_reserves' }), CTX).archi_simple).toBe('partiel')
    expect(attendusDeriveRevue(i, revue({ type: 'a', avisArchi: 'DEC-040', avis: 'defavorable' }), CTX).archi_simple).toBe('non_demarre')
  })
  it('valeur, valeur déclarée, complexité, portefeuille et lots restent calculés comme avant', () => {
    const d = attendusDeriveRevue(initiativeRevues({ wsjf: null, lots: [] }), revue({ type: 'a' }), CTX)
    expect(d).toMatchObject({ valeur_declaree: 'non_demarre', lots: 'non_demarre' })
    expect(attendusDeriveRevue(initiativeRevues(), revue({ type: 'a' }), CTX)).toMatchObject({ valeur_declaree: 'fourni', lots: 'fourni' })
  })
})

describe('attendus dérivés d\'une porte B', () => {
  it('macro_chiffrage : coût et durée saisis dans Planning et budget ; partiel si un seul', () => {
    const i = initiativeRevues({ dureeTrimestres: 4 })
    expect(attendusDeriveRevue(i, revue({ type: 'b' }), CTX).macro_chiffrage).toBe('fourni')
    expect(attendusDeriveRevue(initiativeRevues({ dureeTrimestres: null }), revue({ type: 'b' }), CTX).macro_chiffrage).toBe('partiel')
    expect(attendusDeriveRevue(initiativeRevues({ dureeTrimestres: 4, sousEnveloppes: [] }), revue({ type: 'b' }), CTX).macro_chiffrage).toBe('partiel')
    expect(attendusDeriveRevue(initiativeRevues({ dureeTrimestres: null, sousEnveloppes: [] }), revue({ type: 'b' }), CTX).macro_chiffrage).toBe('non_demarre')
  })
  it('charge_transverse suit le coût saisi', () => {
    expect(attendusDeriveRevue(initiativeRevues(), revue({ type: 'b' }), CTX).charge_transverse).toBe('fourni')
    expect(attendusDeriveRevue(initiativeRevues({ sousEnveloppes: [] }), revue({ type: 'b' }), CTX).charge_transverse).toBe('non_demarre')
  })
  it('conformite (porte B, UX-E36) : coché dès que le lien du formulaire existe, dérivé donc non déclarable', () => {
    expect(attendusDeriveRevue(initiativeRevues({ documentsGouvernance: { conformite: LIEN } }), revue({ type: 'b' }), CTX)).toMatchObject({ conformite: 'fourni' })
    expect(attendusDeriveRevue(initiativeRevues(), revue({ type: 'b' }), CTX)).toMatchObject({ conformite: 'non_demarre' })
    expect(attendusDeriveRevue(initiativeRevues({ documentsGouvernance: { conformite: LIEN } }), revue({ type: 'a' }), CTX)).not.toHaveProperty('conformite')
    expect(attenduDerive('b', 'conformite')).toBe(true)
  })
  it('hld, analyse_secu et cadrage : cochés dès que le lien existe, sans attendre l\'avis', () => {
    const doc = { hld: LIEN, securite: LIEN, cadrage: LIEN }
    expect(attendusDeriveRevue(initiativeRevues({ documentsGouvernance: doc }), revue({ type: 'b' }), CTX)).toMatchObject({ hld: 'fourni', analyse_secu: 'fourni', cadrage: 'fourni' })
    expect(attendusDeriveRevue(initiativeRevues({ documentsGouvernance: { hld: LIEN } }), revue({ type: 'b' }), CTX)).toMatchObject({ hld: 'fourni', analyse_secu: 'non_demarre', cadrage: 'non_demarre' })
    expect(attendusDeriveRevue(initiativeRevues(), revue({ type: 'b' }), CTX)).toMatchObject({ hld: 'non_demarre', analyse_secu: 'non_demarre', cadrage: 'non_demarre' })
  })
  it('avis_da : sa propre ligne, cochée seulement quand l\'avis est rendu (une demande ne coche pas)', () => {
    expect(attendusDeriveRevue(initiativeRevues(), revue({ type: 'b' }), CTX).avis_da).toBe('non_demarre')
    expect(attendusDeriveRevue(initiativeRevues(), revue({ type: 'b', avisArchi: 'DEC-040', avis: 'favorable' }), CTX).avis_da).toBe('fourni')
    expect(attendusDeriveRevue(initiativeRevues(), revue({ type: 'b', avisArchi: 'DEC-040', avis: 'avec_reserves' }), CTX).avis_da).toBe('fourni')
  })
})

describe('attendus dérivés d\'une revue intermédiaire', () => {
  const inter = (extra: object = {}) => revue({ type: 'intermediaire', motif: 'budget', ...extra })
  it('budget_propose : écart renseigné, ou motif arbitrage sans argent (fourni d\'office, T9)', () => {
    const i = initiativeRevues()
    expect(attendusDeriveRevue(i, inter({ budgetPropose: { ecart: { montant: 40000 } } }), CTX).budget_propose).toBe('fourni')
    expect(attendusDeriveRevue(i, inter({ motif: 'arbitrage' }), CTX).budget_propose).toBe('fourni')
    expect(attendusDeriveRevue(i, inter({ budgetPropose: { ecart: { dureeTrimestres: 1 } } }), CTX).budget_propose).toBe('partiel')
    expect(attendusDeriveRevue(i, inter(), CTX).budget_propose).toBe('non_demarre')
  })
  it('avancement_lots : aucun lot planifié dont le début est passé', () => {
    const lots = [{ id: 'INI-009-L1', titre: 'a', statut: 'planifie' }, { id: 'INI-009-L2', titre: 'b', statut: 'abandonne' }]
    const i = initiativeRevues({ lots })
    expect(attendusDeriveRevue(i, inter(), { ...CTX, debutsLots: { 'INI-009-L1': '2027-T1' } }).avancement_lots).toBe('partiel')
    expect(attendusDeriveRevue(i, inter(), { ...CTX, debutsLots: { 'INI-009-L1': '2027-T3' } }).avancement_lots).toBe('fourni')
    expect(attendusDeriveRevue(i, inter(), CTX).avancement_lots).toBe('fourni')
    expect(attendusDeriveRevue(initiativeRevues({ lots: [{ id: 'INI-009-L1', titre: 'a', statut: 'en_cours' }] }), inter(), { ...CTX, debutsLots: { 'INI-009-L1': '2027-T1' } }).avancement_lots).toBe('fourni')
  })
  it('raf_reestime : reste à faire revu, sur l\'exercice demandé', () => {
    const raf = { exercice: 'EXE-2027', arrete: '2027-T1', passe: [{ trimestre: '2027-T1', montant: 50000 }] }
    expect(attendusDeriveRevue(initiativeRevues({ resteAFaire: raf }), inter(), CTX).raf_reestime).toBe('fourni')
    expect(attendusDeriveRevue(initiativeRevues({ resteAFaire: raf }), inter(), { ...CTX, exercice: 'EXE-2028' }).raf_reestime).toBe('non_demarre')
    expect(attendusDeriveRevue(initiativeRevues(), inter(), CTX).raf_reestime).toBe('non_demarre')
  })
})

describe('un attendu dérivé n\'est plus déclarable', () => {
  it('refus attendu_derive sur un code calculé', () => {
    expect(refusDeclaration(revue({ type: 'b' }), 'hld')).toMatchObject({ code: 'revue_refusee', raison: 'attendu_derive' })
    expect(refusDeclaration(revue({ type: 'b' }), 'cadrage')).toMatchObject({ code: 'revue_refusee', raison: 'attendu_derive' })
    expect(refusDeclaration(revue({ type: 'a' }), 'archi_simple')).not.toBeNull()
    expect(refusDeclaration(revue({ type: 'intermediaire', motif: 'budget' }), 'raf_reestime')).not.toBeNull()
    expect(refusDeclaration(revue({ type: 'a' }), 'chiffrage_ferme')).toBeNull()
  })
})

describe('forçage d\'un attendu d\'architecture (RG-REV-23)', () => {
  const i = initiativeRevues()
  const reserves = (extra: object = {}) => revue({ type: 'a', avisArchi: 'DEC-040', avis: 'avec_reserves', ...extra })
  it('nominal : un partiel dû aux réserves passe à fourni, forcé, avec motif, auteur et date', () => {
    const r = forcerAttendu(i, reserves(), 'archi_simple', ' réserves levées en séance ', 'a.durand', '2027-01-20', CTX)
    expect(r.ok && r.valeur.attendus).toEqual([{ code: 'archi_simple', statut: 'fourni', note: null, force: true, motif: 'réserves levées en séance', par: 'a.durand', le: '2027-01-20' }])
    const forcee = r.ok ? r.valeur : reserves()
    const ev = attendusEvalues(i, forcee, ['archi_simple', 'cadrage'], CTX)
    expect(ev[0]).toMatchObject({ code: 'archi_simple', statut: 'fourni', auto: true, force: true })
    expect(ev[1]).toMatchObject({ code: 'cadrage', statut: 'non_demarre', auto: false })
  })
  it('forcer deux fois remplace le forçage', () => {
    const un = forcerAttendu(i, reserves(), 'archi_simple', 'premier', 'a.durand', '2027-01-20', CTX)
    const deux = un.ok ? forcerAttendu(i, un.valeur, 'archi_simple', 'second', 'a.durand', '2027-01-21', CTX) : un
    expect(deux.ok && deux.valeur.attendus).toHaveLength(1)
    expect(deux.ok && deux.valeur.attendus[0]?.motif).toBe('second')
  })
  it('refus : autre code, motif vide, revue tranchée', () => {
    expect(forcerAttendu(i, reserves(), 'macro_chiffrage', 'x', 'a', '2027-01-20', CTX)).toMatchObject({ ok: false, erreur: { raison: 'forcage_interdit' } })
    expect(forcerAttendu(i, reserves(), 'hld', 'x', 'a', '2027-01-20', CTX)).toMatchObject({ ok: false, erreur: { raison: 'forcage_interdit' } })
    expect(forcerAttendu(i, reserves(), 'archi_simple', '   ', 'a', '2027-01-20', CTX)).toMatchObject({ ok: false, erreur: { raison: 'forcage_sans_motif' } })
    expect(forcerAttendu(i, { ...reserves(), ...revueTranchee({ type: 'a', avisArchi: 'DEC-040', avis: 'avec_reserves' }) }, 'archi_simple', 'x', 'a', '2027-01-20', CTX)).toMatchObject({ ok: false, erreur: { raison: 'revue_tranchee' } })
  })
  it('refus : sans avis avec réserves, ou sur une porte B', () => {
    expect(forcerAttendu(i, revue({ type: 'a', avisArchi: 'DEC-040', avis: 'favorable' }), 'archi_simple', 'x', 'a', '2027-01-20', CTX)).toMatchObject({ ok: false, erreur: { raison: 'forcage_sans_cause' } })
    expect(forcageApplicable(i, revue({ type: 'b', avisArchi: 'DEC-040', avis: 'avec_reserves' }), 'archi_simple')).toBe(false)
  })
  it('le forçage tombe de lui-même si un avis défavorable est rendu ensuite', () => {
    const un = forcerAttendu(i, reserves(), 'archi_simple', 'levées', 'a.durand', '2027-01-20', CTX)
    const defavorable = un.ok ? { ...un.valeur, avis: 'defavorable' as const } : reserves()
    expect(attendusEvalues(i, defavorable, ['archi_simple'], CTX)[0]).toMatchObject({ statut: 'non_demarre', force: false })
    const favorable = un.ok ? { ...un.valeur, avis: 'favorable' as const } : reserves()
    expect(attendusEvalues(i, favorable, ['archi_simple'], CTX)[0]).toMatchObject({ statut: 'fourni', force: false })
  })
})

describe('score d\'une revue', () => {
  it('fournis sur attendus du paramétrage, et celui d\'une revue tranchée se lit dans l\'instantané', () => {
    const i = initiativeRevues()
    expect(scoreRevue(i, revue({ type: 'a' }), ['valeur', 'macro_chiffrage', 'archi_simple', 'cadrage'], CTX)).toEqual({ fournis: 2, total: 4, pourcent: 50 })
    expect(scoreRevue(i, revue({ type: 'a' }), [], CTX)).toEqual({ fournis: 0, total: 0, pourcent: 100 })
    const figee = revueTranchee({ type: 'a', instantane: { figeLe: '2027-02-02', attendus: [{ code: 'valeur', statut: 'fourni', auto: true, force: false }, { code: 'macro_chiffrage', statut: 'fourni', auto: true, force: false }], volet: null, perimetre: { portee: 'initiative' }, maturite: 'macro', avis: null, decision: 'DEC-031', decideur: null, optionRetenue: null, nature: 'initiale' } })
    expect(scoreRevue(i, figee, ['valeur', 'macro_chiffrage', 'archi_simple'], CTX)).toEqual({ fournis: 2, total: 3, pourcent: 67 })
  })
})
