import { describe, expect, it } from 'vitest'
import {
  Initiative, PortesInitiative, ResteAFaire, aRevoir, apercuResteAFaire, arreteDeCampagne, arreteParDefaut, campagneDArretValide, dureeRestanteParDefaut, etalementAEcrire,
  ajustementAEcrire, montantsInitiative, passeJusqua, revoirResteAFaire, trimestreAvantExercice, trimestresDeExercice, resumerValeur, CLES_BUDGET_INITIATIVE,
  type CampagneId, type ContexteMontants, type Exercice, type InitiativeMontants, type SousEnveloppe,
} from '../src/index.ts'

// UX-E04-F14 : reste à faire (RG-RAF-01 à 10, LLD V14-1 à V14-12). Montants fictifs.
const T = trimestresDeExercice(2027, 1)
const CTX: ContexteMontants = {
  exercice: 'EXE-2027' as ContexteMontants['exercice'], trimestres: [T[0], T[1], T[2], T[3]], accompagnementExternePct: 0, tj: 700, tjTransverse: 700, joursProductifsTrimestre: 50, transverses: [],
}
const se = (montant: number): SousEnveloppe => ({ libelle: null, montant, nature: 'capex', source: 'interne' })
const ini = (p: Partial<InitiativeMontants> = {}): InitiativeMontants => ({
  id: 'INI-009' as InitiativeMontants['id'], sousEnveloppes: [], coutTotalAlloue: null, run: null, demarrage: null, etalement: null, statutBudget: 'engagee',
  transversesPct: {}, dateSouhaitee: null, dureeTrimestres: null, validation: 'idee', portes: PortesInitiative.parse({}), resteAFaire: null, ...p,
})
/** INI-009 (Finance) : 1 600 K€, 4 T depuis 2027-T1, 400 par trimestre. */
const ini009 = (p: Partial<InitiativeMontants> = {}): InitiativeMontants => ini({ sousEnveloppes: [se(1_600_000)], demarrage: '2027-T1', dureeTrimestres: 4, ...p })
/** INI-001 (Digital) : coût 2 800 K€, 4 T depuis 2027-T1, étalée à 2 400 sur l'exercice (600 par trimestre, report 400). */
const ini001 = (): InitiativeMontants => {
  const base = ini({ id: 'INI-001' as InitiativeMontants['id'], sousEnveloppes: [se(2_800_000)], demarrage: '2027-T1', dureeTrimestres: 4 })
  return { ...base, etalement: etalementAEcrire(base, CTX, 2_400_000) }
}
const appliquer = (i: InitiativeMontants, arrete: string, resteAFaire: number, dureeRestante: number): InitiativeMontants => {
  const r = revoirResteAFaire(i, CTX, arrete, { resteAFaire, dureeRestante, featuresLivreesPct: null })
  if (!r.ok) throw new Error(r.erreur)
  return { ...i, ...r.valeur }
}
const builds = (i: InitiativeMontants): number[] => montantsInitiative(i, CTX).trimestresExercice.map((q) => Math.round(q.build))

describe('revue du reste à faire, INI-009 arrêtée à 2027-T2', () => {
  it('passé 800 (T1 et T2), durée par défaut 2', () => {
    const m = montantsInitiative(ini009(), CTX)
    expect(passeJusqua(m, '2027-T2')).toEqual([{ trimestre: '2027-T1', montant: 400_000 }, { trimestre: '2027-T2', montant: 400_000 }])
    expect(dureeRestanteParDefaut(m, '2027-T2')).toBe(2)
  })

  it('RAF 1 000 sur 2 T : 500 en T3 et T4, build 1 800, coût 1 800 (+200), durée 4', () => {
    const r = revoirResteAFaire(ini009(), CTX, '2027-T2', { resteAFaire: 1_000_000, dureeRestante: 2, featuresLivreesPct: 40 })
    expect(r).toEqual({ ok: true, valeur: {
      resteAFaire: { exercice: 'EXE-2027', arrete: '2027-T2', passe: [{ trimestre: '2027-T1', montant: 400_000 }, { trimestre: '2027-T2', montant: 400_000 }], featuresLivreesPct: 40 },
      coutTotalAlloue: 1_800_000, dureeTrimestres: 4, etalement: null,
    } })
    const i = appliquer(ini009(), '2027-T2', 1_000_000, 2)
    expect(builds(i)).toEqual([400_000, 400_000, 500_000, 500_000])
    const m = montantsInitiative(i, CTX)
    expect(m.buildExercice).toBeCloseTo(1_800_000, 6)
    expect(m.report).toBeCloseTo(0, 6)
    expect(m.coutTotalAlloue).toBe(1_800_000)
    expect(m.plafondBuildExercice).toBe(0)
  })

  it('RAF 1 000 sur 3 T : 333,33 par trimestre, build 1 466,67, report 333,33, fin 2028-T1', () => {
    const m = montantsInitiative(appliquer(ini009(), '2027-T2', 1_000_000, 3), CTX)
    expect(m.trimestresExercice[2]?.build).toBeCloseTo(333_333.33, 1)
    expect(m.buildExercice).toBeCloseTo(1_466_666.67, 1)
    expect(m.report).toBeCloseTo(333_333.33, 1)
    expect(m.finEffective).toBe('2028-T1')
  })

  it('RAF égal au reste au budget : coût inchangé, rien d’écrit sur coutTotalAlloue (baisse ou hausse seulement)', () => {
    const r = revoirResteAFaire(ini009(), CTX, '2027-T2', { resteAFaire: 800_000, dureeRestante: 2, featuresLivreesPct: null })
    expect(r.ok && r.valeur.coutTotalAlloue).toBeNull()
  })

  it('baisse : RAF 200 sur 1 T, coût 1 000 (−600)', () => {
    const i = appliquer(ini009(), '2027-T2', 200_000, 1)
    expect(builds(i)).toEqual([400_000, 400_000, 200_000, 0])
    expect(i.coutTotalAlloue).toBe(1_000_000)
  })

  it('RAF 0 : coût = passé, aucun reste', () => {
    const i = appliquer(ini009(), '2027-T2', 0, 1)
    expect(builds(i)).toEqual([400_000, 400_000, 0, 0])
    expect(i.coutTotalAlloue).toBe(800_000)
  })

  it('seconde revue : le passé de la première est repris, le nouveau reste se répartit (RG-RAF-08)', () => {
    const i = appliquer(appliquer(ini009(), '2027-T2', 1_000_000, 2), '2027-T3', 300_000, 2)
    expect(builds(i)).toEqual([400_000, 400_000, 500_000, 150_000])
    expect(i.coutTotalAlloue).toBe(1_600_000)
    expect(i.resteAFaire?.passe.map((l) => l.montant)).toEqual([400_000, 400_000, 500_000])
  })

  it('refus : montant négatif, durée hors bornes, initiative non chiffrée ou non datée', () => {
    const s = { featuresLivreesPct: null }
    expect(revoirResteAFaire(ini009(), CTX, '2027-T2', { ...s, resteAFaire: -1, dureeRestante: 2 })).toEqual({ ok: false, erreur: 'montant_invalide' })
    expect(revoirResteAFaire(ini009(), CTX, '2027-T2', { ...s, resteAFaire: 1, dureeRestante: 0 })).toEqual({ ok: false, erreur: 'duree_invalide' })
    expect(revoirResteAFaire(ini009(), CTX, '2027-T2', { ...s, resteAFaire: 1, dureeRestante: 9 })).toEqual({ ok: false, erreur: 'duree_invalide' })
    expect(revoirResteAFaire(ini({ demarrage: '2027-T1' }), CTX, '2027-T2', { ...s, resteAFaire: 1, dureeRestante: 2 })).toEqual({ ok: false, erreur: 'sans_trimestre' })
    expect(revoirResteAFaire(ini009({ demarrage: null }), CTX, '2027-T2', { ...s, resteAFaire: 1, dureeRestante: 2 })).toEqual({ ok: false, erreur: 'sans_trimestre' })
  })

  it('initiative pas encore démarrée : le reste commence à son début, passé vide', () => {
    const i = appliquer(ini009({ demarrage: '2027-T3', dureeTrimestres: 2 }), '2027-T1', 900_000, 3)
    expect(i.resteAFaire?.passe).toEqual([])
    expect(i.dureeTrimestres).toBe(3)
    expect(builds(i)).toEqual([0, 0, 300_000, 300_000])
  })
})

describe('INI-001 étalée, arrêtée à 2027-T1', () => {
  it('durée par défaut 4 (étalement compris) ; RAF 2 500 : 625 par trimestre, build 2 475, report 625, coût 3 100 (+300)', () => {
    const m0 = montantsInitiative(ini001(), CTX)
    expect(dureeRestanteParDefaut(m0, '2027-T1')).toBe(4)
    const i = appliquer(ini001(), '2027-T1', 2_500_000, 4)
    expect(i.etalement).toBeNull()
    const m = montantsInitiative(i, CTX)
    expect(m.buildExercice).toBeCloseTo(2_475_000, 6)
    expect(m.report).toBeCloseTo(625_000, 6)
    expect(m.coutTotalAlloue).toBe(3_100_000)
    expect(m.etalee).toBe(false)
  })
})

describe('part antérieure figée (Q2)', () => {
  it('une initiative démarrée en 2026 garde son passé antérieur dans le passé, « dont avant 2027 »', () => {
    const i = ini009({ demarrage: '2026-T3', dureeTrimestres: 4 })
    const a = apercuResteAFaire(i, CTX, '2027-T1')
    expect(a.passe).toBe(1_200_000)
    expect(a.dontAnterieur).toBe(800_000)
    expect(a.resteAuBudget).toBe(400_000)
    expect(a.dureeParDefaut).toBe(1)
    const apres = appliquer(i, '2027-T1', 600_000, 2)
    const m = montantsInitiative(apres, CTX)
    expect(m.partAnterieure).toBeCloseTo(800_000, 6)
    expect(m.buildExercice).toBeCloseTo(1_000_000, 6)
  })
})

describe('ajuster et étaler après une revue (V14-10, V14-11)', () => {
  it('ajuster écrit le seul coût : le passé reste figé, le reste se répartit', () => {
    const i = appliquer(ini009(), '2027-T2', 1_000_000, 2)
    const w = ajustementAEcrire(i, CTX, 2_000_000)
    expect(w).toEqual({ coutTotalAlloue: 2_000_000, etalement: null })
    expect(builds({ ...i, ...w })).toEqual([400_000, 400_000, 600_000, 600_000])
  })
})

describe('aperçu', () => {
  it('sans saisie : RAF = reste au budget, durée du plan ; avant et après identiques', () => {
    const a = apercuResteAFaire(ini009(), CTX, '2027-T2')
    expect(a).toMatchObject({ passe: 800_000, resteAuBudget: 800_000, resteAFaire: 800_000, dureeRestante: 2, dureeMax: 8, debutReste: '2027-T3', parTrimestre: 400_000, ecart: 0, refus: null, dejaRevue: false, inchange: true, hausse: false })
    expect(a.durees).toHaveLength(8)
    expect(a.durees.slice(0, 3)).toEqual([{ duree: 1, ecart: -1 }, { duree: 2, ecart: 0 }, { duree: 3, ecart: 1 }])
    expect(a.trimestres).toHaveLength(8)
    expect(a.apres.buildExercice).toBeCloseTo(a.avant.buildExercice, 6)
  })

  it('avec saisie : écart et trimestres avant / après', () => {
    const a = apercuResteAFaire(ini009(), CTX, '2027-T2', { resteAFaire: 1_000_000, dureeRestante: 3 })
    expect(a.ecart).toBe(200_000)
    expect([a.inchange, a.hausse]).toEqual([false, true])
    expect(a.coutTotalRevu).toBe(1_800_000)
    expect(a.trimestres[4]).toEqual({ trimestre: '2028-T1', avant: 0, apres: expect.closeTo(333_333.33, 1) })
    expect(a.apres.report).toBeCloseTo(333_333.33, 1)
  })

  it('refus : après = avant', () => {
    const a = apercuResteAFaire(ini009(), CTX, '2027-T2', { resteAFaire: 1_000_000, dureeRestante: 12 })
    expect(a.refus).toBe('duree_invalide')
    expect(a.apres).toEqual(a.avant)
  })

  it('revue courante de même arrêt : dejaRevue, % de features repris', () => {
    const r = revoirResteAFaire(ini009(), CTX, '2027-T2', { resteAFaire: 1_000_000, dureeRestante: 2, featuresLivreesPct: 55 })
    const i = { ...ini009(), ...(r.ok ? r.valeur : {}) }
    const a = apercuResteAFaire(i, CTX, '2027-T2')
    expect(a).toMatchObject({ dejaRevue: true, featuresLivreesPct: 55, resteAFaire: 1_000_000, dureeRestante: 2, ecart: 0 })
  })
})

describe('arrêt du passé (RG-RAF-02)', () => {
  const exercice = (campagnes: Exercice['campagnes']): Pick<Exercice, 'id' | 'annee' | 'debutMois' | 'campagnes'> => ({ id: 'EXE-2027' as Exercice['id'], annee: 2027, debutMois: 1, campagnes })
  it('sans campagne clôturée : le trimestre qui précède l’exercice', () => {
    expect(trimestreAvantExercice({ annee: 2027, debutMois: 1 })).toBe('2026-T4')
    expect(arreteParDefaut(exercice([{ periode: 't1', portefeuilles: ['finance'], etat: 'en_cours', cloture: null }]), 'finance')).toBe('2026-T4')
  })
  it('fin de la dernière campagne de période clôturée du portefeuille', () => {
    const e = exercice([
      { periode: 't1', portefeuilles: ['digital'], etat: 'cloturee', cloture: null },
      { periode: 't2', portefeuilles: ['digital'], etat: 'en_cours', cloture: null },
      { periode: 's1', portefeuilles: ['finance'], etat: 'cloturee', cloture: null },
    ])
    expect(arreteParDefaut(e, 'digital')).toBe('2027-T1')
    expect(arreteParDefaut(e, 'finance')).toBe('2027-T2')
    expect(arreteParDefaut(e, null)).toBe('2026-T4')
    expect(arreteDeCampagne(e, 's2')).toBe('2027-T4')
  })
  it('campagne d’arrêt désignée : de cet exercice, de période, portant le portefeuille', () => {
    const e = exercice([{ periode: 's1', portefeuilles: ['finance'], etat: 'en_cours', cloture: null }])
    expect(campagneDArretValide(e, 'EXE-2027-S1' as CampagneId, 'finance')).toBe('s1')
    expect(campagneDArretValide(e, 'EXE-2027-S1' as CampagneId, 'digital')).toBeNull()
    expect(campagneDArretValide(e, 'EXE-2027-A' as CampagneId, 'finance')).toBeNull()
    expect(campagneDArretValide(e, 'EXE-2028-S1' as CampagneId, 'finance')).toBeNull()
    expect(campagneDArretValide(e, 'EXE-2027-T1' as CampagneId, 'finance')).toBeNull()
  })
})

describe('initiatives à revoir (RG-RAF-09)', () => {
  const ligne = (campagneRetenue: string | null, demarrage: string | null, fin: string | null, resteAFaire: ResteAFaire | null = null) => ({
    initiative: 'INI-001' as InitiativeMontants['id'], campagneRetenue: campagneRetenue as CampagneId | null, demarrage, resteAFaire, montants: { finEffective: fin },
  })
  it('démarrées au plus tard à l’arrêt, finies après, ou déjà revues', () => {
    const revue = ResteAFaire.parse({ exercice: 'EXE-2027', arrete: '2027-T1', passe: [] })
    const lignes = [
      ligne('EXE-2027-T1', '2027-T1', '2027-T4'),
      ligne('EXE-2027-T1', '2027-T3', '2027-T4'),
      ligne('EXE-2027-T1', '2027-T1', '2027-T2'),
      ligne(null, '2027-T1', '2027-T4'),
      ligne('EXE-2026-A', '2026-T1', '2027-T4'),
      ligne('EXE-2027-A', '2027-T3', '2027-T4', revue),
      ligne('EXE-2027-A', null, null),
    ]
    expect(aRevoir(lignes, 'EXE-2027' as ContexteMontants['exercice'], '2027-T2').map((l) => lignes.indexOf(l))).toEqual([0, 5])
  })
})

describe('stockage et historique', () => {
  it('ResteAFaire : ordre des trimestres, passé jusqu’à l’arrêt', () => {
    expect(ResteAFaire.safeParse({ exercice: 'EXE-2027', arrete: '2027-T2', passe: [{ trimestre: '2027-T2', montant: 1 }, { trimestre: '2027-T1', montant: 1 }] }).success).toBe(false)
    expect(ResteAFaire.safeParse({ exercice: 'EXE-2027', arrete: '2027-T1', passe: [{ trimestre: '2027-T2', montant: 1 }] }).success).toBe(false)
    expect(ResteAFaire.parse({ exercice: 'EXE-2027', arrete: '2027-T1', passe: [] }).featuresLivreesPct).toBeNull()
  })
  it('clé masquée avec l’extension, résumée par son arrêt', () => {
    expect(CLES_BUDGET_INITIATIVE).toContain('resteAFaire')
    expect(CLES_BUDGET_INITIATIVE).toHaveLength(10)
    expect(resumerValeur('resteAFaire', { arrete: '2027-T2', passe: [] })).toBe('2027-T2')
    expect(resumerValeur('resteAFaire', null)).toBeNull()
  })
  it('une initiative sans revue garde resteAFaire nul', () => {
    expect(Initiative.shape.resteAFaire.parse(undefined)).toBeNull()
  })
})
