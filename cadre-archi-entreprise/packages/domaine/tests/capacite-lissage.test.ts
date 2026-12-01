import { describe, expect, it } from 'vitest'
import { cleClassement, dimensionnementStable, lisser, PARAMETRES_CAF_PAR_DEFAUT, type EntreeLissage, type LotLissable, type Trimestre } from '../src/index.ts'

const JH_DEV = 44
const lot = (cle: string, devParTrimestre: number, extra: Partial<LotLissable> = {}): LotLissable => ({
  cle, initiative: cle.replace(/-L\d+$/, ''), classement: cleClassement('p2', null), souhaite: null, statut: 'a_planifier', chargeJh: devParTrimestre * JH_DEV * 2, placement: { debut: '2027-T1', duree: 2 }, predecesseurs: [], ...extra,
})
const entree = (lots: LotLissable[], squads: number, extra: Partial<EntreeLissage> = {}): EntreeLissage => ({
  lots, debut: '2027-T1', squads, effectifNominal: 5, effectifEtendu: 7, parametres: { ...PARAMETRES_CAF_PAR_DEFAUT, toleranceRetardTrimestres: 1 }, ...extra,
})
// les lots durent 2 trimestres : la durée du placement du scénario source est conservée

describe('lisser : ordonnancement de liste sous contraintes (RG-CAP-07)', () => {
  const lots = ['INI-001', 'INI-002', 'INI-003', 'INI-004'].map((c) => lot(c, 6))
  it('place les lots dans l’ordre de classement sous la capacité étendue', () => {
    const r = lisser(entree(lots, 1))
    const debuts = Object.fromEntries(r.lots.map((l) => [l.cle, l.debut]))
    // une squad : étendue de 7, un lot de 6 dev à la fois
    expect(debuts).toEqual({ 'INI-001': '2027-T1', 'INI-002': '2027-T3', 'INI-003': '2028-T1', 'INI-004': '2028-T3' })
    expect(r.lots.find((l) => l.cle === 'INI-004')).toMatchObject({ retard: 6, horsTolerance: true })
    expect(r.stats.horsTolerance).toBe(3)
  })
  it('une capacité plus grande réduit les retards', () => {
    const r = lisser(entree(lots, 4))
    expect(r.lots.every((l) => l.debut === '2027-T1' && l.retard === 0)).toBe(true)
    expect(r.stats).toMatchObject({ squadsAuPic: 5, retardMax: 0, horsTolerance: 0 })
  })
  it('le tri : rang P1, priorité, date souhaitée, ID', () => {
    const l = [
      lot('INI-001', 6, { classement: cleClassement('p3', null) }), lot('INI-002', 6, { classement: cleClassement('p1', 1) }), lot('INI-003', 6, { classement: cleClassement('p2', null), souhaite: '2027-T2' }),
      lot('INI-004', 6, { classement: cleClassement('p2', null) }),
    ]
    const r = lisser(entree(l, 1))
    const ordre = [...r.lots].sort((a, b) => a.debut.localeCompare(b.debut)).map((x) => x.cle)
    expect(ordre).toEqual(['INI-002', 'INI-003', 'INI-004', 'INI-001'])
  })
  it('jamais avant la date souhaitée', () => {
    const r = lisser(entree([lot('INI-001', 2, { souhaite: '2027-T3' })], 1))
    expect(r.lots[0]).toMatchObject({ debut: '2027-T3', debutIdeal: '2027-T3', retard: 0 })
  })
  it('respecte les dépendances : fin-début après le prédécesseur, début-début avec lui', () => {
    const l = [lot('INI-001', 2), lot('INI-002', 2, { predecesseurs: [{ cle: 'INI-001', nature: 'fin_debut' }] }), lot('INI-003', 2, { predecesseurs: [{ cle: 'INI-001', nature: 'debut_debut' }] })]
    const r = lisser(entree(l, 3))
    expect(Object.fromEntries(r.lots.map((x) => [x.cle, x.debut]))).toEqual({ 'INI-001': '2027-T1', 'INI-002': '2027-T3', 'INI-003': '2027-T1' })
    expect(r.lots.every((x) => x.retard === 0)).toBe(true)
  })
  it('place un prédécesseur moins prioritaire avant son successeur, et une dépendance externe borne le début', () => {
    const l = [lot('INI-001', 2, { classement: 0, predecesseurs: [{ cle: 'INI-009', nature: 'fin_debut' }] }), lot('INI-002', 2, { classement: 99 })]
    const r = lisser(entree(l, 3, { externes: { 'INI-009': { debut: '2027-T2', duree: 2 } } }))
    expect(r.lots.find((x) => x.cle === 'INI-001')?.debut).toBe('2027-T4')
    const l2 = [lot('INI-001', 2, { classement: 0, predecesseurs: [{ cle: 'INI-002', nature: 'fin_debut' }] }), lot('INI-002', 2, { classement: 99 })]
    const r2 = lisser(entree(l2, 3))
    expect(Object.fromEntries(r2.lots.map((x) => [x.cle, x.debut]))).toEqual({ 'INI-001': '2027-T3', 'INI-002': '2027-T1' })
  })
  it('ne déplace jamais un lot en cours ou livré, qui occupe sa capacité', () => {
    const l = [lot('INI-001', 6, { statut: 'en_cours', placement: { debut: '2027-T1', duree: 2 } }), lot('INI-002', 6), lot('INI-003', 6, { statut: 'livre', placement: { debut: '2026-T4', duree: 1 } })]
    const r = lisser(entree(l, 1))
    expect(r.lots.find((x) => x.cle === 'INI-001')).toMatchObject({ debut: '2027-T1', fixe: true, retard: 0 })
    expect(r.lots.find((x) => x.cle === 'INI-003')).toMatchObject({ debut: '2026-T4', fixe: true })
    expect(r.lots.find((x) => x.cle === 'INI-002')?.debut).toBe('2027-T3')
  })
  it('signale hors tolérance et place quand même ; un lot non chiffré ne consomme rien', () => {
    const l = [lot('INI-001', 7), lot('INI-002', 7), lot('INI-003', 0, { chargeJh: null })]
    const r = lisser(entree(l, 1, { parametres: { ...PARAMETRES_CAF_PAR_DEFAUT, toleranceRetardTrimestres: 0 } }))
    expect(r.lots.find((x) => x.cle === 'INI-002')).toMatchObject({ debut: '2027-T3', horsTolerance: true })
    expect(r.lots.find((x) => x.cle === 'INI-003')).toMatchObject({ nonChiffre: true, debut: '2027-T1', retard: 0 })
    expect(r.stats.nonChiffres).toBe(1)
  })
  it('un lot plus gros que toute la capacité est placé au plus tôt et signalé', () => {
    const r = lisser(entree([lot('INI-001', 30)], 1, { horizon: 4 }))
    expect(r.lots[0]).toMatchObject({ debut: '2027-T1', depasseCapacite: true })
  })
  it('déterminisme : même sortie quel que soit l’ordre d’entrée', () => {
    const a = lisser(entree(lots, 2))
    const b = lisser(entree([...lots].reverse(), 2))
    expect(JSON.stringify(b)).toBe(JSON.stringify(a))
  })
  it('indique le pic si tout démarrait à son début idéal et l’occupation', () => {
    const r = lisser(entree(lots, 2))
    expect(r.stats.besoinPicSimultane).toBeCloseTo(24)
    expect(r.stats.squadsAuPicSimultane).toBe(5)
    expect(r.stats.besoinPic).toBeLessThanOrEqual(14 + 1e-9)
    expect(r.stats.occupationMoyenne).toBeGreaterThan(0)
    expect(r.stats.occupationMinimale).toBeLessThanOrEqual(r.stats.occupationMoyenne)
  })
})

describe('dimensionnement stable', () => {
  const lots = ['INI-001', 'INI-002', 'INI-003', 'INI-004', 'INI-005', 'INI-006'].map((c) => lot(c, 6))
  const sansSquads = Object.fromEntries(Object.entries(entree(lots, 0)).filter(([k]) => k !== 'squads')) as Omit<EntreeLissage, 'squads'>
  it('trouve le plus petit nombre de squads fixes dans la tolérance', () => {
    const d = dimensionnementStable(sansSquads)
    expect(d.squads).not.toBeNull()
    expect(d.squads).toBeLessThan(d.squadsAuPicSimultane)
    expect(d.resultat?.stats.horsTolerance).toBe(0)
    // minimalité : une squad de moins ne tient pas
    const essai = d.essais.find((e) => e.squads === (d.squads ?? 0) - 1)
    if (essai !== undefined) expect(essai.horsTolerance).toBeGreaterThan(0)
  })
  it('une tolérance plus large ne demande jamais plus de squads', () => {
    const serre = dimensionnementStable({ ...sansSquads, parametres: { ...sansSquads.parametres, toleranceRetardTrimestres: 0 } })
    const large = dimensionnementStable({ ...sansSquads, parametres: { ...sansSquads.parametres, toleranceRetardTrimestres: 3 } })
    expect((large.squads ?? 99)).toBeLessThanOrEqual(serre.squads ?? 99)
  })
  it('rend null quand aucune squad ne tient dans la borne', () => {
    expect(dimensionnementStable(sansSquads, 1).squads).toBeNull()
  })
  it('propriété : pour des portefeuilles tirés au hasard, le résultat est déterministe et respecte les contraintes', () => {
    const graine = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    for (let s = 1; s <= 40; s++) {
      const r = graine(s)
      const n = 2 + Math.floor(r() * 7)
      const l = Array.from({ length: n }, (_, i): LotLissable => lot(`INI-${String(i + 1).padStart(3, '0')}`, 1 + Math.floor(r() * 8), {
        souhaite: r() < 0.4 ? (`2027-T${String(1 + Math.floor(r() * 4))}` as Trimestre) : null,
        predecesseurs: i > 0 && r() < 0.3 ? [{ cle: `INI-${String(1 + Math.floor(r() * i)).padStart(3, '0')}`, nature: 'fin_debut' }] : [],
      }))
      const e = entree(l, 2)
      const a = lisser(e)
      expect(JSON.stringify(lisser({ ...e, lots: [...l].reverse() }))).toBe(JSON.stringify(a))
      for (const x of a.lots) {
        const source = l.find((y) => y.cle === x.cle)
        if (source?.souhaite != null) expect(x.debut >= source.souhaite).toBe(true)
        for (const p of source?.predecesseurs ?? []) {
          const pred = a.lots.find((y) => y.cle === p.cle)
          if (pred !== undefined) {
            const finPred = Number(pred.debut.slice(0, 4)) * 4 + Number(pred.debut.slice(6)) + pred.duree
            expect(Number(x.debut.slice(0, 4)) * 4 + Number(x.debut.slice(6))).toBeGreaterThanOrEqual(finPred)
          }
        }
        expect(x.retard).toBeGreaterThanOrEqual(0)
      }
      // plus de squads ne retarde jamais le plus gros retard cumulé de plus que la liste elle-même
      const dim = dimensionnementStable({ ...e }, 12)
      if (dim.squads !== null) expect(dim.resultat?.stats.horsTolerance).toBe(0)
    }
  })
})
