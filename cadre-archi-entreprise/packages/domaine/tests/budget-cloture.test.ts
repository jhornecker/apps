import { describe, expect, it } from 'vitest'
import {
  apercuOuverture, arbitrageBudgetaire, atterrissageExercice, bilanDeCampagne, bilansFiges, BudgetCliche, campagneSuivante, cloturer, controlerCloture, controlerClotureExercice,
  dernierTraite, etApres, Exercice, lecturePortefeuilles, NatureCliche, ordreCampagnes, periodesAOuvrirLues, rouvrir, syntheseDeCampagne,
  type CadrePeriode, type ClotureCampagne, type ExerciceId, type IniId, type LignePeriode, type PeriodeCampagne,
} from '../src/index.ts'
import { exercice2027, sansTjm } from './fixtures/campagne-2027.ts'

// UX-E04-F15 : clôture de campagne (RG-CLO-01 à 10, Q1 à Q7) et lectures de l'écran Exercice (F16). Exemple de la maquette, montants fictifs en K€ (× 1 000).
const K = 1_000
type Campagnes = CadrePeriode['exercice']['campagnes']
const ptf = (portefeuille: string, enveloppe: number | null) => ({ portefeuille, enveloppe: enveloppe === null ? null : enveloppe * K })
const cadre = (campagnes: Campagnes, p: Partial<CadrePeriode> = {}): CadrePeriode => ({
  exercice: { id: 'EXE-2027' as ExerciceId, annee: 2027, debutMois: 1, portefeuilles: [ptf('dig', 4000), ptf('fin', 2400), ptf('dat', 2400)] as CadrePeriode['exercice']['portefeuilles'], campagnes },
  disponible: 10_000 * K, reserve: 1_200 * K, runExistant: 7_500 * K, bilans: bilansFiges({ campagnes }), ...p,
})
const campagne = (periode: PeriodeCampagne, portefeuilles: string[], etat: 'en_cours' | 'cloturee' = 'en_cours', cloture: ClotureCampagne | null = null) => ({ periode, portefeuilles, etat, cloture })
const DEPART: Campagnes = [campagne('annuelle', []), campagne('t1', ['dig', 'dat']), campagne('s1', ['fin'])]
const ligne = (initiative: string, portefeuille: string | null, conso: number[], p: Partial<LignePeriode> = {}): LignePeriode => ({
  initiative: initiative as IniId, portefeuille, retenue: true, finale: false, nonRetenue: false, projetee: false, reliquat: false, consommation: conso.map((x) => x * K), reliquatTrimestre: [0, 0, 0, 0],
  runTrimestre: [0, 0, 0, 0], montantExercice: conso.reduce((a, b) => a + b, 0) * K, runExercice: 0, capexTrimestre: [0, 0, 0, 0], capexExercice: 0, ...p,
})
const LIGNES: LignePeriode[] = [
  ligne('INI-001', 'dig', [600, 600, 600, 600]),
  ligne('INI-012', 'dig', [450, 450, 0, 0]),
  ligne('INI-018', 'dig', [0, 0, 130, 130]),
  ligne('INI-006', 'dat', [700, 700, 0, 0]),
  ligne('INI-015', 'dat', [0, 200, 200, 0]),
  ligne('INI-009', 'fin', [400, 400, 400, 400]),
  ligne('INI-020', 'dat', [0, 150, 150, 150], { retenue: false, projetee: true }),
  ligne('INI-022', 'fin', [0, 0, 150, 150], { retenue: false, projetee: true }),
  ligne('INI-024', 'dig', [0, 0, 0, 210], { retenue: false, projetee: true }),
]
const kE = (v: number | null | undefined) => (v === null || v === undefined ? v : Math.round((v / K) * 100) / 100)

const bilanT1 = () => {
  const c = cadre(DEPART)
  const s = syntheseDeCampagne(c, LIGNES, 't1')
  if (s === undefined) throw new Error('T1 absente')
  return bilanDeCampagne(s, atterrissageExercice(c, LIGNES))
}
const clotureT1 = (): ClotureCampagne => ({
  le: '2027-03-28T16:00:00.000Z', par: 'a.martin', snapshot: 'CLI-2027-04' as never, projection: 'CLI-2027-05' as never, decision: 'DEC-031' as never, seance: null, bilan: bilanT1(),
})

describe('schémas (V15-1, V15-3 à V15-5)', () => {
  it('une campagne clôturée porte sa clôture ; une clôture sur une campagne en cours est refusée ; une campagne clôturée d’avant L9 reste lue', () => {
    const base = exercice2027()
    expect(Exercice.safeParse({ ...sansTjm(base), campagnes: [{ periode: 't1', portefeuilles: ['digital'], etat: 'cloturee', cloture: clotureT1() }] }).success).toBe(true)
    const refus = Exercice.safeParse({ ...sansTjm(base), campagnes: [{ periode: 't1', portefeuilles: ['digital'], etat: 'en_cours', cloture: clotureT1() }] })
    expect(refus.success).toBe(false)
    expect(refus.error?.issues[0]?.message).toBe('cloture_exige_cloturee')
    expect(Exercice.parse({ ...sansTjm(base), campagnes: [{ periode: 't1', portefeuilles: ['digital'], etat: 'cloturee' }] }).campagnes[0]?.cloture).toBeNull()
  })
  it('natures de clôture ; contenu budget et reste à faire nuls par défaut ; arbitrage sans campagne', () => {
    expect(NatureCliche.options).toEqual(expect.arrayContaining(['cloture_campagne', 'projection_periode']))
    const b = BudgetCliche.parse({ exercice: 'EXE-2027', enveloppe: null, fraisStructure: null, runExistant: null, portefeuilles: [], initiatives: [], buildExercice: 0 })
    expect(b.campagne).toBeNull()
    const cible = { id: 'CLI-2027-04' as never, date: '2027-03-28', horodatage: null, motif: 'm', nature: 'cloture_campagne' as const, officiel: false, budget: b }
    expect(arbitrageBudgetaire(cible, null)).toMatchObject({ campagne: null, ecartAtterrissage: null })
    expect(arbitrageBudgetaire(cible, null, { campagne: 'EXE-2027-T1' as never, ecartAtterrissage: 400 })).toMatchObject({ campagne: 'EXE-2027-T1', ecartAtterrissage: 400 })
  })
})

describe('bilan figé (RG-CLO-01, V15-1, V15-2)', () => {
  it('T1 : base 1 600, retenu 1 750, écart +150 ; Digital 1 050, Data 700 ; projection 7 920', () => {
    const b = bilanT1()
    expect([kE(b.base), kE(b.retenu), kE(b.ecart)]).toEqual([1600, 1750, 150])
    expect(b.portefeuilles.map((p) => [p.portefeuille, kE(p.base), kE(p.retenu)])).toEqual([['dig', 1000, 1050], ['dat', 600, 700]])
    expect(kE(b.projection)).toBe(7920)
    expect(b.disponible).toBe(10_000 * K)
    expect(Number.isInteger(b.retenu)).toBe(true)
  })
  it('après le retrait d’une retenue de T1 : T1 garde son bilan, la base de T2 suit le constaté (Q3)', () => {
    const campagnes = [campagne('annuelle', []), campagne('t1', ['dig', 'dat'], 'cloturee', clotureT1()), campagne('t2', ['dig', 'dat']), campagne('s1', ['fin'])]
    const c = cadre(campagnes)
    const sans012 = LIGNES.filter((l) => l.initiative !== 'INI-012')
    expect(kE(syntheseDeCampagne(c, sans012, 't1')?.retenu)).toBe(1750)
    expect(kE(syntheseDeCampagne(c, sans012, 't1')?.base)).toBe(1600)
    // passé = 600 + 700 = 1 300 ; base T2 = (6 400 − 1 300) ÷ 3 = 1 700
    expect(kE(syntheseDeCampagne(c, sans012, 't2')?.base)).toBe(1700)
    expect(kE(syntheseDeCampagne(c, LIGNES, 't2')?.base)).toBe(1550)
  })
  it('bilansFiges : seulement les campagnes clôturées qui portent une clôture', () => {
    const b = bilansFiges({ campagnes: [campagne('t1', ['dig', 'dat'], 'cloturee', clotureT1()), campagne('s1', ['fin'], 'cloturee')] })
    expect(Object.keys(b)).toEqual(['t1'])
    expect(b.t1?.parPortefeuille['dig']).toEqual({ base: 1_000 * K, retenu: 1_050 * K })
  })
})

describe('contrôles et effet (RG-CLO-01, 07, 09, 10, Q4, Q6, Q7)', () => {
  const ex = (campagnes: Campagnes, statut: 'ouvert' | 'clos' = 'ouvert') => ({ id: 'EXE-2027' as ExerciceId, statut, campagnes })
  it('campagne de période : à clôturer, déjà clôturée, annuelle refusée, absente, exercice clos', () => {
    expect(controlerCloture(ex(DEPART), 't1')).toEqual({ ok: true, valeur: 'a_cloturer' })
    expect(controlerCloture(ex([campagne('t1', ['dig'], 'cloturee')]), 't1')).toEqual({ ok: true, valeur: 'deja_cloturee' })
    expect(controlerCloture(ex(DEPART), 'annuelle')).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'campagne', detail: 'campagne_annuelle' } })
    expect(controlerCloture(ex(DEPART), 't2')).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027-T2' } })
    expect(controlerCloture(ex(DEPART, 'clos'), 't1')).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('annuelle : refusée tant qu’une campagne de période est en cours ; une période jamais ouverte ne bloque rien', () => {
    expect(controlerClotureExercice(ex(DEPART))).toEqual({ ok: false, erreur: { code: 'campagnes_de_periode_ouvertes', exercice: 'EXE-2027', campagnes: ['EXE-2027-T1', 'EXE-2027-S1'] } })
    expect(controlerClotureExercice(ex([campagne('annuelle', []), campagne('t1', ['dig'], 'cloturee')]))).toEqual({ ok: true, valeur: 'a_cloturer' })
    expect(controlerClotureExercice(ex([campagne('t1', ['dig'], 'cloturee')]))).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(controlerClotureExercice(ex([campagne('annuelle', [], 'cloturee')], 'clos'))).toEqual({ ok: true, valeur: 'deja_cloturee' })
  })
  it('cloturer : la campagne passe clôturée avec sa clôture ; l’annuelle clôt l’exercice ; rouvrir retire la clôture', () => {
    const t1 = cloturer(ex(DEPART), 't1', clotureT1())
    expect(t1.statut).toBe('ouvert')
    expect(t1.campagnes[1]).toMatchObject({ periode: 't1', etat: 'cloturee', cloture: { decision: 'DEC-031' } })
    expect(cloturer(ex(DEPART), 'annuelle', { ...clotureT1(), projection: null }).statut).toBe('clos')
    const rouverte = rouvrir({ ...t1, portefeuilles: [] }, 't1')
    expect(rouverte.ok && rouverte.valeur.campagnes[1]).toMatchObject({ etat: 'en_cours', cloture: null })
  })
})

describe('« Et après » (RG-CLO-06)', () => {
  it('T1 → T2 : enveloppes 6 400, passé 1 750, base 1 550, déjà pris 1 950, marge −400', () => {
    const a = etApres(cadre(DEPART), LIGNES, 't1', 10_400 * K)
    expect(a).toMatchObject({ campagne: 'EXE-2027-T2', periode: 't2', ouverte: false, portefeuilles: ['dig', 'dat'], depasse: true, atterrissage: 10_400 * K })
    expect([kE(a?.enveloppes), kE(a?.passe), kE(a?.base), kE(a?.dejaPris), kE(a?.marge)]).toEqual([6400, 1750, 1550, 1950, -400])
  })
  it('aucune suivante après T4 et S2 ; S1 → S2', () => {
    expect(campagneSuivante('t4')).toBeNull()
    expect(campagneSuivante('s2')).toBeNull()
    expect(campagneSuivante('annuelle')).toBeNull()
    expect(campagneSuivante('s1')).toBe('s2')
    expect(etApres(cadre([campagne('t4', ['dig'])]), LIGNES, 't4', null)).toBeNull()
  })
})

describe('lectures de l’écran Exercice (F16)', () => {
  it('par portefeuille : campagne en cours, base, consommé, projeté, atterrissage', () => {
    const l = lecturePortefeuilles(cadre(DEPART), LIGNES)
    expect(l.map((x) => x.campagne)).toEqual(['EXE-2027-T1', 'EXE-2027-S1', 'EXE-2027-T1'])
    expect(l.map((x) => x.periode)).toEqual(['t1', 's1', 't1'])
    const dig = l[0]
    expect([kE(dig?.base), kE(dig?.retenu), kE(dig?.ecart), kE(dig?.projete)]).toEqual([1000, 1050, 50, 210])
    const sans = lecturePortefeuilles(cadre([campagne('annuelle', [])]), LIGNES)[0]
    expect(sans).toMatchObject({ campagne: null, periode: null, base: null, ecart: null, retenu: 0 })
  })
  it('dernier trimestre traité', () => {
    expect(dernierTraite(cadre(DEPART))).toBe(2)
    expect(dernierTraite(cadre([campagne('annuelle', [])]))).toBe(0)
  })
  it('périodes à ouvrir et leur base', () => {
    const a = periodesAOuvrirLues(cadre(DEPART), LIGNES)
    expect(a.map((x) => x.periode)).toEqual(['t2', 't3', 's2', 't4'])
    expect(kE(a[0]?.base)).toBe(1550)
    expect(a[0]?.trimestres).toEqual(['2027-T2'])
    // La base de chaque portefeuille, et leur somme : la même que celle du dialogue d'ouverture.
    expect(a[0]?.portefeuilles.map((p) => p.portefeuille)).toEqual(['dig', 'dat'])
    expect(kE(a[0]?.portefeuilles.reduce((s, p) => s + (p.base ?? 0), 0))).toBe(1550)
    expect(a[0]?.base).toBe(apercuOuverture(cadre(DEPART), LIGNES, 't2').base)
  })
  it('ordre des lignes du tableau : annuelle, puis par début, la plus courte d’abord ; prévues comprises', () => {
    expect(ordreCampagnes(cadre(DEPART).exercice)).toEqual(['EXE-2027-A', 'EXE-2027-T1', 'EXE-2027-S1', 'EXE-2027-T2', 'EXE-2027-T3', 'EXE-2027-S2', 'EXE-2027-T4'])
  })
  it('atterrissage : écart rapporté au disponible', () => {
    const a = atterrissageExercice(cadre(DEPART), LIGNES)
    expect(a.ecartPart).toBeCloseTo((a.ecart ?? 0) / (a.disponible ?? 1), 10)
  })
  it('aperçu d’ouverture : proposés, calcul, conflits', () => {
    const t2 = apercuOuverture(cadre(DEPART), LIGNES, 't2')
    expect(t2).toMatchObject({ campagne: 'EXE-2027-T2', proposes: ['dig', 'dat'], portefeuilles: ['dig', 'dat'], mois: 3, moisRestants: 9, conflit: null })
    expect([kE(t2.enveloppes), kE(t2.passe), kE(t2.base)]).toEqual([6400, 1750, 1550])
    expect(apercuOuverture(cadre(DEPART), LIGNES, 't2', ['fin']).conflit).toEqual({ code: 'chevauchement_campagne', campagne: 'EXE-2027-S1', portefeuille: 'fin' })
    expect(apercuOuverture(cadre(DEPART), LIGNES, 't1').conflit?.code).toBe('campagne_existante')
    expect(apercuOuverture(cadre(DEPART), LIGNES, 't3', []).conflit?.code).toBe('portefeuilles_requis')
    expect(apercuOuverture(cadre([]), LIGNES, 'annuelle')).toMatchObject({ portefeuilles: [], base: 10_000 * K, conflit: null, mois: 12 })
  })
})
