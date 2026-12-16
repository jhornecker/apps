import { describe, expect, it } from 'vitest'
import {
  ajouterPortefeuilles, type ExerciceCalcul, annuler, modifierReglagesCampagne, buildPeriode, campagneDeRetenue, candidatesReprise, CampagneId, changementsSuivis, chevauchement, CLES_BUDGET_INITIATIVE, contexteMontants,
  controlerRetenue, estProjetee, estRetenueDans, estRetenueSurExercice, Exercice, idCampagne, Initiative, lireCampagneId, montantsInitiative, ouvrir, perimetreAnnuelle,
  perimetreCampagnePeriode, periodeDepuis, periodesAOuvrir, portefeuillesProposes, rangsPeriode, retenir, rouvrir, sansBudget, trimestresPeriode,
  type ExerciceId, type IniId, type LigneRetenue, type PeriodeCampagne,
} from '../src/index.ts'
import { EXERCICE, INITIATIVE } from './fixtures/exemples.ts'
import { calcul } from './fixtures/campagne-2027.ts'

// Campagnes de l'exercice (UX-E04-F11) et retenue par campagne (UX-E04-F12) : règles pures. Données fictives de la maquette figée :
// Digital et Data traités au trimestre, Finance au semestre (sans cadence depuis L9 : les portefeuilles se cochent à l'ouverture) ; exercice 2027, début en janvier.

const PTF = [
  { portefeuille: 'digital', enveloppe: 4_000_000 },
  { portefeuille: 'finance', enveloppe: 2_400_000 },
  { portefeuille: 'data', enveloppe: 2_400_000 },
  { portefeuille: 'socle', enveloppe: 1_000_000 },
]
const exe = (extra: Record<string, unknown> = {}): ExerciceCalcul => calcul(Exercice.parse({ ...EXERCICE, portefeuilles: PTF, ...extra }))
const EXE = 'EXE-2027' as ExerciceId
const T1_DIG_DATA = { periode: 't1', portefeuilles: ['digital', 'data'] }
const S1_FIN = { periode: 's1', portefeuilles: ['finance'] }
const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

describe('F11 : schéma de l\'exercice (campagnes)', () => {
  it('un exercice sans campagnes se lit (liste vide) ; la cadence (retirée en L9) n\'est plus une clé du schéma', () => {
    const e = exe()
    expect(e.campagnes).toEqual([])
    expect(Object.keys(e.portefeuilles[0] ?? {})).toEqual(['portefeuille', 'enveloppe', 'enveloppeLignes'])
    expect(Exercice.safeParse({ ...EXERCICE, portefeuilles: [{ portefeuille: 'data', cadence: 'trimestre' }] }).success).toBe(false)
  })
  it('refuse : période en double, annuelle avec portefeuilles, période sans portefeuille, code en double', () => {
    const issue = (campagnes: unknown[]) => Exercice.safeParse({ ...EXERCICE, campagnes }).error?.issues[0]?.message
    expect(issue([T1_DIG_DATA, T1_DIG_DATA])).toBe('campagne_en_double')
    expect(issue([{ periode: 'annuelle', portefeuilles: ['digital'] }])).toBe('portefeuilles_annuelle')
    expect(issue([{ periode: 't2', portefeuilles: [] }])).toBe('portefeuilles_requis')
    expect(issue([{ periode: 't2', portefeuilles: ['data', 'data'] }])).toBe('code_en_double')
    expect(Exercice.safeParse({ ...EXERCICE, campagnes: [{ periode: 't5', portefeuilles: ['data'] }] }).success).toBe(false)
    expect(exe({ campagnes: [{ periode: 'annuelle' }, T1_DIG_DATA] }).campagnes).toEqual([{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours', cloture: null }, { ...T1_DIG_DATA, etat: 'en_cours', cloture: null }])
  })
})

describe('F11 : périodes, ID', () => {
  it('RG-CPG-02 : nature, début et durée donnent la période ; semestre au 2e trimestre et durée 3 refusés', () => {
    expect(periodeDepuis('periode', 1, 1)).toBe('t1')
    expect(periodeDepuis('periode', 3, 2)).toBe('s2')
    expect(periodeDepuis('annuelle', 1, 4)).toBe('annuelle')
    expect(periodeDepuis('periode', 2, 2)).toBeNull()
    expect(periodeDepuis('periode', 1, 3)).toBeNull()
    expect(periodeDepuis('periode', 1, 4)).toBeNull()
    expect(rangsPeriode('s2')).toEqual([3, 4])
  })
  it('ID dérivé, aller-retour ; motif ancré', () => {
    for (const periode of ['annuelle', 't1', 't4', 's1', 's2'] as const) expect(lireCampagneId(idCampagne(EXE, periode))).toEqual({ exercice: EXE, periode })
    expect(idCampagne(EXE, 'annuelle')).toBe('EXE-2027-A')
    expect(idCampagne(EXE, 's2')).toBe('EXE-2027-S2')
    for (const faux of ['EXE-2027-T5', 'EXE-2027-S3', 'EXE-2027-a', 'EXE-2027/T1', 'EXE-2027-T1-']) expect(CampagneId.safeParse(faux).success).toBe(false)
  })
  it('debutMois 4 : T1 = avril à juin, S2 = octobre à mars', () => {
    expect(trimestresPeriode({ annee: 2027, debutMois: 4 }, 't1')).toEqual(['2027-T2'])
    expect(trimestresPeriode({ annee: 2027, debutMois: 4 }, 's2')).toEqual(['2027-T4', '2028-T1'])
    expect(trimestresPeriode({ annee: 2027, debutMois: 1 }, 'annuelle')).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4'])
  })
})

describe('F11 : ouvrir, ajouter, annuler, rouvrir', () => {
  it('à ouvrir (F16 Q1, sans cadence) : l\'annuelle seule tant qu\'aucune campagne de période n\'existe ; ensuite les périodes de même durée non ouvertes', () => {
    expect(periodesAOuvrir(exe())).toEqual([{ periode: 'annuelle', portefeuilles: [] }])
    const ouvert = exe({ campagnes: [{ periode: 'annuelle' }, T1_DIG_DATA, S1_FIN] })
    expect(periodesAOuvrir(ouvert)).toEqual([
      { periode: 't2', portefeuilles: ['digital', 'data'] },
      { periode: 't3', portefeuilles: ['digital', 'data'] },
      { periode: 's2', portefeuilles: ['finance'] },
      { periode: 't4', portefeuilles: ['digital', 'data'] },
    ])
    expect(portefeuillesProposes(ouvert, 'annuelle')).toEqual([])
  })
  it('pré-cochés (F16 Q1) : les portefeuilles de la dernière campagne de période de même durée, ouverte ou clôturée, sans ceux qui chevaucheraient', () => {
    const e = exe({ campagnes: [{ ...T1_DIG_DATA, etat: 'cloturee', cloture: null }, { periode: 't2', portefeuilles: ['digital'] }, S1_FIN] })
    expect(portefeuillesProposes(e, 't3')).toEqual(['digital'])
    expect(portefeuillesProposes(e, 's2')).toEqual(['finance'])
    expect(portefeuillesProposes(exe({ campagnes: [T1_DIG_DATA] }), 's2')).toEqual([])
    // S2 de Digital et Data chevaucherait T3 ouverte : Data seule reste proposée
    expect(portefeuillesProposes(exe({ campagnes: [{ periode: 's1', portefeuilles: ['digital', 'data'] }, { periode: 't3', portefeuilles: ['digital'] }] }), 's2')).toEqual(['data'])
  })
  it('ouvre l\'annuelle puis T1 ; campagnes rangées dans l\'ordre des périodes ; annuelle en double refusée', () => {
    const a = valeur(ouvrir(exe(), 't1', ['digital', 'data']))
    const b = valeur(ouvrir(a, 'annuelle', []))
    expect(b.campagnes.map((c) => c.periode)).toEqual(['annuelle', 't1'])
    expect(ouvrir(b, 'annuelle', [])).toEqual({ ok: false, erreur: { code: 'annuelle_existante', exercice: 'EXE-2027' } })
    expect(ouvrir(b, 'annuelle', ['data'])).toMatchObject({ ok: false, erreur: { code: 'annuelle_existante' } })
    expect(ouvrir(exe(), 'annuelle', ['data'])).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'portefeuilles', detail: 'portefeuilles_annuelle' } })
    expect(ouvrir(exe(), 't2', [])).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'portefeuilles', detail: 'portefeuilles_requis' } })
  })
  it('T1 en cours : rouvrir T1 avec Data → campagne_existante (une campagne par période)', () => {
    expect(ouvrir(exe({ campagnes: [T1_DIG_DATA] }), 't1', ['data'])).toEqual({ ok: false, erreur: { code: 'campagne_existante', campagne: 'EXE-2027-T1' } })
  })
  it('S1 (Finance) en cours : T2 avec Digital, Data et Finance → chevauchement nommant S1', () => {
    const e = exe({ campagnes: [T1_DIG_DATA, S1_FIN] })
    expect(ouvrir(e, 't2', ['digital', 'data', 'finance'])).toEqual({ ok: false, erreur: { code: 'chevauchement_campagne', campagne: 'EXE-2027-S1', portefeuille: 'finance' } })
    expect(chevauchement(e, 's1', ['data'])).toEqual({ campagne: 't1', portefeuille: 'data' })
    expect(chevauchement(e, 's2', ['finance'])).toBeNull()
    expect(chevauchement(e, 'annuelle', ['finance'])).toBeNull()
  })
  it('RG-CPG-07 : T2 s\'ouvre sans que T1 soit clôturée ; une clôturée occupe toujours ses trimestres', () => {
    expect(valeur(ouvrir(exe({ campagnes: [T1_DIG_DATA] }), 't2', ['digital', 'data'])).campagnes.map((c) => c.periode)).toEqual(['t1', 't2'])
    expect(ouvrir(exe({ campagnes: [{ ...T1_DIG_DATA, etat: 'cloturee', cloture: null }] }), 's1', ['data'])).toMatchObject({ ok: false, erreur: { code: 'chevauchement_campagne', campagne: 'EXE-2027-T1' } })
  })
  it('ajouter un portefeuille (Q4) : codes nouveaux seulement ; chevauchement ; annuelle refusée ; clôturée refusée', () => {
    const e = exe({ campagnes: [{ periode: 'annuelle' }, { periode: 't2', portefeuilles: ['digital'] }, S1_FIN] })
    expect(valeur(ajouterPortefeuilles(e, 't2', ['digital', 'data'])).campagnes.find((c) => c.periode === 't2')?.portefeuilles).toEqual(['digital', 'data'])
    expect(valeur(ajouterPortefeuilles(e, 't2', ['digital']))).toBe(e)
    expect(ajouterPortefeuilles(e, 't2', ['finance'])).toMatchObject({ ok: false, erreur: { code: 'chevauchement_campagne', campagne: 'EXE-2027-S1' } })
    expect(ajouterPortefeuilles(e, 'annuelle', ['data'])).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'campagne_annuelle' } })
    expect(ajouterPortefeuilles(e, 't3', ['data'])).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027-T3' } })
    expect(ajouterPortefeuilles(exe({ campagnes: [{ ...T1_DIG_DATA, etat: 'cloturee', cloture: null }] }), 't1', ['socle'])).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('modifierReglagesCampagne : période, portefeuilles, retenues, chevauchement, sans changement', () => {
    const e = exe({ campagnes: [T1_DIG_DATA, { periode: 't3', portefeuilles: ['finance'] }] })
    expect(valeur(modifierReglagesCampagne(e, 't1', 's1', ['digital'], {})).campagnes.map((c) => [c.periode, c.portefeuilles])).toEqual([['s1', ['digital']], ['t3', ['finance']]])
    expect(modifierReglagesCampagne(e, 't1', 's1', ['digital'], { digital: 1 })).toEqual({ ok: false, erreur: { code: 'campagne_non_vide', campagne: 'EXE-2027-T1', retenues: 1 } })
    expect(modifierReglagesCampagne(e, 't1', 't1', ['digital'], { data: 2 })).toEqual({ ok: false, erreur: { code: 'campagne_non_vide', campagne: 'EXE-2027-T1', retenues: 2 } })
    expect(valeur(modifierReglagesCampagne(e, 't1', 't1', ['data', 'digital', 'finance'], { data: 2 })).campagnes[0]?.portefeuilles).toEqual(['data', 'digital', 'finance'])
    expect(modifierReglagesCampagne(e, 't1', 's2', ['finance'], {})).toMatchObject({ ok: false, erreur: { code: 'chevauchement_campagne', campagne: 'EXE-2027-T3', portefeuille: 'finance' } })
    expect(modifierReglagesCampagne(e, 't1', 't3', ['digital'], {})).toMatchObject({ ok: false, erreur: { code: 'campagne_existante' } })
    expect(modifierReglagesCampagne(e, 't1', 't1', [], {})).toMatchObject({ ok: false, erreur: { detail: 'portefeuilles_requis' } })
    expect(modifierReglagesCampagne(e, 't1', 'annuelle', ['digital'], {})).toMatchObject({ ok: false, erreur: { detail: 'portefeuilles_annuelle' } })
    expect(modifierReglagesCampagne(e, 't1', 't1', ['data', 'digital'], {})).toEqual({ ok: true, valeur: e })
    expect(modifierReglagesCampagne(exe({ campagnes: [{ ...S1_FIN, etat: 'cloturee' }] }), 's1', 's2', ['finance'], {})).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('annuler (Q3) : en cours et vide seulement', () => {
    const e = exe({ campagnes: [T1_DIG_DATA, { ...S1_FIN, etat: 'cloturee', cloture: null }] })
    expect(valeur(annuler(e, 't1', 0)).campagnes.map((c) => c.periode)).toEqual(['s1'])
    expect(annuler(e, 't1', 2)).toEqual({ ok: false, erreur: { code: 'campagne_non_vide', campagne: 'EXE-2027-T1', retenues: 2 } })
    expect(annuler(e, 's1', 0)).toEqual({ ok: false, erreur: { code: 'etat_incompatible', id: 'EXE-2027-S1', statut: 'cloturee' } })
    expect(annuler(e, 't3', 0)).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('rouvrir (Q3) : clôturée → en cours ; en cours refusée', () => {
    const e = exe({ campagnes: [T1_DIG_DATA, { ...S1_FIN, etat: 'cloturee', cloture: null }] })
    expect(valeur(rouvrir(e, 's1')).campagnes.find((c) => c.periode === 's1')?.etat).toBe('en_cours')
    expect(rouvrir(e, 't1')).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'en_cours' } })
  })
  it('historique : campagne ouverte déplié par période', () => {
    const avant = exe()
    const apres = valeur(ouvrir(valeur(ouvrir(avant, 'annuelle', [])), 't1', ['digital', 'data']))
    expect(changementsSuivis('exercice', avant, apres)).toEqual([
      { champ: 'etat', cle: 'annuelle', avant: null, apres: 'en_cours' },
      { champ: 'etat', cle: 't1', avant: null, apres: 'en_cours' },
      { champ: 'portefeuilles', cle: 't1', avant: null, apres: 'data,digital' },
    ])
  })
})

// --- F12 ---

const sous = (montant: number) => [{ libelle: null, montant, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, extra: Record<string, unknown> = {}): Initiative =>
  Initiative.parse({ ...INITIATIVE, id, titre: id, statut: 'en_instruction', portefeuille: 'data', statutBudget: 'qualifiee', sousEnveloppes: sous(400_000), demarrage: '2027-T1', dureeTrimestres: 2, ...extra })
const ligne = (e: ExerciceCalcul, i: Initiative): LigneRetenue => ({
  initiative: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, campagneRetenue: i.campagneRetenue, montants: montantsInitiative(i, contexteMontants(e, i.portefeuille, i.equipe)),
})

describe('F12 : projetée, retenue', () => {
  it('RG-RET-01 : projetée = dans la campagne et pas non retenue', () => {
    expect(estProjetee({ dansLaCampagne: true, statutBudget: 'qualifiee' })).toBe(true)
    expect(estProjetee({ dansLaCampagne: true, statutBudget: 'non_retenue' })).toBe(false)
    expect(estProjetee({ dansLaCampagne: false, statutBudget: 'engagee' })).toBe(false)
  })
  it('campagneRetenue : clé budget (onze clés depuis UX-E36) ; retenue dans, retenue sur l\'exercice (un autre exercice ne compte pas)', () => {
    expect(CLES_BUDGET_INITIATIVE).toHaveLength(11)
    expect(CLES_BUDGET_INITIATIVE).toContain('campagneRetenue')
    const i = ini('INI-006', { campagneRetenue: 'EXE-2027-T1' })
    expect(estRetenueDans(i, 'EXE-2027-T1' as CampagneId)).toBe(true)
    expect(estRetenueSurExercice(i, EXE)).toBe(true)
    expect(estRetenueSurExercice(i, 'EXE-2028' as ExerciceId)).toBe(false)
    expect(estRetenueSurExercice(ini('INI-007'), EXE)).toBe(false)
    expect(Initiative.safeParse({ ...INITIATIVE, campagneRetenue: 'T1' }).success).toBe(false)
  })
  it('RG-RET-03 : retenir projette une non retenue, garde les autres statuts', () => {
    const t1 = 'EXE-2027-T1' as CampagneId
    expect(retenir(ini('INI-001', { statutBudget: 'non_retenue' }), t1)).toMatchObject({ campagneRetenue: t1, statutBudget: 'entrant_roadmap' })
    expect(retenir(ini('INI-001', { statutBudget: 'engagee' }), t1)).toMatchObject({ campagneRetenue: t1, statutBudget: 'engagee' })
  })
  it('RG-RET-05 : déjà retenue sur le même exercice, rendue telle quelle (même référence) ; une retenue d\'un exercice antérieur est remplacée', () => {
    const t1 = 'EXE-2027-T1' as CampagneId
    const deja = ini('INI-001', { campagneRetenue: 'EXE-2027-S1', statutBudget: 'non_retenue' })
    expect(retenir(deja, t1)).toBe(deja)
    expect(retenir(deja, 'EXE-2027-A' as CampagneId)).toBe(deja)
    const ancienne = ini('INI-001', { campagneRetenue: 'EXE-2026-T4' })
    expect(retenir(ancienne, t1)).toMatchObject({ campagneRetenue: t1 })
  })
  it('RG-RET-02, 07 : campagne en cours, portefeuille de la campagne, initiative dans la campagne et vivante', () => {
    const e = exe({ campagnes: [{ periode: 'annuelle' }, T1_DIG_DATA, S1_FIN, { periode: 't2', portefeuilles: ['digital'], etat: 'cloturee', cloture: null }] })
    const m = { dansLaCampagne: true }
    expect(controlerRetenue(e, 't1', ini('INI-006'), m)).toEqual({ ok: true, valeur: null })
    expect(controlerRetenue(e, 't1', ini('INI-009', { portefeuille: 'finance' }), m)).toEqual({ ok: false, erreur: { code: 'campagne_incompatible', campagne: 'EXE-2027-T1', initiative: 'INI-009' } })
    expect(controlerRetenue(e, 't1', ini('INI-010', { portefeuille: null }), m)).toMatchObject({ ok: false, erreur: { code: 'campagne_incompatible' } })
    expect(controlerRetenue(e, 'annuelle', ini('INI-010', { portefeuille: null }), m)).toEqual({ ok: true, valeur: null })
    expect(controlerRetenue(e, 't2', ini('INI-001', { portefeuille: 'digital' }), m)).toEqual({ ok: false, erreur: { code: 'etat_incompatible', id: 'EXE-2027-T2', statut: 'cloturee' } })
    expect(controlerRetenue(e, 't3', ini('INI-006'), m)).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027-T3' } })
    expect(controlerRetenue(e, 't1', ini('INI-006'), { dansLaCampagne: false })).toEqual({ ok: false, erreur: { code: 'etat_incompatible', id: 'INI-006', statut: 'hors_campagne' } })
    expect(controlerRetenue(e, 't1', ini('INI-006', { statut: 'abandonnee' }), m)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'abandonnee' } })
  })
  it('Q6 : depuis l\'annuelle, la campagne de période où tombe le build ; sinon celle en cours ; sinon l\'annuelle', () => {
    const e = exe({ campagnes: [{ periode: 'annuelle' }, T1_DIG_DATA, { periode: 't2', portefeuilles: ['data'] }, S1_FIN] })
    const m = (i: Initiative) => montantsInitiative(i, contexteMontants(e, i.portefeuille, i.equipe))
    const t2 = ini('INI-015', { demarrage: '2027-T2' })
    expect(buildPeriode(m(t2), 't1')).toBe(0)
    expect(buildPeriode(m(t2), 't2')).toBeCloseTo(200_000, 6)
    expect(campagneDeRetenue(e, 'data', m(t2), 'annuelle')).toBe('EXE-2027-T2')
    expect(campagneDeRetenue(e, 'data', m(ini('INI-020', { demarrage: '2027-T4' })), 'annuelle')).toBe('EXE-2027-T1')
    expect(campagneDeRetenue(e, 'socle', m(t2), 'annuelle')).toBe('EXE-2027-A')
    expect(campagneDeRetenue(e, null, m(t2), 'annuelle')).toBe('EXE-2027-A')
    expect(campagneDeRetenue(e, 'data', m(t2), 't1')).toBe('EXE-2027-T1')
    const fermees = exe({ campagnes: [{ periode: 'annuelle' }, { ...T1_DIG_DATA, etat: 'cloturee', cloture: null }] })
    expect(campagneDeRetenue(fermees, 'data', m(t2), 'annuelle')).toBe('EXE-2027-A')
  })
})

describe('F12 : périmètres, sans budget, reprise des engagées', () => {
  const e = exe({ campagnes: [{ periode: 'annuelle' }, T1_DIG_DATA, { periode: 't2', portefeuilles: ['digital', 'data'] }, S1_FIN] })
  const lignes = [
    ini('INI-006', { campagneRetenue: 'EXE-2027-T1' }),
    ini('INI-015', { campagneRetenue: 'EXE-2027-T1', demarrage: '2027-T2' }),
    ini('INI-020', { demarrage: null, dateSouhaitee: '2027-T2', dureeTrimestres: 3 }),
    ini('INI-024', { portefeuille: 'digital', demarrage: null, dateSouhaitee: '2027-T4' }),
    ini('INI-025', { statutBudget: 'non_retenue' }),
    ini('INI-009', { portefeuille: 'finance', campagneRetenue: 'EXE-2027-S1' }),
    ini('INI-031', { portefeuille: 'digital', sousEnveloppes: [], statutBudget: null }),
    ini('INI-033', { sousEnveloppes: [], statutBudget: 'qualifiee' }),
    ini('INI-034', { statutBudget: null }),
    ini('INI-035', { sousEnveloppes: [], statut: 'abandonnee' }),
  ].map((i) => ligne(e, i))
  const ids = (xs: readonly LigneRetenue[]): IniId[] => xs.map((l) => l.initiative)
  const tri = (p: PeriodeCampagne) => trimestresPeriode(e, p)

  it('RG-RET-08 : T2 — INI-006 (T1 et T2) et INI-015 (démarre T2), retenues en T1, engagées avant ; INI-020 souhait T2 à arbitrer d\'abord ; INI-024 souhait T4 et la non retenue dans les autres', () => {
    const p = perimetreCampagnePeriode(e, 't2', tri('t2'), lignes)
    expect(ids(p.engageesAvant)).toEqual(['INI-006', 'INI-015'])
    expect(ids(p.retenues)).toEqual([])
    expect(ids(p.aArbitrerDabord)).toEqual(['INI-020'])
    expect(ids(p.autres)).toEqual(['INI-024', 'INI-025', 'INI-034'])
  })
  it('RG-RET-08 : T1 — INI-006 et INI-015 retenues ici ; finance hors périmètre', () => {
    const p = perimetreCampagnePeriode(e, 't1', tri('t1'), lignes)
    expect(ids(p.retenues)).toEqual(['INI-006', 'INI-015'])
    expect(ids(p.engageesAvant)).toEqual([])
    expect([...ids(p.aArbitrerDabord), ...ids(p.autres)]).not.toContain('INI-009')
  })
  it('RG-RET-09 : annuelle — retenues (toute campagne de l\'exercice) ou projetées ; ni l\'un ni l\'autre', () => {
    const p = perimetreAnnuelle(e, lignes)
    expect(ids(p.retenuesOuProjetees)).toEqual(['INI-006', 'INI-015', 'INI-020', 'INI-024', 'INI-009'])
    expect(ids(p.autres)).toEqual(['INI-025', 'INI-034'])
  })
  it('Q4 : sans budget = vivante sans coût chiffré ; chiffrée sans statut budget comptée chiffrée ; par portefeuilles', () => {
    expect(sansBudget(lignes, null)).toEqual([{ id: 'INI-031', titre: 'INI-031' }, { id: 'INI-033', titre: 'INI-033' }])
    expect(sansBudget(lignes, ['digital', 'data'])).toHaveLength(2)
    expect(sansBudget(lignes, ['data'])).toEqual([{ id: 'INI-033', titre: 'INI-033' }])
    expect(sansBudget(lignes, ['finance'])).toEqual([])
  })
  it('Q2 : reprise proposée = engagées vivantes, du build sur l\'exercice, retenues nulle part dans l\'exercice', () => {
    const candidates = [
      ini('INI-040', { statutBudget: 'engagee' }),
      ini('INI-041', { statutBudget: 'engagee', campagneRetenue: 'EXE-2027-T1' }),
      ini('INI-042', { statutBudget: 'engagee', campagneRetenue: 'EXE-2026-T4' }),
      ini('INI-043', { statutBudget: 'engagee', demarrage: '2025-T1' }),
      ini('INI-044', { statutBudget: 'engagee', statut: 'cloturee' }),
      ini('INI-045', { statutBudget: 'qualifiee' }),
    ].map((i) => ligne(e, i))
    expect(ids(candidatesReprise(e, candidates))).toEqual(['INI-040', 'INI-042'])
  })
})
