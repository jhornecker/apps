import { describe, expect, it } from 'vitest'
import {
  Exercice, type ExerciceCalcul, alertesExercice, contexteMontants, detailDisponible, exerciceCoherent, idExercice, joursProductifsTrimestre, referencePortefeuille,
  reserveNonAffectee, sommeEnveloppesPortefeuilles, syntheseExercice, tjDuPortefeuille, transversesActives, trimestresDeLExercice,
} from '../src/index.ts'
import { EXERCICE } from './fixtures/exemples.ts'

const exe = Exercice.parse({
  ...EXERCICE,
  portefeuilles: [
    { portefeuille: 'digital', enveloppe: 900_000 },
    { portefeuille: 'finance', enveloppe: 400_000 },
    { portefeuille: 'data', enveloppe: 600_000 },
    { portefeuille: 'socle' },
  ],
})
// Mêmes TJ qu'avant la conversion : global 700, finance 650, data 750 (aucun chiffre ne change).
const base: ExerciceCalcul = { ...exe, tjm: { global: { interne: 700, externe: null }, portefeuilles: { finance: { interne: 650, externe: null }, data: { interne: 750, externe: null } }, equipes: {} } }
const CODES = ['digital', 'finance', 'data', 'socle']

describe('RG-EXE : disponible, réserve, enveloppes', () => {
  it('7 200 − 1 500 − 2 600 (run existant global) − 895 de reliquats = 2 205', () => {
    expect(detailDisponible(base, 895_000)).toEqual({ enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000, reliquatsEngages: 895_000, disponible: 2_205_000 })
  })

  it('Σ enveloppes 1 900, réserve 305, Socle sur la réserve', () => {
    expect(sommeEnveloppesPortefeuilles(base)).toBe(1_900_000)
    const reserve = reserveNonAffectee(2_205_000, base)
    expect(reserve).toBe(305_000)
    expect(referencePortefeuille(base, 'socle', reserve)).toEqual({ reference: 305_000, surReserve: true })
    expect(referencePortefeuille(base, 'digital', reserve)).toEqual({ reference: 900_000, surReserve: false })
    expect(referencePortefeuille(base, 'inconnu', reserve)).toEqual({ reference: 305_000, surReserve: true })
  })

  it('réserve négative et alerte de dépassement sans erreur', () => {
    const e = ({ ...base, portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_300_000 }, { portefeuille: 'data', enveloppe: 1_000_000 }] })
    expect(sommeEnveloppesPortefeuilles(e)).toBe(2_300_000)
    expect(reserveNonAffectee(2_205_000, e)).toBe(-95_000)
    expect(alertesExercice(e, 2_205_000, ['digital', 'data'])).toEqual([{ code: 'enveloppes_depassent_disponible', somme: 2_300_000, disponible: 2_205_000 }])
  })

  it('enveloppe nulle : disponible et réserve nuls, aucune alerte de dépassement', () => {
    const e = ({ ...base, enveloppe: null })
    const d = detailDisponible(e, 100)
    expect(d.disponible).toBeNull()
    expect(reserveNonAffectee(d.disponible, e)).toBeNull()
    expect(alertesExercice(e, d.disponible, CODES)).toEqual([])
  })

  it('disponible négatif', () => {
    expect(alertesExercice(base, -5, CODES)).toContainEqual({ code: 'disponible_negatif', disponible: -5 })
  })

  it('portefeuille inconnu et portefeuille sans paramètres', () => {
    expect(alertesExercice(base, 10_000_000, ['digital', 'finance', 'data', 'autre'])).toEqual([
      { code: 'portefeuille_inconnu', portefeuille: 'socle' },
      { code: 'portefeuille_sans_parametres', portefeuille: 'autre' },
    ])
  })
})

describe('RG-EXE : TJ, capacités, trimestres, transverses', () => {
  it('TJ par portefeuille, sinon global', () => {
    expect(tjDuPortefeuille(base, 'data')).toBe(750)
    expect(tjDuPortefeuille(base, 'finance')).toBe(650)
    expect(tjDuPortefeuille(base, 'digital')).toBe(700)
    expect(tjDuPortefeuille(base, 'inconnu')).toBe(700)
  })

  it('200 j par an = 50 j par trimestre', () => {
    expect(joursProductifsTrimestre(base)).toBe(50)
  })

  it('capacité de la synthèse : moyenne de la capacité staffée sur les trimestres, nulle sans équipe', () => {
    const capacites = (p: string | null, q: string): number | null => (p === 'digital' ? (q < '2027-T3' ? 8 : 10) : null)
    const s = syntheseExercice(base, { reliquatsEngages: 0, reliquatsParPortefeuille: {}, runNouveauParPortefeuille: {}, codesConnus: CODES, capacites })
    expect(s.portefeuilles.find((p) => p.portefeuille === 'digital')?.capaciteEtp).toBe(9)
    expect(s.portefeuilles.find((p) => p.portefeuille === 'finance')?.capaciteEtp).toBeNull()
  })

  it('trimestres selon le mois de début', () => {
    expect(trimestresDeLExercice(base)).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4'])
    expect(trimestresDeLExercice({ annee: 2027, debutMois: 4 })).toEqual(['2027-T2', '2027-T3', '2027-T4', '2028-T1'])
    expect(trimestresDeLExercice({ annee: 2027, debutMois: 7 })).toEqual(['2027-T3', '2027-T4', '2028-T1', '2028-T2'])
    expect(trimestresDeLExercice({ annee: 2027, debutMois: 10 })).toEqual(['2027-T4', '2028-T1', '2028-T2', '2028-T3'])
  })

  it('transverses inactives exclues', () => {
    const e = Exercice.parse({ ...exe, transverses: [{ code: 'architecture', pourcentage: 5 }, { code: 'pmo', pourcentage: 2, active: false }] })
    expect(transversesActives(e).map((t) => t.code)).toEqual(['architecture'])
  })

  it('identifiant et cohérence', () => {
    expect(idExercice(2027)).toBe('EXE-2027')
    expect(exerciceCoherent(base)).toBe(true)
    expect(exerciceCoherent({ id: base.id, annee: 2028 })).toBe(false)
  })
})

describe('synthèse : le run nouveau se défalque de l’enveloppe du portefeuille, pas du run existant', () => {
  it('assemble les règles', () => {
    const s = syntheseExercice(base, { reliquatsEngages: 895_000, reliquatsParPortefeuille: { digital: 445_000, finance: 450_000 }, runNouveauParPortefeuille: { digital: 85_000 }, codesConnus: CODES, capacites: (p) => (p === 'digital' ? 9 : null) })
    expect(s.detail.disponible).toBe(2_205_000)
    expect(s.detail.runExistant).toBe(2_600_000)
    expect(s.reserve).toBe(305_000)
    expect(s.portefeuilles.find((p) => p.portefeuille === 'digital')).toMatchObject({ enveloppe: 900_000, reference: 900_000, runNouveau: 85_000, referenceApresRun: 815_000, tjEffectif: 700, tjm: { interne: { valeur: 700, origine: 'global' }, externe: null }, capaciteEtp: 9, reliquatsEngages: 445_000 })
    expect(s.portefeuilles.find((p) => p.portefeuille === 'socle')).toMatchObject({ enveloppe: null, surReserve: true, reference: 305_000, referenceApresRun: 305_000 })
    expect(s.portefeuilles.map((p) => p.portefeuille)).toEqual(CODES)
    expect(s.joursProductifsTrimestre).toBe(50)
    expect(s.trimestres).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4'])
    expect(s.alertes).toEqual([])
  })

  it('enveloppe nulle : référence nulle sur réserve', () => {
    const e = ({ ...base, enveloppe: null })
    const s = syntheseExercice(e, { reliquatsEngages: 0, reliquatsParPortefeuille: {}, runNouveauParPortefeuille: {}, codesConnus: CODES })
    expect(s.detail.disponible).toBeNull()
    expect(s.portefeuilles.find((p) => p.portefeuille === 'socle')).toMatchObject({ reference: null, referenceApresRun: null })
  })

  it('contexte de montants : l\'équipe de l\'initiative l\'emporte, le TJ transverse reste le global', () => {
    const avecEquipe: ExerciceCalcul = { ...base, tjm: { ...base.tjm, equipes: { dat_offshore: { interne: 520, externe: null, portefeuille: 'data' } } } }
    expect(contexteMontants(avecEquipe, 'data', 'dat_offshore')).toMatchObject({ tj: 520, tjTransverse: 700 })
    expect(contexteMontants(avecEquipe, 'data', 'equipe_inconnue').tj).toBe(750)
    expect(contexteMontants(base, null, null).tj).toBe(700)
  })

  it('contexte de montants', () => {
    expect(contexteMontants(base, 'data', null)).toMatchObject({ exercice: 'EXE-2027', tj: 750, tjTransverse: 700, accompagnementExternePct: 15, joursProductifsTrimestre: 50 })
  })
})
