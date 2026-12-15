import { describe, expect, it } from 'vitest'
import {
  appliquerOption, automatiquesDe, categoriePoint, definirOptions, dossierDecision, dossierDePorte, effetsOptions, lireAction, raisonEffetIgnore, trimestresDeLEffet,
  type CalculsBudget, type DateIso, type DecisionId, type EffetOption, type InitiativeDuGeste, type IniId, type OptionDecision, type OptionId, type Trimestre,
} from '../src/index.ts'

const A = 'INI-001' as IniId
const B = 'INI-002' as IniId
const ini = (id: IniId, extra: Partial<InitiativeDuGeste> = {}): InitiativeDuGeste => ({ id, titre: id, statut: 'en_realisation', portefeuille: 'digital', debut: '2027-T3' as Trimestre, duree: 5, lots: [], ...extra })
const initiatives = new Map<IniId, InitiativeDuGeste>([[A, ini(A)], [B, ini(B, { debut: '2027-T1' as Trimestre, duree: 2 })]])
const effet = (e: Partial<EffetOption> & Pick<EffetOption, 'code'>): EffetOption => ({ initiative: null, jours: null, trimestres: null, ...e })
const option = (id: string, e: EffetOption | null, extra: Partial<OptionDecision> = {}): OptionDecision =>
  ({ id: id as OptionId, titre: id, resume: '', recommandee: false, demande: null, effet: e, accepte: '', origine: 'personne', ...extra })
const liens = [{ type: 'decide_pour', cible: A, bloquant: false, requisAvant: null }, { type: 'decide_pour', cible: B, bloquant: false, requisAvant: null }] as never
const budget: CalculsBudget = {
  anneeDe: (_i, v) => (v.abandon ? 0 : v.decalage > 0 ? 530_000 : 795_000),
  reste: (_p, _i, v) => (v.decalage < 0 ? -41_000 : 224_000),
}

describe('trimestres d’un effet', () => {
  it('arrondit l’écart au trimestre supérieur, au moins 1', () => {
    expect(trimestresDeLEffet({ jours: 92, trimestres: null })).toBe(2)
    expect(trimestresDeLEffet({ jours: null, trimestres: null })).toBe(1)
    expect(trimestresDeLEffet({ jours: 400, trimestres: 3 })).toBe(3)
  })
})

describe('effets calculés', () => {
  const decision = {
    arbitrage: { nature: 'dependance_non_tenue' as const, ecartJours: 80, options: [] }, liens,
    options: [option('O1', effet({ code: 'decaler', initiative: A, jours: 80 }), { accepte: 'Un trimestre plus tard' }), option('O2', effet({ code: 'avancer', initiative: B, jours: 200 })), option('O3', effet({ code: 'assumer' })), option('O4', effet({ code: 'abandonner', initiative: A }))],
  }
  const r = effetsOptions(decision, { initiatives, budget, charge: (_p, i, v) => (v.decalage < 0 ? { trimestre: '2026-T4' as Trimestre, etp: 0.8 } : null) })
  it('décaler : calendrier, budget qui glisse, dépendance tenue', () => {
    const o = r.options[0]
    expect(o?.lignes.calendrier_a).toMatchObject({ code: 'decale', valeurs: { avant: '2027-T3', apres: '2027-T4', trimestres: 1 } })
    expect(o?.lignes.budget).toMatchObject({ code: 'montant', precision: { code: 'glisse', valeurs: { montant: 265_000 } } })
    expect(o?.lignes.dependance?.code).toBe('tenue')
    expect(o?.lignes.accepte?.valeurs['texte']).toBe('Un trimestre plus tard')
    expect(o?.automatiques).toEqual(['deplace_demarrage', 'reporte_budget', 'dependance_tenue'])
  })
  it('avancer : dépassement du portefeuille et de l’équipe en rouge', () => {
    const o = r.options[1]
    expect(o?.lignes.portefeuille).toMatchObject({ code: 'depassement', ton: 'mal', valeurs: { montant: 41_000 } })
    expect(o?.lignes.equipe).toMatchObject({ code: 'depassee', ton: 'mal' })
  })
  it('assumer : écart gardé ; abandonner : budget libéré', () => {
    expect(r.options[2]?.lignes.dependance).toMatchObject({ code: 'assumee', valeurs: { jours: 80 } })
    expect(r.options[3]?.lignes.calendrier_a?.code).toBe('abandonnee')
    expect(r.options[3]?.lignes.budget?.precision?.code).toBe('libere')
  })
  it('sans extension Budget, aucune ligne de montant', () => {
    const s = effetsOptions(decision, { initiatives, budget: null, charge: null })
    expect(s.options[0]?.lignes.budget).toBeUndefined()
    expect(s.options[0]?.automatiques).toEqual(['deplace_demarrage', 'dependance_tenue'])
  })
  it('un effet sur une initiative non liée est ignoré, l’option reste en texte', () => {
    const d = { ...decision, options: [option('O1', effet({ code: 'decaler', initiative: 'INI-009' as IniId }))] }
    const s = effetsOptions(d, { initiatives, budget, charge: null })
    expect(s.options[0]?.ignore).toBe('initiative_non_liee')
    expect(s.options[0]?.automatiques).toEqual([])
  })
  it('raisons d’effet ignoré', () => {
    const liees = new Set([A])
    expect(raisonEffetIgnore(effet({ code: 'decouper', initiative: A }), initiatives, liees)).toBe('un_seul_lot')
    expect(raisonEffetIgnore(effet({ code: 'decaler', initiative: A }), new Map([[A, ini(A, { statut: 'cloturee' })]]), liees)).toBe('initiative_terminee')
    expect(raisonEffetIgnore(effet({ code: 'decaler', initiative: A }), new Map([[A, ini(A, { debut: null })]]), liees)).toBe('initiative_non_datee')
  })
})

describe('appliquer une option', () => {
  const d = 'DEC-001' as DecisionId
  it('décaler écrit le nouveau démarrage et la trace', () => {
    const e = effet({ code: 'decaler', initiative: A, trimestres: 2 })
    const r = appliquerOption({ effet: e }, initiatives, automatiquesDe(e, { budget: true, dependanceTenue: true }), new Set(), d)
    expect(r.ecritures).toEqual([{ initiative: A, demarrage: '2028-T1' }])
    expect(r.lignes[0]).toMatchObject({ cle: 'deplace_demarrage', avant: '2027-T3', apres: '2028-T1' })
  })
  it('une ligne décochée devient une tâche et n’est pas écrite', () => {
    const e = effet({ code: 'decaler', initiative: A })
    const r = appliquerOption({ effet: e }, initiatives, ['deplace_demarrage', 'reporte_budget'], new Set(['deplace_demarrage']), d)
    expect(r.ecritures).toEqual([])
    expect(r.taches.map((t) => t.cle)).toEqual(['deplace_demarrage'])
  })
  it('un lot commencé est signalé', () => {
    const m = new Map([[A, ini(A, { lots: [{ id: 'INI-001-L1', statut: 'en_cours' }] })]])
    const e = effet({ code: 'decaler', initiative: A })
    expect(appliquerOption({ effet: e }, m, ['deplace_demarrage'], new Set(), d).signaux).toEqual(['lot_non_decale'])
  })
  it('abandonner et assumer', () => {
    expect(appliquerOption({ effet: effet({ code: 'abandonner', initiative: A }) }, initiatives, ['abandonne_initiative'], new Set(), d).ecritures).toEqual([{ initiative: A, abandon: true }])
    expect(appliquerOption({ effet: effet({ code: 'assumer' }) }, initiatives, ['dependance_assumee'], new Set(), d).ecritures).toHaveLength(2)
  })
})

describe('dossier et lecture d’action', () => {
  it('dossier d’arbitrage : 4 vérifications, jamais de document', () => {
    const vide = dossierDecision({ decideur: null, options: [] }, { sansEffetCalculable: new Set() })
    expect(vide).toMatchObject({ complet: false, attendus: 4, manquants: ['decideur', 'deux_options', 'option_recommandee'] })
    const opts = [option('O1', null, { recommandee: true }), option('O2', null)]
    expect(dossierDecision({ decideur: 'x', options: opts }, { sansEffetCalculable: new Set() }).complet).toBe(true)
    expect(dossierDecision({ decideur: 'x', options: [option('O1', effet({ code: 'decaler', initiative: A }), { recommandee: true }), option('O2', null)] }, { sansEffetCalculable: new Set(['O1' as OptionId]) }).manquants).toEqual(['effets_calculables'])
  })
  it('lit « avant le 15/01 », « sous 2 semaines » et un nom', () => {
    const p = [{ id: 'k.leroy', nom: 'Karine Leroy' }]
    expect(lireAction('Prévenir Leroy avant le 15/01', '2027-01-10' as DateIso, p)).toEqual({ libelle: 'Prévenir Leroy avant le 15/01', responsable: 'k.leroy', echeance: '2027-01-15' })
    expect(lireAction('Revoir sous 2 semaines', '2027-01-10' as DateIso, p).echeance).toBe('2027-01-24')
    expect(lireAction('Revoir avant le 05/01', '2027-01-10' as DateIso, p).echeance).toBe('2028-01-05')
    expect(lireAction('Rien', '2027-01-10' as DateIso, p)).toMatchObject({ responsable: null, echeance: null })
  })
  it('definirOptions garde l’effet d’une option existante et refuse un effet incohérent', () => {
    const dec = { id: 'DEC-001' as DecisionId, statut: 'brouillon' as const, options: [] as OptionDecision[], compteurOptions: 0 }
    const a = definirOptions(dec, [{ titre: 'Décaler', effet: effet({ code: 'decaler', initiative: A }) }])
    expect(a.ok).toBe(true)
    if (!a.ok) return
    const b = definirOptions({ ...dec, options: [...a.valeur.options], compteurOptions: a.valeur.compteurOptions }, [{ id: 'O1' as OptionId, titre: 'Décaler plus' }])
    expect(b.ok && b.valeur.options[0]?.effet?.code).toBe('decaler')
    expect(definirOptions(dec, [{ titre: 'x', effet: effet({ code: 'decaler' }) }]).ok).toBe(false)
  })
})

describe('catégorie d’un point de séance (UX-E35 § 2.1)', () => {
  it('lit le type de la décision et le type de sa revue, jamais le titre', () => {
    expect(categoriePoint({ typeDecision: 'avis_architecture' })).toBe('design_authority')
    expect(categoriePoint({ typeDecision: 'adr' })).toBe('design_authority')
    expect(categoriePoint({ typeDecision: 'porte' }, { type: 'a' })).toBe('porte_a')
    expect(categoriePoint({ typeDecision: 'porte' }, { type: 'b' })).toBe('porte_b')
    expect(categoriePoint({ typeDecision: 'porte' }, { type: 'intermediaire' })).toBe('autres')
    expect(categoriePoint({ typeDecision: 'porte' })).toBe('autres')
    expect(categoriePoint({ typeDecision: 'arbitrage' }, { type: 'b' })).toBe('autres')
    expect(categoriePoint({ typeDecision: 'arbitrage_budgetaire' })).toBe('autres')
  })
})

describe('dossier d’une porte (UX-E35 § 2.2, règle tranchée)', () => {
  const B_RECUEIL = ['cadrage', 'chiffrage_ferme', 'valeur_declaree', 'hld', 'analyse_secu', 'lots', 'charge_transverse']
  const tout = (extra: Partial<Parameters<typeof dossierDePorte>[0]> = {}): Parameters<typeof dossierDePorte>[0] => ({
    type: 'b', recueil: B_RECUEIL, fournis: new Set(B_RECUEIL), seancePlanifiee: true, scenarios: 1, designAuthorityExigee: true, designAuthorityPassee: true, ...extra,
  })
  it('porte B : 100 % quand pièces, séance, scénario, architecture, sécurité et Design Authority sont là ; complet par dossierDecision', () => {
    const r = dossierDePorte(tout())
    expect(r).toEqual({ presents: 10, attendus: 10, manquants: [] })
    expect(dossierDecision({ decideur: null, options: [] }, { attendusPorte: r, sansEffetCalculable: new Set() })).toMatchObject({ complet: true, presents: 10, attendus: 10 })
  })
  it('chaque critère manquant est nommé ; le décideur et le dossier présenté ne comptent pas', () => {
    const r = dossierDePorte(tout({ fournis: new Set(['cadrage', 'lots']), seancePlanifiee: false, scenarios: 0, designAuthorityPassee: false }))
    expect(r.manquants).toEqual(['chiffrage_ferme', 'valeur_declaree', 'hld', 'analyse_secu', 'charge_transverse', 'seance', 'scenario', 'design_authority'])
    expect(r).toMatchObject({ presents: 2, attendus: 10 })
  })
  it('porte B : l’architecture et la sécurité comptent même si le recueil paramétré ne les liste plus', () => {
    const r = dossierDePorte(tout({ recueil: ['cadrage'], fournis: new Set(['cadrage']) }))
    expect(r.manquants).toEqual(['hld', 'analyse_secu'])
    expect(r.attendus).toBe(6)
  })
  it('porte A : l’architecture et la sécurité et la Design Authority ne comptent que si son paramétrage les exige', () => {
    const A = ['valeur', 'macro_chiffrage', 'complexite', 'archi_simple', 'portefeuille_origine']
    const base = { type: 'a' as const, recueil: A, fournis: new Set(A), designAuthorityExigee: false, designAuthorityPassee: false }
    expect(dossierDePorte(tout(base))).toEqual({ presents: 7, attendus: 7, manquants: [] })
    expect(dossierDePorte(tout({ ...base, designAuthorityExigee: true }))).toMatchObject({ attendus: 8, manquants: ['design_authority'] })
    expect(dossierDePorte(tout({ ...base, recueil: [...A, 'hld'], fournis: new Set(A) })).manquants).toEqual(['hld'])
  })
})
