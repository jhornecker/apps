import { describe, expect, it } from 'vitest'
import { etatPorteRevues, etatRevueEngagement, lotEstCouvert, lotsCouverts, maturiteChiffrageRevues, natureRevue, porteAtteinteRevues, porteNonPassee, revueA, revueB, revueDuType, type LotIniId } from '../src/index.ts'
import { initiativeRevues, revue, revueTranchee } from './fixtures/revues.ts'

const L = (n: number) => `INI-009-L${n}` as LotIniId
const lots = (...n: number[]) => ({ portee: 'lots', lots: n.map((x) => L(x)) })

describe('revueA, revueB : la revue du type la plus récente', () => {
  it('rend null sans revue', () => {
    expect(revueA(initiativeRevues())).toBeNull()
    expect(revueB(initiativeRevues())).toBeNull()
  })
  it('la franchie l\'emporte sur une nouvelle non tranchée, la non tranchée sur une ajournée', () => {
    const ajournee = revueTranchee({ id: 'INI-009-E1', type: 'b', issue: 'ajourne' })
    const ouverte = revue({ id: 'INI-009-E2', type: 'b' })
    const franchie = revueTranchee({ id: 'INI-009-E3', type: 'b' })
    expect(revueDuType([ajournee], 'b')?.id).toBe('INI-009-E1')
    expect(revueDuType([ajournee, ouverte], 'b')?.id).toBe('INI-009-E2')
    expect(revueDuType([ajournee, franchie, ouverte], 'b')?.id).toBe('INI-009-E3')
    expect(revueB({ revues: [revue({ id: 'INI-009-E1', type: 'a' })] })).toBeNull()
  })
  it('go_partiel compte comme franchie', () => {
    const b = revueTranchee({ type: 'b', issue: 'go_partiel' })
    expect(revueB({ revues: [revue({ id: 'INI-009-E5', type: 'b' }), b] })?.issue).toBe('go_partiel')
  })
})

describe('porte non passée (J4, B5)', () => {
  it('un projet en réalisation ou livré sans revue franchie : non passée ; atteinte', () => {
    for (const v of ['en_realisation', 'livree', 'suspendue']) {
      const i = initiativeRevues({ validation: v })
      expect(porteNonPassee(i, 'a')).toBe(true)
      expect(porteAtteinteRevues(i, 'b')).toBe(true)
      expect(etatPorteRevues(i, 'b')).toBe('non_passee')
    }
  })
  it('avant la réalisation : pas non passée, rien à préparer d\'office', () => {
    const i = initiativeRevues({ validation: 'avant_projet' })
    expect(porteNonPassee(i, 'b')).toBe(false)
    expect(porteAtteinteRevues(i, 'b')).toBe(false)
    expect(etatPorteRevues(i, 'b')).toBe('a_preparer')
  })
  it('une porte franchie n\'est pas « non passée »', () => {
    const i = initiativeRevues({ revues: [revueTranchee({ id: 'INI-009-E1', type: 'b' })], compteurRevues: 1 })
    expect(porteNonPassee(i, 'b')).toBe(false)
    expect(etatPorteRevues(i, 'b')).toBe('franchie')
    expect(etatPorteRevues(i, 'a')).toBe('non_passee')
  })
})

describe('lotsCouverts (RG-REV-28)', () => {
  it('aucune revue sur un projet avant la B : aucun lot couvert', () => {
    expect(lotsCouverts(initiativeRevues({ validation: 'avant_projet' }))).toEqual({ tous: false, lots: [] })
  })
  it('une porte B non passée couvre tous les lots, présents et à venir', () => {
    expect(lotsCouverts(initiativeRevues()).tous).toBe(true)
  })
  it('porte B go sur L1 et L2, puis revue intermédiaire confirmée sur L3 : union', () => {
    const b = revueTranchee({ id: 'INI-009-E1', type: 'b', perimetre: lots(1, 2) })
    const i = initiativeRevues({ revues: [b], compteurRevues: 1 })
    expect(lotsCouverts(i)).toEqual({ tous: false, lots: [L(1), L(2)] })
    const inter = revueTranchee({ id: 'INI-009-E2', type: 'intermediaire', motif: 'perimetre', issue: 'confirme', perimetre: lots(3) })
    const i2 = initiativeRevues({ revues: [b, inter], compteurRevues: 2 })
    expect(lotsCouverts(i2)).toEqual({ tous: false, lots: [L(1), L(2), L(3)] })
    expect(lotEstCouvert(lotsCouverts(i2), L(3))).toBe(true)
  })
  it('go_partiel et réduit ajoutent leur périmètre ; refusé, suspendu, arrêté, ajourné non', () => {
    const b = revueTranchee({ id: 'INI-009-E1', type: 'b', issue: 'go_partiel', perimetre: lots(1) })
    const reduit = revueTranchee({ id: 'INI-009-E2', type: 'intermediaire', motif: 'budget', issue: 'reduit', perimetre: lots(2) })
    const refuse = revueTranchee({ id: 'INI-009-E3', type: 'intermediaire', motif: 'budget', issue: 'refuse', perimetre: lots(3) })
    const suspendu = revueTranchee({ id: 'INI-009-E4', type: 'intermediaire', motif: 'budget', issue: 'suspendu', perimetre: lots(3) })
    expect(lotsCouverts(initiativeRevues({ revues: [b, reduit, refuse, suspendu] })).lots).toEqual([L(1), L(2)])
    const ajournee = revueTranchee({ id: 'INI-009-E1', type: 'b', issue: 'ajourne', perimetre: lots(1) })
    expect(lotsCouverts(initiativeRevues({ validation: 'ajournee', revues: [ajournee] }))).toEqual({ tous: false, lots: [] })
  })
  it('la portée initiative couvre tous les lots', () => {
    const b = revueTranchee({ id: 'INI-009-E1', type: 'b' })
    expect(lotsCouverts(initiativeRevues({ revues: [b] })).tous).toBe(true)
  })
})

describe('maturité du chiffrage (RG-REV-29), calculée', () => {
  it('indicative sans coût saisi, même après la porte B', () => {
    expect(maturiteChiffrageRevues(initiativeRevues({ sousEnveloppes: [] }))).toBe('indicative')
  })
  it('macro avec un coût avant la porte B', () => {
    expect(maturiteChiffrageRevues(initiativeRevues({ validation: 'avant_projet' }))).toBe('macro')
  })
  it('ferme quand la B est franchie ou non passée', () => {
    expect(maturiteChiffrageRevues(initiativeRevues())).toBe('fermee')
    const b = revueTranchee({ id: 'INI-009-E1', type: 'b' })
    expect(maturiteChiffrageRevues(initiativeRevues({ validation: 'avant_projet', revues: [b] }))).toBe('fermee')
  })
  it('ferme pour les lots couverts seulement ; l\'initiative l\'est quand tous ses lots actifs le sont', () => {
    const b = revueTranchee({ id: 'INI-009-E1', type: 'b', perimetre: lots(1, 2) })
    const i = initiativeRevues({ revues: [b] })
    expect(maturiteChiffrageRevues(i, L(1))).toBe('fermee')
    expect(maturiteChiffrageRevues(i, L(3))).toBe('macro')
    expect(maturiteChiffrageRevues(i)).toBe('macro')
    const abandonne = initiativeRevues({ revues: [b], lots: [{ id: 'INI-009-L1', titre: 'a', statut: 'a_planifier' }, { id: 'INI-009-L2', titre: 'b', statut: 'a_planifier' }, { id: 'INI-009-L3', titre: 'c', statut: 'abandonne' }] })
    expect(maturiteChiffrageRevues(abandonne)).toBe('fermee')
  })
})

describe('état d\'une revue', () => {
  it('suit l\'issue ; non tranchée : prévue avec une séance, sinon à planifier', () => {
    expect(etatRevueEngagement(revue())).toBe('a_planifier')
    expect(etatRevueEngagement(revue({ seance: 'INS-04' }))).toBe('prevue')
    const attendu: Record<string, string> = { go: 'franchie', go_reserves: 'franchie', go_partiel: 'franchie', ajourne: 'ajournee', no_go: 'refusee' }
    for (const [issue, etat] of Object.entries(attendu)) expect(etatRevueEngagement(revueTranchee({ issue }))).toBe(etat)
    const inter: Record<string, string> = { confirme: 'confirmee', reduit: 'reduite', refuse: 'refusee_demande', suspendu: 'suspendue', arrete: 'arretee' }
    for (const [issue, etat] of Object.entries(inter)) expect(etatRevueEngagement(revueTranchee({ type: 'intermediaire', motif: 'budget', issue }))).toBe(etat)
  })
  it('la nature de la demande : choisie, sinon initiale (portes) ou supplémentaire (intermédiaire)', () => {
    expect(natureRevue(revue())).toBe('initiale')
    expect(natureRevue(revue({ type: 'intermediaire', motif: 'budget' }))).toBe('supplementaire')
    expect(natureRevue(revue({ nature: 'supplementaire' }))).toBe('supplementaire')
  })
})
