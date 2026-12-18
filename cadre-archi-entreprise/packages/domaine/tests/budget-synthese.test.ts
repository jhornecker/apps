import { describe, expect, it } from 'vitest'
import { atterrissageAuDessus, chiffresBudget, ecartMontantBudget, type CadrePeriode, type ExerciceId, type IniId, type LignePeriode } from '../src/index.ts'

describe('ecartMontantBudget : la règle unique du dépassement', () => {
  it('dépasse strictement au-delà de la référence', () => {
    expect(ecartMontantBudget(1_202_000, 884_000)).toEqual({ etat: 'depasse', depassement: 318_000, reste: 0 })
  })
  it('est dedans à l\'égalité et en deçà, avec le reste', () => {
    expect(ecartMontantBudget(884_000, 884_000)).toEqual({ etat: 'dedans', depassement: 0, reste: 0 })
    expect(ecartMontantBudget(800_000, 884_000)).toEqual({ etat: 'dedans', depassement: 0, reste: 84_000 })
  })
  it('ne compare rien sans référence', () => {
    expect(ecartMontantBudget(500_000, null)).toEqual({ etat: 'sans_reference', depassement: 0, reste: null })
  })
})

// Signal orange (15 déc.) : l'arbitré tient dans l'enveloppe, mais à consommation identique l'atterrissage la dépasse.
const K = 1_000
const cadreMono = (enveloppe: number): CadrePeriode => ({
  exercice: { id: 'EXE-2027' as ExerciceId, annee: 2027, debutMois: 1, portefeuilles: [{ portefeuille: 'dig', enveloppe: enveloppe * K }] as CadrePeriode['exercice']['portefeuilles'], campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours', cloture: null }] },
  disponible: enveloppe * K, reserve: 0, runExistant: 0, bilans: {},
})
const ligneRetenue = (conso: number[]): LignePeriode => ({
  initiative: 'INI-001' as IniId, portefeuille: 'dig', retenue: true, finale: false, nonRetenue: false, projetee: false, reliquat: false, consommation: conso.map((x) => x * K), reliquatTrimestre: [0, 0, 0, 0],
  runTrimestre: [0, 0, 0, 0], montantExercice: conso.reduce((a, b) => a + b, 0) * K, runExercice: 0, capexTrimestre: [0, 0, 0, 0], capexExercice: 0,
})

describe('atterrissageAuDessus : le signal orange', () => {
  it('n\'existe que si l\'arbitré tient dedans et que l\'atterrissage dépasse', () => {
    expect(atterrissageAuDessus({ etat: 'dedans', depassement: 0, reste: 10 }, 40_500)).toBe(40_500)
    expect(atterrissageAuDessus({ etat: 'dedans', depassement: 0, reste: 10 }, 0)).toBe(0)
    expect(atterrissageAuDessus({ etat: 'dedans', depassement: 0, reste: 10 }, null)).toBe(0)
    expect(atterrissageAuDessus({ etat: 'depasse', depassement: 5, reste: 0 }, 40_500)).toBe(0)
    expect(atterrissageAuDessus({ etat: 'sans_reference', depassement: 0, reste: null }, 40_500)).toBe(0)
  })
  it('un retenu de 900 k€ en fin d\'année sur 1 000 k€ : « dedans » mais l\'atterrissage dépasse l\'enveloppe', () => {
    const c = chiffresBudget(cadreMono(1000), [ligneRetenue([0, 0, 0, 900])])
    const p = c.portefeuilles[0]
    expect(p).toBeDefined()
    expect(p?.ecart.etat).toBe('dedans')
    expect(p?.entete.ecart).toBe(650_000)
    expect(p?.atterrissageAuDessus).toBe(650_000)
    expect(c.atterrissageAuDessus).toBe(650_000)
  })
  it('un retenu étalé qui atterrit dans l\'enveloppe : pas de signal', () => {
    const c = chiffresBudget(cadreMono(1000), [ligneRetenue([200, 200, 200, 200])])
    expect(c.portefeuilles[0]?.atterrissageAuDessus).toBe(0)
  })
})

describe('C2 et C8 : atterrissage jamais sous le retenu, un seul total', () => {
  it('l\'atterrissage d\'un portefeuille n\'est jamais sous son retenu, campagne de période ouverte ou non', () => {
    const lignes = [ligneRetenue([700, 0, 0, 0])]
    const sans = chiffresBudget(cadreMono(1000), lignes)
    const t1: CadrePeriode = { ...cadreMono(1000), exercice: { ...cadreMono(1000).exercice, campagnes: [
      { periode: 'annuelle', portefeuilles: [], etat: 'en_cours', cloture: null }, { periode: 't1', portefeuilles: ['dig'], etat: 'en_cours', cloture: null }] } }
    const avec = chiffresBudget(t1, lignes)
    for (const c of [sans, avec]) {
      expect(c.entete.atterrissage).toBeGreaterThanOrEqual(c.retenu / 1)
      expect(c.portefeuilles[0]?.entete.atterrissage).toBeGreaterThanOrEqual(c.portefeuilles[0]?.retenu ?? 0)
    }
  })
  it('enveloppes + réserve = disponible : le même total pour l\'étape Enveloppes et le budget de l\'exercice', () => {
    const cadre: CadrePeriode = { ...cadreMono(1000), disponible: 1_100 * K, reserve: 100 * K }
    const c = chiffresBudget(cadre, [])
    expect((c.enveloppes ?? 0) + (c.reserve ?? 0)).toBe(c.disponible)
  })
})
