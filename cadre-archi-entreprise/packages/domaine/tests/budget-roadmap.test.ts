import { describe, expect, it } from 'vitest'
import {
  bandesRoadmap, blocRoadmap, budgetParTrimestre, contexteMontants, engagesSurSuivant, Exercice, indicateursBudget, lignesEnveloppes, montantsInitiative, poolsTransverses, repereBudget,
  runBasculant, sansCompensation, seriesCharge, statsCharge, tableauBudget, trimestresDeLHorizon, trimestresHorizon, variations,
} from '../src/index.ts'
import { exercice2027, initiatives2027, lignesCampagne, lignesHorizon, syntheseDe } from './fixtures/campagne-2027.ts'

// RG-ROA-01 à 15 (UX-E04-F09) sur la fixture de la démonstration ; montants du LLD § 4 en K€, ETP à deux décimales.
const ke = (n: number): number => Math.round(n / 10) / 100
const e = exercice2027()
const horizon = trimestresDeLHorizon('2027-T1')
const lignes = lignesHorizon()
const codes = ['digital', 'finance', 'data', 'socle']
const extras = () => ({ empreinte: 'e', annotation: null, deplacable: true, dependancesNonTenues: [] })
const synthese = syntheseDe(e, lignesCampagne())

describe('RG-ROA-01 : huit trimestres', () => {
  it('les quatre premiers sont ceux de montantsInitiative', () => {
    for (const i of initiatives2027()) {
      const ctx = contexteMontants(e, i.portefeuille)
      const m = montantsInitiative(i, ctx)
      const h = trimestresHorizon(i, m, ctx)
      expect(h).toHaveLength(8)
      expect(h.slice(0, 4).map((q) => { const { dansExercice: _d, ...reste } = q; void _d; return reste })).toEqual(m.trimestresExercice)
      expect(h.map((q) => q.dansExercice)).toEqual([true, true, true, true, false, false, false, false])
    }
  })
  it('la somme du build sur l’horizon vaut le coût alloué quand l’initiative tient dedans', () => {
    for (const l of lignes.filter((x) => x.montants.finEffective !== null && x.montants.finEffective <= '2028-T4' && x.montants.debutEffectif !== null && x.montants.debutEffectif >= '2027-T1')) {
      expect(l.horizon.reduce((a, q) => a + q.build, 0)).toBeCloseTo(l.montants.coutTotalAlloue, 4)
    }
  })
})

describe('RG-ROA-02 et 03 : frise', () => {
  const bandes = bandesRoadmap(lignes, codes, horizon, extras)
  it('INI-009 : colonne 0, étendue 4 ; étalée à 584 : étendue 5', () => {
    const bloc = bandes.find((b) => b.portefeuille === 'data')?.blocs.find((b) => b.initiative === 'INI-009')
    expect(bloc).toMatchObject({ colonne: 0, etendue: 4, etalee: false, datee: true })
    const etalee = initiatives2027().map((i) => (i.id === 'INI-009' ? { ...i, etalement: { exercice: 'EXE-2027' as never, build: 584_000 } } : i))
    const l = lignesHorizon(e, etalee).find((x) => x.initiative === 'INI-009')
    expect(l && blocRoadmap(l, horizon, extras())).toMatchObject({ etendue: 5, etalee: true, colonne: 0 })
  })
  it('INI-101 (reliquat commencé en 2026) : coupé avant', () => {
    expect(bandes.find((b) => b.portefeuille === 'digital')?.blocs.find((b) => b.initiative === 'INI-101')).toMatchObject({ coupeAvant: true, reliquat: true, colonne: 0, etendue: 2 })
  })
  it('bande digital : à placer = INI-002, 004, 005, 018 ; INI-018 (souhaité 2028-T1) a un fantôme', () => {
    const d = bandes.find((b) => b.portefeuille === 'digital')
    expect(d?.aPlacer).toBe(4)
    expect(d?.sansDate).toBe(0)
    expect(d?.blocs.find((b) => b.initiative === 'INI-018')).toMatchObject({ datee: false, colonne: 4 })
  })
  it('un bloc tout entier hors horizon n’est pas rendu ; une bande par portefeuille et l’ordre est (début, ID)', () => {
    expect(bandes.map((b) => b.portefeuille)).toEqual(codes)
    const ordre = bandes[0]?.blocs.map((b) => b.initiative) ?? []
    expect(ordre.slice(0, 2)).toEqual(['INI-101', 'INI-001'])
    const hors = lignes.find((l) => l.initiative === 'INI-001')
    expect(hors && blocRoadmap(hors, trimestresDeLHorizon('2029-T1'), extras())).toBeNull()
  })
  it('le filtre de portefeuille ne garde qu’une bande', () => {
    expect(bandesRoadmap(lignes, codes, horizon, extras, 'finance')).toHaveLength(1)
  })
})

describe('RG-ROA-05 à 09 : budget', () => {
  const serie = budgetParTrimestre(lignes, codes, horizon)
  it('total et run induit par trimestre (K€)', () => {
    expect(serie.map((t) => ke(t.total))).toEqual([1132.58, 2168.5, 1638.5, 1031.67, 586.83, 515.58, 293.33, 157.5])
    expect(serie.map((t) => ke(t.runInduit))).toEqual([36.25, 51.25, 83.75, 120, 125, 128.75, 147.5, 157.5])
  })
  it('chaque total est la somme de ses parties', () => {
    for (const t of serie) expect(Math.abs(t.total - (t.runInduit + t.segments.filter((x) => x.genre !== 'run').reduce((a, x) => a + x.valeur, 0)))).toBeLessThanOrEqual(1000)
  })
  it('indicateurs : budget projets 3 100, projeté 5 971,25, écart −2 871,25, run induit 291,25, engagé 2028 1 553,25, repère 775', () => {
    const i = indicateursBudget(serie, { disponible: synthese.detail.disponible, reliquats: synthese.detail.reliquatsEngages })
    expect([i.budgetProjets, i.projete, i.ecart, i.runInduit, i.engageSuivant].map((n) => ke(n ?? 0))).toEqual([3100, 5971.25, -2871.25, 291.25, 1553.25].map((n) => n))
    expect(ke(repereBudget(i.budgetProjets) ?? 0)).toBe(775)
  })
  it('sans enveloppe globale : budget projets, écart et repère sont nuls', () => {
    const sans = Exercice.parse({ ...e, enveloppe: null })
    const s = syntheseDe(sans, lignesCampagne(sans))
    const i = indicateursBudget(serie, { disponible: s.detail.disponible, reliquats: s.detail.reliquatsEngages })
    expect([i.budgetProjets, i.ecart, repereBudget(i.budgetProjets)]).toEqual([null, null, null])
  })
  it('tableau par portefeuille : DIG 2 134,25 pour 900 (écart −1 234,25) ; SOC sur réserve, écart nul ; Σ nouvelles = avec à placer', () => {
    const t = tableauBudget(lignes, lignesEnveloppes(lignesCampagne(), synthese))
    const dig = t.find((x) => x.portefeuille === 'digital' && x.nature === 'nouvelles')
    expect(dig && [ke(dig.total), ke(dig.enveloppe ?? 0), ke(dig.ecart ?? 0)]).toEqual([2134.25, 900, -1234.25])
    expect(dig?.parTrimestre.map(ke)).toEqual([200, 862.75, 670.25, 401.25])
    const soc = t.find((x) => x.portefeuille === 'socle' && x.nature === 'nouvelles')
    expect(soc && [ke(soc.total), soc.enveloppe, soc.ecart]).toEqual([843.75, null, null])
    const somme = t.filter((x) => x.nature === 'nouvelles').reduce((a, x) => a + x.total, 0)
    expect(Math.abs(somme - 5_076_250)).toBeLessThanOrEqual(4)
    expect(t.find((x) => x.nature === 'reliquats')?.total).toBe(895_000)
  })
  it('engagés sur 2028 : report des retenues datées et reliquats ; run basculant : INI-001 (30) et INI-009 (120)', () => {
    expect(engagesSurSuivant(lignes)).toEqual([])
    const etalee = initiatives2027().map((i) => (i.id === 'INI-009' ? { ...i, statutBudget: 'engagee' as const, etalement: { exercice: 'EXE-2027' as never, build: 584_000 } } : i))
    expect(engagesSurSuivant(lignesHorizon(e, etalee))).toEqual([{ initiative: 'INI-009', titre: 'Plateforme data (lakehouse)', nature: 'engage_reconduit', montant: 146_000 }])
    const rb = runBasculant(lignes)
    expect(rb.find((x) => x.initiative === 'INI-001')?.montantAnnuel).toBe(30_000)
    expect(rb.find((x) => x.initiative === 'INI-009')?.montantAnnuel).toBe(120_000)
    expect(rb.find((x) => x.initiative === 'INI-002')).toBeUndefined()
  })
})

describe('RG-ROA-11 à 15 : capacitaire', () => {
  const { series, total } = seriesCharge(lignes, e, codes, horizon)
  const de = (c: string) => series.find((s) => s.portefeuille === c)
  const besoin = (s: typeof total | undefined) => s?.trimestres.map((q) => q.besoin)
  it('besoin en ETP par portefeuille (T1 à T4)', () => {
    expect(besoin(de('digital'))?.slice(0, 4)).toEqual([10.21, 11.61, 1.4, 0])
    expect(besoin(de('finance'))?.slice(0, 4)).toEqual([5.33, 5.33, 2.05, 0])
    expect(besoin(de('data'))?.slice(0, 4)).toEqual([3.31, 3.31, 3.31, 3.31])
    expect(besoin(de('socle'))?.slice(0, 4)).toEqual([4.75, 2.18, 2.18, 0])
    expect(besoin(total)?.slice(0, 4)).toEqual([23.61, 22.44, 8.94, 3.31])
    expect(total.capaciteEtp).toBe(26)
  })
  it('FIN : moyenne 4,24, pic 5,33, ratio 1,26, 2 trimestres au-dessus, 1,33 ETP, coût 18 667, pente −1,64, décroissance, renfort temporaire', () => {
    expect(de('finance')?.stats).toMatchObject({ moyenne: 4.24, pic: 5.33, ratioPicMoyenne: 1.26, trimestresAuDessus: 2, etpTemporaires: 1.33, coutDuPic: 18_667, pente: -1.64, tendance: 'decroissance', conseil: 'renfort_temporaire' })
    expect(de('finance')?.trimestres[0]?.depasse).toBe(true)
  })
  it('total : moyenne 14,58, pic 23,61, aucun dépassement, plus forte descente −13,5', () => {
    expect(total.stats).toMatchObject({ moyenne: 14.58, pic: 23.61, ratioPicMoyenne: 1.62, trimestresAuDessus: 0, plusForteDescente: -13.5 })
  })
  it('DIG : plus forte montée 1,4 ; variation nulle en T2, descente en T3', () => {
    expect(de('digital')?.stats.plusForteMontee).toBe(1.4)
    expect(de('digital')?.trimestres.map((q) => q.variation).slice(0, 3)).toEqual([null, null, 'descente'])
  })
  it('sans compensation : T1 et T2, FIN en surcharge, DAT sous 70 %', () => {
    const s = sansCompensation(series)
    expect(s.map((x) => x.trimestre)).toEqual(['2027-T1', '2027-T2'])
    expect(s[0]).toMatchObject({ surcharges: ['finance'], sousCharges: ['data'] })
  })
  it('pools transverses (accompagnement compris) : architecture 1,57 / 1,59 / 0,7 / 0,26, sécurité 0,94', () => {
    const p = poolsTransverses(lignes, e)
    expect(p.find((x) => x.code === 'architecture')?.charge.slice(0, 4)).toEqual([1.57, 1.59, 0.7, 0.26])
    expect(p.find((x) => x.code === 'securite')?.charge.slice(0, 2)).toEqual([0.94, 0.96])
  })
  it('variations : un besoin précédent nul ne signale rien ; le plafond est strict', () => {
    expect(variations([0, 5, 6, 3], 20)).toEqual([null, null, null, 'descente'])
    expect(variations([10, 12, 15], 20)).toEqual([null, null, 'montee'])
  })
  it('stats sans capacité : aucun dépassement, aucun ETP temporaire ; moins de deux trimestres : pente nulle', () => {
    expect(statsCharge([3, 0, 0, 0, 0, 0, 0, 0], null, 20, 700)).toMatchObject({ trimestresAuDessus: 0, etpTemporaires: 0, coutDuPic: 0, pente: 0, tendance: 'stable', conseil: 'absorbable' })
  })
})
