import { describe, expect, it } from 'vitest'
import {
  alignerBuildSurLots, buildDeInitiative, chargeDesEquipes, coherenceCharge, controleSousEnveloppes, Equipe, etatQualification, IniId, inscriptionsCloses, JOURS_PRODUCTIFS_ETP_AN_DEFAUT,
  joursProductifsTrimestre, limiteInscriptionSeance, LotInitiative, ParametrageDirections, proposerPrevisions, sponsorHorsListe, tauxDeCharge,
  type InitiativeACharger, type LotIniId, type SousEnveloppe, type Trimestre,
} from '../src/index.ts'

const lot = (n: number, s: Record<string, unknown> = {}) => ({ id: `INI-024-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'planifie', budget: null, dureeTrimestres: 1, demarrage: null, equipe: null, ...s })
const se = (montant: number): SousEnveloppe => ({ libelle: null, montant, nature: 'capex', source: 'interne' })

describe('jours productifs : un seul paramètre', () => {
  it('210 j par an et par personne = 52,5 j par trimestre', () => {
    expect(JOURS_PRODUCTIFS_ETP_AN_DEFAUT).toBe(210)
    expect(joursProductifsTrimestre({ joursProductifsEtpAn: JOURS_PRODUCTIFS_ETP_AN_DEFAUT })).toBe(52.5)
  })
})

describe('build = somme des budgets des lots (RG-PB-04)', () => {
  const base = { sousEnveloppes: [] as SousEnveloppe[] }
  it('deux lots à 90 et 220 k€ : 310 k€ ; retirer un lot ramène au budget restant', () => {
    const lots = [lot(1, { budget: 90_000 }), lot(2, { budget: 220_000 })]
    expect(buildDeInitiative({ ...base, lots })).toEqual({ montant: 310_000, origine: 'lots', lotsSansBudget: 0 })
    expect(buildDeInitiative({ ...base, lots: [lot(1, { budget: 90_000 }), lot(2, { budget: 220_000, statut: 'abandonne' })] }).montant).toBe(90_000)
  })
  it('O4 : un lot sans budget laisse le build saisi et le dit', () => {
    const r = buildDeInitiative({ sousEnveloppes: [se(400_000)], lots: [lot(1, { budget: 90_000 }), lot(2)] })
    expect(r).toEqual({ montant: 400_000, origine: 'saisi', lotsSansBudget: 1 })
  })
  it('sans lot : le build saisi ; non chiffrée : nul', () => {
    expect(buildDeInitiative({ sousEnveloppes: [se(50_000)], lots: [] })).toEqual({ montant: 50_000, origine: 'saisi', lotsSansBudget: 0 })
    expect(buildDeInitiative({ sousEnveloppes: [], lots: [] }).montant).toBeNull()
  })
  it('aligne la sous-enveloppe unique sur le build des lots, sans toucher plusieurs sous-enveloppes', () => {
    const lots = [lot(1, { budget: 90_000 }), lot(2, { budget: 220_000 })]
    expect(alignerBuildSurLots({ lots, sousEnveloppes: [] })).toEqual([se(310_000)])
    expect(alignerBuildSurLots({ lots, sousEnveloppes: [se(100_000)] })).toEqual([se(310_000)])
    const deux = [se(180_000), se(130_000)]
    expect(alignerBuildSurLots({ lots, sousEnveloppes: deux })).toBe(deux)
  })
  it('contrôle des sous-enveloppes : 180 + 130 = build 310 cohérent, tout autre total signalé', () => {
    const lots = [lot(1, { budget: 90_000 }), lot(2, { budget: 220_000 })]
    expect(controleSousEnveloppes({ lots, sousEnveloppes: [se(180_000), se(130_000)] })).toEqual({ total: 310_000, build: 310_000, ecart: 0, coherent: true })
    expect(controleSousEnveloppes({ lots, sousEnveloppes: [se(180_000), se(120_000)] })?.ecart).toBe(-10_000)
  })
})

describe('prévisions par trimestre (RG-PB-05)', () => {
  it('90 k€ sur le trimestre du premier lot, 220 k€ répartis sur les deux du second ; total = build', () => {
    const i = { id: 'INI-024', statut: 'avant_projet', demarrage: '2027-T3' as Trimestre, dureeTrimestres: 3, sousEnveloppes: [], lots: [lot(1, { budget: 90_000 }), lot(2, { budget: 220_000, dureeTrimestres: 2 })] }
    const p = proposerPrevisions(i)
    expect(p.map((q) => [q.trimestre, q.propose])).toEqual([['2027-T3', 90_000], ['2027-T4', 110_000], ['2028-T1', 110_000]])
    expect(p.reduce((s, q) => s + q.propose, 0)).toBe(310_000)
    expect(p[1]?.phasage).toEqual([{ lot: 'INI-024-L2', titre: 'Lot 2', montant: 110_000 }])
  })
  it('sans lot : parts égales, reste sur le dernier ; un écart apparaît quand le porteur module', () => {
    const i = { id: 'INI-030', statut: 'avant_projet', demarrage: '2027-T1' as Trimestre, dureeTrimestres: 3, sousEnveloppes: [se(100)], lots: [] }
    const p = proposerPrevisions(i, [{ trimestre: '2027-T1' as Trimestre, montant: 50 }])
    expect(p.map((q) => q.propose)).toEqual([33, 33, 34])
    expect(p[0]).toMatchObject({ modulee: 50, ecart: 17 })
    expect(proposerPrevisions({ ...i, sousEnveloppes: [] })).toEqual([])
  })
})

describe('charge des équipes (RG-PB-06)', () => {
  const equipes = [Equipe.parse({ code: 'data', libelle: 'Data', portefeuille: 'data', personnes: 4 })]
  const T: Trimestre[] = ['2027-T4']
  const ini = (id: string, chargeJh: number): InitiativeACharger => ({ id: IniId.parse(id), statut: 'en_realisation', demarrage: '2027-T4' as Trimestre, dureeTrimestres: 1, equipe: 'data', lots: [{ id: `${id}-L1` as LotIniId, statut: 'en_cours', dureeTrimestres: 1, demarrage: null, equipe: null, chargeJh }] })
  it('équipe de 4 personnes (210 j) chargée à 160 j, +65 j : 107 % arrondi, jamais bloqué', () => {
    const jt = joursProductifsTrimestre({ joursProductifsEtpAn: 210 })
    const c = chargeDesEquipes([ini('INI-001', 160), ini('INI-002', 65)], equipes, T, jt)
    expect(tauxDeCharge(c.parEquipe['data']?.[0] ?? 0, 4)).toBe(107)
  })
  it('le budget d\'un lot est converti en jours internes (budget ÷ durée × part interne ÷ TJ)', () => {
    const i: InitiativeACharger = { ...ini('INI-003', 0), tjInterne: 700, ratioInterne: 1, lots: [{ id: 'INI-003-L1' as LotIniId, statut: 'en_cours', dureeTrimestres: 2, demarrage: null, equipe: null, chargeJh: null, budget: 147_000 }] }
    const c = chargeDesEquipes([i], equipes, T, 52.5)
    expect(c.parEquipe['data']?.[0]).toBe(2) // 147 000 ÷ 2 ÷ 700 = 105 j ; ÷ 52,5 = 2 ETP
  })
})

describe('qualification : une seule source', () => {
  it('sans saisie, seules les réponses déduites d\'un champ renseigné comptent', () => {
    const q = (reponse: string | null, valide = false) => ({ reponse, valide, trace: null, citation: null })
    const vides = Object.fromEntries(['enjeu', 'sponsor', 'nature', 'perimetre', 'donnees', 'utilisateurs', 'realisation', 'integrations', 'contraintes', 'dureeDeVie'].map((k) => [k, q(null)]))
    const e = etatQualification({ qualification: vides as never, sponsor: null, categorie: 'obligatoire' as never })
    expect(e.repondues).toBe(1)
    expect(e.deduites).toEqual(['nature'])
    expect(e.manquantes).toHaveLength(9)
    expect(etatQualification({ qualification: vides as never, sponsor: 'Direction des usagers', categorie: 'obligatoire' as never }).repondues).toBe(2)
  })
})

describe('séances, cohérence, directions, schéma du lot', () => {
  it('limite d\'inscription : 7 jours avant la séance par défaut, surcharge possible', () => {
    expect(limiteInscriptionSeance({ date: '2027-03-10' })).toBe('2027-03-03')
    expect(limiteInscriptionSeance({ date: '2027-03-10', limiteInscription: '2027-03-01' })).toBe('2027-03-01')
    expect(inscriptionsCloses('2027-03-04', '2027-03-03')).toBe(true)
    expect(inscriptionsCloses('2027-03-03', '2027-03-03')).toBe(false)
  })
  it('cohérence : lots sans budget, sans équipe, hors calendrier', () => {
    const s = coherenceCharge({ id: 'INI-024', statut: 'avant_projet', demarrage: '2027-T1' as Trimestre, dureeTrimestres: 1, equipe: null, sousEnveloppes: [], lots: [lot(1, { budget: 10 }), lot(2, { demarrage: '2027-T3' })] })
    expect(s.map((x) => x.code)).toEqual(['lot_sans_budget', 'charge_sans_equipe', 'lot_hors_calendrier'])
  })
  it('directions : codes uniques ; sponsor hors liste signalé', () => {
    expect(ParametrageDirections.safeParse({ directions: [{ code: 'a', libelle: 'A' }, { code: 'a', libelle: 'B' }] }).success).toBe(false)
    const d = ParametrageDirections.parse({ directions: [{ code: 'usagers', libelle: 'Direction des usagers' }] }).directions
    expect(sponsorHorsListe('direction des usagers', d)).toBe(false)
    expect(sponsorHorsListe('Autre', d)).toBe(true)
  })
  it('le lot garde un budget nul par défaut, jamais négatif', () => {
    const base = { id: 'INI-024-L1', titre: 'x', statut: 'planifie' }
    expect(LotInitiative.parse(base).budget).toBeNull()
    expect(LotInitiative.safeParse({ ...base, budget: -1 }).success).toBe(false)
  })
})

describe('attendus de la porte B sans porte A (RG-PB-02)', () => {
  it('ajoute en tête ceux de la demande et de A, sans doublon ; rien de plus après une porte A franchie ou pour A', async () => {
    const { attendusDeLaPreparation } = await import('../src/index.ts')
    expect(attendusDeLaPreparation('b', ['valeur', 'lots', 'hld'], true)).toEqual(['qualification', 'valeur', 'objectifs', 'complexite', 'macro_chiffrage', 'lots', 'hld'])
    expect(attendusDeLaPreparation('b', ['valeur', 'lots'], false)).toEqual(['valeur', 'lots'])
    expect(attendusDeLaPreparation('a', ['valeur'], true)).toEqual(['valeur'])
  })
})
