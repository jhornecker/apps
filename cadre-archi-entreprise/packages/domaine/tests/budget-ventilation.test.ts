import { describe, expect, it } from 'vitest'
import {
  changementsSuivis, disponibleParNature, Exercice, exerciceSuivantACreer, partsEnveloppe, reliquatsParNature, reserveParNature, ventilationAnnuelle, ventilationBlocAnnuelle, ventilationPeriode, lignePeriode,
  type CadrePeriode, type ExerciceId, type IniId, type LignePeriode, type MontantsInitiative,
} from '../src/index.ts'
import { EXERCICE } from './fixtures/exemples.ts'

// UX-E04-F21 : budget de l'exercice ventilé en CAPEX et OPEX (RG-VEN-01 à 10).
const K = 1000
const EXE = 'EXE-2027' as ExerciceId

const exercice = (p: object = {}) => Exercice.parse({ ...EXERCICE, enveloppe: 10_000 * K, fraisStructure: 1_000 * K, runExistant: 2_000 * K, ...p })
const cadre = (disponible: number | null, e = exercice()): CadrePeriode => ({
  exercice: { id: EXE, annee: 2027, debutMois: 1, portefeuilles: e.portefeuilles, campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours', cloture: null }] },
  disponible, reserve: null, runExistant: 2_000 * K, bilans: {},
})
/** Une ligne de période : `build` (capex `capex`) et `run` à l'année, répartis sur quatre trimestres. */
const ligne = (initiative: string, build: number, capex: number, run = 0, p: Partial<LignePeriode> = {}): LignePeriode => ({
  initiative: initiative as IniId, portefeuille: null, retenue: true, finale: false, nonRetenue: false, projetee: false, reliquat: false,
  consommation: [0, 1, 2, 3].map(() => (build + run) / 4 * K), runTrimestre: [0, 1, 2, 3].map(() => run / 4 * K), reliquatTrimestre: [0, 0, 0, 0],
  montantExercice: (build + run) * K, runExercice: run * K, capexTrimestre: [0, 1, 2, 3].map(() => capex / 4 * K), capexExercice: capex * K, ...p,
})
const SANS_RELIQUAT = { total: 0, capex: 0 }

describe('partsEnveloppe (RG-VEN-10)', () => {
  it('sans ligne, tout le montant est CAPEX', () => {
    expect(partsEnveloppe(5000, [])).toEqual({ capex: 5000, opex: 0 })
  })
  it('avec lignes : Σ capex, le reste en OPEX', () => {
    expect(partsEnveloppe(5000, [{ nature: 'capex', montant: 3000 }, { nature: 'opex', montant: 1500 }, { nature: 'capex', montant: 500 }])).toEqual({ capex: 3500, opex: 1500 })
  })
  it('enveloppe nulle : nul', () => {
    expect(partsEnveloppe(null, [])).toBeNull()
  })
})

describe('exercice : option, lignes et invariant (RG-VEN-01)', () => {
  it('défauts : option fausse, aucune ligne ; la nature d\'une ligne est capex par défaut', () => {
    const e = exercice()
    expect(e.ventilation).toBe(false)
    expect(e.enveloppeLignes).toEqual([])
    const avec = exercice({ enveloppe: 3000, enveloppeLignes: [{ montant: 3000 }] })
    expect(avec.enveloppeLignes).toEqual([{ libelle: null, nature: 'capex', montant: 3000 }])
  })
  it('lignes non vides : l\'enveloppe est leur somme, sinon enveloppe_incoherente', () => {
    const faux = Exercice.safeParse({ ...EXERCICE, enveloppe: 4000, enveloppeLignes: [{ montant: 3000 }, { nature: 'opex', montant: 500 }] })
    expect(faux.success).toBe(false)
    expect(faux.error?.issues[0]?.message).toBe('enveloppe_incoherente')
    expect(Exercice.safeParse({ ...EXERCICE, enveloppe: 3500, enveloppeLignes: [{ montant: 3000 }, { nature: 'opex', montant: 500 }] }).success).toBe(true)
  })
  it('même invariant sur un portefeuille ; 20 lignes au plus', () => {
    const faux = Exercice.safeParse({ ...EXERCICE, portefeuilles: [{ portefeuille: 'digital', enveloppe: 100, enveloppeLignes: [{ montant: 200 }] }] })
    expect(faux.error?.issues[0]?.path).toEqual(['portefeuilles', 0, 'enveloppe'])
    const vingtEtUne = Array.from({ length: 21 }, () => ({ montant: 0 }))
    expect(Exercice.safeParse({ ...EXERCICE, enveloppe: 0, enveloppeLignes: vingtEtUne }).success).toBe(false)
  })
  it('enveloppe nulle avec lignes : refusée', () => {
    expect(Exercice.safeParse({ ...EXERCICE, enveloppe: null, enveloppeLignes: [{ montant: 10 }] }).success).toBe(false)
  })
})

describe('disponible par nature (RG-VEN-03)', () => {
  it('sans ligne : tout CAPEX ; frais et run existant retirés de l\'OPEX (négatif admis)', () => {
    const d = disponibleParNature(exercice(), SANS_RELIQUAT)
    expect(d).toEqual({ total: 7000 * K, capex: 10_000 * K, opex: -3000 * K })
    expect(d?.capex).toBeDefined()
    expect((d?.capex ?? 0) + (d?.opex ?? 0)).toBe(d?.total)
  })
  it('avec lignes et reliquats : chacun selon sa ventilation, capex + opex = disponible', () => {
    const e = exercice({ enveloppe: 10_000 * K, enveloppeLignes: [{ montant: 6000 * K }, { nature: 'opex', montant: 4000 * K }] })
    const d = disponibleParNature(e, reliquatsParNature([{ reliquatEngage: true, totalExercice: 900 * K, compositionExercice: { interne: 0, externe: 0, accompagnement: 0, capex: 500 * K, opex: 400 * K, chargeInterneEuros: 0 } }]))
    expect(d).toEqual({ total: 6100 * K, capex: 5500 * K, opex: 600 * K })
    expect((d?.capex ?? 0) + (d?.opex ?? 0)).toBe(d?.total)
  })
  it('sans enveloppe globale : nul', () => {
    expect(disponibleParNature(exercice({ enveloppe: null }), SANS_RELIQUAT)).toBeNull()
  })
  it('réserve par nature : disponible de la nature − Σ part de la nature des portefeuilles', () => {
    const e = exercice({
      enveloppe: 10_000 * K, enveloppeLignes: [{ montant: 7000 * K }, { nature: 'opex', montant: 3000 * K }],
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 2000 * K }, { portefeuille: 'data', enveloppe: 1500 * K, enveloppeLignes: [{ montant: 500 * K }, { nature: 'opex', montant: 1000 * K }] }],
    })
    expect(reserveParNature(e, disponibleParNature(e, SANS_RELIQUAT))).toEqual({ capex: 7000 * K - 2500 * K, opex: 3000 * K - 3000 * K - 1000 * K })
  })
})

describe('part CAPEX d\'une initiative (RG-VEN-04)', () => {
  const m = {
    dansLaCampagne: true, statutBudget: 'engagee' as const, reliquatEngage: false, buildExercice: 400, runExercice: 40, totalExercice: 440,
    compositionExercice: { interne: 0, externe: 0, accompagnement: 0, capex: 300, opex: 100, chargeInterneEuros: 0 },
    trimestresExercice: [100, 100, 100, 100].map((b, k) => ({ trimestre: `2027-T${String(k + 1)}`, build: b, run: 10, total: b + 10 })) as MontantsInitiative['trimestresExercice'],
  }
  it('capex = part capex du build ; par trimestre build × part ; CAPEX + OPEX = total', () => {
    const l = lignePeriode(EXE, { id: 'INI-001' as IniId, portefeuille: null, campagneRetenue: null, statut: 'en_instruction' }, m)
    expect(l.capexExercice).toBe(300)
    expect(l.capexTrimestre).toEqual([75, 75, 75, 75])
    expect(l.montantExercice - l.capexExercice).toBe(140)
  })
  it('build nul : part nulle', () => {
    const l = lignePeriode(EXE, { id: 'INI-001' as IniId, portefeuille: null, campagneRetenue: null, statut: 'en_instruction' }, { ...m, buildExercice: 0, compositionExercice: { ...m.compositionExercice, capex: 0, opex: 0 } })
    expect(l.capexTrimestre).toEqual([0, 0, 0, 0])
  })
})

describe('ventilationAnnuelle : dans les limites (RG-VEN-05, 06, 09)', () => {
  const e = exercice({ ventilation: true, enveloppe: 12_000 * K, enveloppeLignes: [{ montant: 8000 * K }, { nature: 'opex', montant: 4000 * K }] })
  const lignes = [ligne('INI-001', 3000, 2000, 200), ligne('INI-002', 1000, 400, 0, { retenue: false, projetee: true })]
  const dispo = disponibleParNature(e, SANS_RELIQUAT)

  it('Budget, Retenus (retenues + projetées), Reste, chaque case en CAPEX / OPEX', () => {
    const v = ventilationAnnuelle(cadre(dispo?.total ?? null, e), e, SANS_RELIQUAT, lignes, [], 0)
    expect(v.budget).toEqual({ total: 9000 * K, capex: 8000 * K, opex: 1000 * K })
    expect(v.retenus).toEqual({ total: 4200 * K, capex: 2400 * K, opex: 1800 * K })
    expect(v.reste).toEqual({ etat: 'dedans', total: 4800 * K, capex: { etat: 'dedans', montant: 5600 * K }, opex: { etat: 'depasse', montant: 800 * K } })
  })
  it('sans enveloppe globale : budget et reste nuls', () => {
    const sans = exercice({ ventilation: true, enveloppe: null })
    const v = ventilationAnnuelle(cadre(null, sans), sans, SANS_RELIQUAT, lignes, [], 0)
    expect(v.budget).toEqual({ total: null, capex: null, opex: null })
    expect(v.reste).toEqual({ etat: null, total: null, capex: null, opex: null })
    expect(v.retenus.total).toBe(4200 * K)
  })
})

describe('ventilationAnnuelle : dépassement (RG-VEN-06, Q3)', () => {
  const e = exercice({ ventilation: true, enveloppe: 10_000 * K, fraisStructure: null, runExistant: null, enveloppeLignes: [{ montant: 6000 * K }, { nature: 'opex', montant: 4000 * K }] })
  const dispo = disponibleParNature(e, SANS_RELIQUAT)
  const c = cadre(dispo?.total ?? null, e)

  it('le total dépasse : « depasse », montants en valeur absolue', () => {
    const v = ventilationAnnuelle(c, e, SANS_RELIQUAT, [ligne('INI-001', 9000, 7000, 3000)], [], 0)
    expect(v.reste).toEqual({ etat: 'depasse', total: 2000 * K, capex: { etat: 'depasse', montant: 1000 * K }, opex: { etat: 'depasse', montant: 1000 * K } })
  })
  it('l\'état se décide sur le montant exact, l\'affichage reste arrondi au millier', () => {
    // CAPEX retenu 6 000,4 k€ pour 6 000 k€ de budget : arrondi à 6 000 il paraîtrait dans les limites, mais 400 € dépassent.
    const v = ventilationAnnuelle(c, e, SANS_RELIQUAT, [ligne('INI-001', 6000.4, 6000.4, 0)], [], 0)
    expect(v.retenus.capex).toBe(6000 * K)
    expect(v.reste.capex).toEqual({ etat: 'depasse', montant: 0 })
    expect(v.reste.total?.valueOf()).toBe(4000 * K)
    expect(v.reste.etat).toBe('dedans')
  })
  it('une seule nature dépasse : le total reste « dedans », seule la ligne qui dépasse est « depasse »', () => {
    const v = ventilationAnnuelle(c, e, SANS_RELIQUAT, [ligne('INI-001', 6150, 6150, 0)], [], 0)
    expect(v.reste.etat).toBe('dedans')
    expect(v.reste.total).toBe(3850 * K)
    expect(v.reste.capex).toEqual({ etat: 'depasse', montant: 150 * K })
    expect(v.reste.opex).toEqual({ etat: 'dedans', montant: 4000 * K })
  })
  it('pile au budget : « dedans », reste nul', () => {
    const v = ventilationAnnuelle(c, e, SANS_RELIQUAT, [ligne('INI-001', 10_000, 6000, 0)], [], 0)
    expect(v.reste).toEqual({ etat: 'dedans', total: 0, capex: { etat: 'dedans', montant: 0 }, opex: { etat: 'dedans', montant: 0 } })
  })
})

describe('ventilationAnnuelle : option désactivée (RG-VEN-08)', () => {
  it('mêmes totaux, capex et opex nuls partout', () => {
    const e = exercice({ enveloppe: 10_000 * K, fraisStructure: null, runExistant: null })
    const v = ventilationAnnuelle(cadre(10_000 * K, e), e, SANS_RELIQUAT, [ligne('INI-001', 4000, 3000, 0)], [ligne('INI-009', 500, 100, 0, { retenue: false })], 2)
    expect(v.budget).toEqual({ total: 10_000 * K, capex: null, opex: null })
    expect(v.retenus).toEqual({ total: 4000 * K, capex: null, opex: null })
    expect(v.reste).toEqual({ etat: 'dedans', total: 6000 * K, capex: null, opex: null })
    expect(v.nonRetenues).toEqual({ total: 500 * K, capex: null, opex: null, nombre: 1, nonChiffrees: 2 })
  })
})

describe('ventilationAnnuelle : non retenues et initiative close', () => {
  const e = exercice({ ventilation: true, enveloppe: 10_000 * K, fraisStructure: null, runExistant: null })
  it('non retenues chiffrées : total, CAPEX, OPEX, nombre ; non chiffrées seulement comptées', () => {
    const v = ventilationAnnuelle(cadre(10_000 * K, e), e, SANS_RELIQUAT, [], [ligne('INI-005', 800, 500, 0, { retenue: false }), ligne('INI-006', 200, 200, 50, { retenue: false })], 3)
    expect(v.nonRetenues).toEqual({ total: 1050 * K, capex: 700 * K, opex: 350 * K, nombre: 2, nonChiffrees: 3 })
  })
  it('initiative close : comptée sur les seuls trimestres traités de son portefeuille, en CAPEX comme en total', () => {
    const traites: CadrePeriode = {
      ...cadre(10_000 * K, e),
      exercice: { ...cadre(10_000 * K, e).exercice, portefeuilles: [{ portefeuille: 'dig', enveloppe: null, enveloppeLignes: [], tj: null }], campagnes: [
        { periode: 'annuelle', portefeuilles: [], etat: 'en_cours', cloture: null }, { periode: 't1', portefeuilles: ['dig'], etat: 'cloturee', cloture: null },
      ] },
    }
    // 400 de build sur l'exercice (100 par trimestre), 300 en CAPEX ; seul T1 est traité : 100 au total, 75 en CAPEX.
    const close = ligne('INI-007', 400, 300, 0, { finale: true, portefeuille: 'dig' })
    const v = ventilationAnnuelle(traites, e, SANS_RELIQUAT, [close], [], 0)
    expect(v.retenus).toEqual({ total: 100 * K, capex: 75 * K, opex: 25 * K })
  })
})

describe('arrondi d\'affichage au millier (RG-VEN-09)', () => {
  const e = exercice({ ventilation: true, enveloppe: 10_000_000, fraisStructure: null, runExistant: null })
  it('CAPEX + OPEX = total et Retenus + Reste = Budget, sur chaque ligne', () => {
    // 1 000,6 / 2 000,6 / 3 000,6 k€ : arrondis qui ne se somment pas sans le plus fort reste.
    const lignes = [ligne('INI-001', 0, 0, 0, { montantExercice: 3_001_400, capexExercice: 1_000_600 })]
    const v = ventilationAnnuelle(cadre(10_000_000, e), e, SANS_RELIQUAT, lignes, [], 0)
    const r = v.retenus
    expect(r.total).toBe(3_001_000)
    expect((r.capex ?? 0) + (r.opex ?? 0)).toBe(r.total)
    expect(r.total % 1000).toBe(0)
    const b = v.budget
    expect((b.total ?? 0) - r.total).toBe(v.reste.total)
    expect((b.capex ?? 0) - (r.capex ?? 0)).toBe(v.reste.capex?.etat === 'dedans' ? v.reste.capex.montant : -(v.reste.capex?.montant ?? 0))
    expect((b.opex ?? 0) - (r.opex ?? 0)).toBe(v.reste.opex?.etat === 'dedans' ? v.reste.opex.montant : -(v.reste.opex?.montant ?? 0))
  })
  it('le plus fort reste décide de la nature qui porte le millier d\'écart', () => {
    const lignes = [ligne('INI-001', 0, 0, 0, { montantExercice: 2000, capexExercice: 1400 })]
    const v = ventilationAnnuelle(cadre(10_000_000, e), e, SANS_RELIQUAT, lignes, [], 0)
    // 1,4 et 0,6 : le total arrondi est 2, la répartition 1 + 1 (reste 0,6 plus fort).
    expect(v.retenus).toEqual({ total: 2000, capex: 1000, opex: 1000 })
  })
})

describe('historique des nouveaux champs', () => {
  it('ventilation, lignes (par nature) et total sont suivis', () => {
    const avant = exercice()
    const apres = exercice({ ventilation: true, enveloppe: 10_000 * K, enveloppeLignes: [{ montant: 6000 * K }, { nature: 'opex', montant: 4000 * K }] })
    expect(changementsSuivis('exercice', avant, apres)).toEqual([
      { champ: 'enveloppeLignes', cle: null, avant: null, apres: `capex:${String(6000 * K)},opex:${String(4000 * K)}` },
      { champ: 'ventilation', cle: null, avant: false, apres: true },
    ])
  })
})

describe('passage d\'exercice', () => {
  it('l\'exercice suivant recopie l\'option ; ses enveloppes (et leurs lignes) naissent vides', () => {
    const e = exercice({ ventilation: true, enveloppe: 10_000 * K, enveloppeLignes: [{ montant: 10_000 * K }], portefeuilles: [{ portefeuille: 'digital', enveloppe: 100 * K, enveloppeLignes: [{ montant: 100 * K }] }] })
    const passage = { suivant: 'EXE-2028', annee: 2028, run: { reconduit: 0, runExistantSuivant: 0, bascule: [] } } as unknown as Parameters<typeof exerciceSuivantACreer>[1]
    const suivant = Exercice.parse({ ...exerciceSuivantACreer(e, passage), titre: 'Budget 2028', creeLe: '2027-12-01', creePar: 'a.durand', modifieLe: '2027-12-01', modifiePar: 'a.durand' })
    expect(suivant.ventilation).toBe(true)
    expect([suivant.enveloppe, suivant.enveloppeLignes]).toEqual([null, []])
    expect(suivant.portefeuilles).toMatchObject([{ portefeuille: 'digital', enveloppe: null, enveloppeLignes: [] }])
  })
})

describe('ventilationPeriode (V5 : bandeau d\'une campagne de période)', () => {
  const digital = { portefeuille: 'digital', tj: null, enveloppe: 8000 * K, enveloppeLignes: [{ libelle: null, nature: 'capex' as const, montant: 6000 * K }, { libelle: null, nature: 'opex' as const, montant: 2000 * K }] }
  const periode = (etat: 'en_cours' | 'cloturee' = 'en_cours'): CadrePeriode => ({
    exercice: { id: EXE, annee: 2027, debutMois: 1, portefeuilles: [digital], campagnes: [{ periode: 't2', portefeuilles: ['digital'], etat, cloture: null }] },
    disponible: null, reserve: null, runExistant: 0, bilans: {},
  })
  // Passé (T1) : 600 dont 400 CAPEX ; T2 : 100 dont 50 CAPEX.
  const passe = ligne('INI-001', 0, 0, 0, { portefeuille: 'digital', consommation: [600 * K, 100 * K, 0, 0], capexTrimestre: [400 * K, 50 * K, 0, 0] })
  it('base par nature = (part − passé de la nature) × durée ÷ (5 − début), arrondie au millier ; écart dans les limites', () => {
    expect(ventilationPeriode(periode(), [passe], 't2', true)).toEqual({
      base: { total: 2467 * K, capex: 1867 * K, opex: 600 * K },
      retenu: { total: 100 * K, capex: 50 * K, opex: 50 * K },
      ecart: { etat: 'dedans', total: 2367 * K, capex: { etat: 'dedans', montant: 1817 * K }, opex: { etat: 'dedans', montant: 550 * K } },
    })
  })
  it('dépassement : montants en valeur absolue, l\'état porte le signe, chaque nature a le sien', () => {
    const gros = ligne('INI-002', 0, 0, 0, { portefeuille: 'digital', consommation: [0, 3000 * K, 0, 0], capexTrimestre: [0, 2000 * K, 0, 0] })
    const v = ventilationPeriode(periode(), [passe, gros], 't2', true)
    expect(v?.ecart).toEqual({ etat: 'depasse', total: 633 * K, capex: { etat: 'depasse', montant: 183 * K }, opex: { etat: 'depasse', montant: 450 * K } })
  })
  it('option désactivée : mêmes totaux, capex et opex nuls', () => {
    const v = ventilationPeriode(periode(), [passe], 't2', false)
    expect(v?.base).toEqual({ total: 2467 * K, capex: null, opex: null })
    expect(v?.ecart).toEqual({ etat: 'dedans', total: 2367 * K, capex: null, opex: null })
  })
  it('sans enveloppe de portefeuille : pas de base ; campagne clôturée ou annuelle : nul', () => {
    const sans = { ...periode(), exercice: { ...periode().exercice, portefeuilles: [{ ...digital, enveloppe: null, enveloppeLignes: [] }] } }
    expect(ventilationPeriode(sans, [passe], 't2', true)?.base).toEqual({ total: null, capex: null, opex: null })
    expect(ventilationPeriode(periode('cloturee'), [passe], 't2', true)).toBeNull()
    expect(ventilationPeriode(periode(), [passe], 'annuelle', true)).toBeNull()
  })
})

describe('ventilationBlocAnnuelle : bloc d\'un portefeuille de la grille', () => {
  const e = exercice({ ventilation: true, enveloppe: 12_000 * K, portefeuilles: [{ portefeuille: 'digital', enveloppe: 700 * K, enveloppeLignes: [{ montant: 500 * K }, { nature: 'opex', montant: 200 * K }] }] })
  const c = cadre(null, e)
  it('enveloppe, retenu et reste par nature ; une nature peut dépasser sans le total', () => {
    const v = ventilationBlocAnnuelle(c, [ligne('INI-001', 687, 600, 0, { portefeuille: 'digital' }), ligne('INI-009', 5000, 100, 0, { portefeuille: 'finance' })], 'digital', true)
    expect(v?.base).toEqual({ total: 700 * K, capex: 500 * K, opex: 200 * K })
    expect(v?.retenu).toEqual({ total: 687 * K, capex: 600 * K, opex: 87 * K })
    expect(v?.ecart).toEqual({ etat: 'dedans', total: 13 * K, capex: { etat: 'depasse', montant: 100 * K }, opex: { etat: 'dedans', montant: 113 * K } })
  })
  it('option désactivée : totaux seuls ; sans enveloppe : nul', () => {
    const v = ventilationBlocAnnuelle(c, [ligne('INI-001', 687, 600, 0, { portefeuille: 'digital' })], 'digital', false)
    expect(v?.base).toEqual({ total: 700 * K, capex: null, opex: null })
    expect(v?.ecart.capex).toBeNull()
    expect(ventilationBlocAnnuelle(c, [], 'data', true)).toBeNull()
  })
})
