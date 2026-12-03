import { describe, expect, it } from 'vitest'
import {
  alertesRattachement, CodeParametre, DateSouhaitee, Initiative, origineDepuisRoadmaps, ParametragePortefeuilles,
  PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT,
} from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'

const initiative = (surcharge: Record<string, unknown> = {}): Initiative => Initiative.parse({ ...INITIATIVE, liens: [], ...surcharge })
const param = ParametragePortefeuilles.parse({ origines: ['metier', 'technique'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance', plafondP1: 3 }] })

describe('date souhaitée', () => {
  it.each(['2027-T1', '2027-T4', '2030-T3'])('accepte %s', (v) => expect(DateSouhaitee.safeParse(v).success).toBe(true))
  it.each(['2027-T5', '2027-T0', '2027-03', '2027', '27-T1', '2027-t1', '2027-09-30', ''])('refuse %s', (v) => expect(DateSouhaitee.safeParse(v).success).toBe(false))
})

describe('code de portefeuille ou d\'origine', () => {
  it.each(['digital', 'a', 'socle_2', 'a'.repeat(40)])('accepte %s', (v) => expect(CodeParametre.safeParse(v).success).toBe(true))
  it.each(['Digital', '1digital', 'a b', 'a/b', '..', 'a.b', '', 'a'.repeat(41)])('refuse %s', (v) => expect(CodeParametre.safeParse(v).success).toBe(false))
})

describe('paramétrage des portefeuilles', () => {
  it('a des défauts : cinq origines, aucun portefeuille, trimestre, 24 mois', () => {
    expect(PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT).toMatchObject({
      origines: ['metier', 'architecture', 'technique', 'modernisation', 'reglementaire'], unitePlanification: 'trimestre', horizonMois: 24, portefeuilles: [],
      complexites: ['simple', 'moyenne', 'complexe'],
    })
  })
  it('lit les clés de l\'extension Capacité (L5-E01) avec leurs défauts ; un portefeuille sans elles les a vides', () => {
    const lu = ParametragePortefeuilles.parse({
      parametresCaf: { devNominal: 3 }, equipesTransverses: [{ code: 'archi', capaciteJTrimestre: 110, mode: 'pourcentage' }],
      portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppeSquads: 3, gabarits: [{ code: 'squad_digital' }] }, { code: 'finance', libelle: 'Finance' }],
    })
    expect(lu.portefeuilles[0]).toMatchObject({ code: 'digital', enveloppeSquads: 3, gabarits: [{ code: 'squad_digital', coutAnnuel: 0, nominal: {} }] })
    expect(lu.portefeuilles[1]).toEqual({ coutJourSquad: null, enveloppes: [], code: 'finance', libelle: 'Finance', proprietaire: null, instance: null, plafondP1: null, enveloppeSquads: null, gabarits: [], accompagnementPct: null })
    expect(lu.parametresCaf.devMax).toBe(5)
    expect(lu.equipesTransverses[0]).toMatchObject({ valeurs: {}, avantProjet: {}, construction: {} })
    expect(ParametragePortefeuilles.safeParse({ equipesTransverses: [{ code: 'archi' }] }).success).toBe(false)
  })
  it('refuse deux portefeuilles de même code et deux origines identiques', () => {
    expect(ParametragePortefeuilles.safeParse({ portefeuilles: [{ code: 'a', libelle: 'A' }, { code: 'a', libelle: 'B' }] }).success).toBe(false)
    expect(ParametragePortefeuilles.safeParse({ origines: ['metier', 'metier'] }).success).toBe(false)
  })
  it('refuse un plafond négatif ou non entier et un libellé vide', () => {
    expect(ParametragePortefeuilles.safeParse({ portefeuilles: [{ code: 'a', libelle: 'A', plafondP1: -1 }] }).success).toBe(false)
    expect(ParametragePortefeuilles.safeParse({ portefeuilles: [{ code: 'a', libelle: 'A', plafondP1: 1.5 }] }).success).toBe(false)
    expect(ParametragePortefeuilles.safeParse({ portefeuilles: [{ code: 'a', libelle: ' ' }] }).success).toBe(false)
  })
})

describe('alertes de rattachement (RG-PF-01, jamais bloquantes)', () => {
  it('une initiative ancienne est « à rattacher » sur les deux axes', () => {
    expect(alertesRattachement(initiative(), param)).toEqual(['portefeuille_manquant', 'origine_manquante'])
  })
  it('un code absent du paramétrage est signalé inconnu mais reste enregistrable', () => {
    const i = initiative({ portefeuille: 'data', origine: 'sport' })
    expect(i.portefeuille).toBe('data')
    expect(alertesRattachement(i, param)).toEqual(['portefeuille_inconnu', 'origine_inconnue'])
  })
  it('une initiative rattachée à des codes connus n\'a aucune alerte', () => {
    expect(alertesRattachement(initiative({ portefeuille: 'digital', origine: 'technique' }), param)).toEqual([])
  })
  it('une initiative à moitié rattachée n\'alerte que sur l\'autre axe', () => {
    expect(alertesRattachement(initiative({ portefeuille: 'finance' }), param)).toEqual(['origine_manquante'])
  })
})

describe('lecture tolérante de l\'ancien champ roadmaps', () => {
  it('prend la première valeur valide', () => {
    expect(origineDepuisRoadmaps(['metier', 'archi'])).toBe('metier')
    expect(origineDepuisRoadmaps('Technique')).toBe('technique')
    expect(origineDepuisRoadmaps([42, 'Mon Projet', 'modernisation'])).toBe('modernisation')
  })
  it('rend null sans valeur exploitable', () => {
    expect(origineDepuisRoadmaps([])).toBeNull()
    expect(origineDepuisRoadmaps(undefined)).toBeNull()
    expect(origineDepuisRoadmaps({ a: 1 })).toBeNull()
  })
})

describe('initiative étendue', () => {
  it('les nouveaux champs ont des défauts neutres', () => {
    const i = initiative()
    expect([i.portefeuille, i.origine, i.dateSouhaitee, i.lots, i.compteurLots]).toEqual([null, null, null, [], 0])
  })
  it('refuse une date souhaitée mal formée', () => {
    expect(Initiative.safeParse({ ...INITIATIVE, dateSouhaitee: '2027-T5' }).success).toBe(false)
  })
})
