import { describe, expect, it } from 'vitest'
import { chainesCritiques, chainesDeLots, fenetreDe, insightsDependances, pointDePassage, type LienChaine, type LotChaine, type Trimestre } from '../src/index.ts'

const lot = (cle: string, debut: string, duree: number, titre = `Titre ${cle.slice(0, 7)}`): LotChaine => ({ cle, initiative: cle.slice(0, 7), titreInitiative: titre, debut: debut as Trimestre, duree })
const lien = (source: string, cible: string, nonTenu: 'rouge' | 'orange' | null = null): LienChaine => ({ source, cible, nonTenu })

// Maquette 03 : référentiel client (012-L1 → 009-L1 → 009-L2 ; 012-L2 → 024-L1 → 024-L2), socle technique, lots libres
const LOTS = [
  lot('INI-012-L1', '2027-T1', 2, 'Référentiel client'), lot('INI-012-L2', '2027-T3', 1, 'Référentiel client'),
  lot('INI-009-L1', '2027-T3', 2, 'Portail'), lot('INI-009-L2', '2028-T1', 1, 'Portail'),
  lot('INI-024-L1', '2028-T1', 1, 'Espace'), lot('INI-024-L2', '2028-T2', 1, 'Espace'),
  lot('INI-022-L1', '2027-T1', 2, 'Usine'), lot('INI-022-L2', '2027-T3', 1, 'Usine'), lot('INI-025-L1', '2027-T3', 1, 'API'), lot('INI-025-L2', '2027-T4', 1, 'API'),
  lot('INI-018-L1', '2027-T2', 2, 'Signature'), lot('INI-021-L1', '2027-T3', 2, 'Chatbot'), lot('INI-030-L1', '2028-T1', 3, 'Extranet'),
]
const LIENS = [
  lien('INI-009-L1', 'INI-012-L1'), lien('INI-009-L2', 'INI-009-L1'), lien('INI-012-L2', 'INI-012-L1'), lien('INI-024-L1', 'INI-012-L2'), lien('INI-024-L2', 'INI-024-L1'),
  lien('INI-025-L1', 'INI-022-L1'), lien('INI-025-L2', 'INI-025-L1'), lien('INI-022-L2', 'INI-022-L1'),
]

describe('chaînes de lots', () => {
  const lignes = chainesDeLots(LOTS, LIENS)
  it('une ligne = une suite de lots reliés ; une chaîne répartie sur plusieurs lignes ; les lots libres à la fin', () => {
    expect(lignes.map((l) => [l.genre, l.lots.join(' ')])).toEqual([
      ['chaine', 'INI-012-L1 INI-009-L1 INI-009-L2'],
      ['chaine', 'INI-012-L2 INI-024-L1 INI-024-L2'],
      ['chaine', 'INI-022-L1 INI-022-L2'],
      ['chaine', 'INI-025-L1 INI-025-L2'],
      ['libre', 'INI-018-L1 INI-030-L1'],
      ['libre', 'INI-021-L1'],
    ])
  })
  it('titre de la chaîne = initiative de son premier lot, initiatives de la ligne dans l’ordre, taille de la chaîne entière', () => {
    expect(lignes[0]).toMatchObject({ titre: 'Référentiel client', initiatives: ['INI-012', 'INI-009'], tailleChaine: 6, chaine: 'INI-012-L1', cle: 'INI-009-L1' })
    expect(lignes[1]).toMatchObject({ titre: 'Référentiel client', initiatives: ['INI-012', 'INI-024'], tailleChaine: 6 })
    expect(lignes[2]).toMatchObject({ titre: 'Usine', tailleChaine: 4, initiatives: ['INI-022'] })
    expect(lignes[3]).toMatchObject({ titre: 'Usine', initiatives: ['INI-025'], chaine: 'INI-022-L1' })
    expect(lignes[4]).toMatchObject({ genre: 'libre', titre: '', tailleChaine: 1, chaine: '' })
  })
  it('un lot dont le prérequis finit après son début ne continue pas la ligne (périodes qui se recouvrent)', () => {
    const l = chainesDeLots([lot('INI-001-L1', '2027-T1', 3), lot('INI-002-L1', '2027-T2', 1)], [lien('INI-002-L1', 'INI-001-L1', 'rouge')])
    expect(l.map((x) => x.lots)).toEqual([['INI-001-L1'], ['INI-002-L1']])
  })
  it('déterministe : l’ordre d’entrée ne change rien ; liens vers des lots absents, auto-liens et doublons sont ignorés', () => {
    const a = chainesDeLots(LOTS.toReversed(), LIENS.toReversed())
    expect(a).toEqual(lignes)
    const b = chainesDeLots(LOTS, [...LIENS, lien('INI-009-L1', 'INI-099-L1'), lien('INI-009-L1', 'INI-009-L1'), lien('INI-009-L1', 'INI-012-L1')])
    expect(b).toEqual(lignes)
  })
  it('aucun lot : aucune ligne ; aucun lien : tout est libre', () => {
    expect(chainesDeLots([], [])).toEqual([])
    expect(chainesDeLots(LOTS, []).every((l) => l.genre === 'libre')).toBe(true)
  })
})

describe('chaînes critiques et points de passage', () => {
  it('chaînes de deux lots ou plus, comptées une fois même sur plusieurs lignes', () => {
    expect(chainesCritiques(chainesDeLots(LOTS, LIENS)).map((c) => [c.titre, c.lots])).toEqual([['Référentiel client', 6], ['Usine', 4]])
  })
  it('point de passage : le lot visé par au moins deux autres, avec ses lots en aval ; le plus bloquant l’emporte', () => {
    expect(pointDePassage(LIENS)).toEqual({ lot: 'INI-012-L1', aval: 5 })
    expect(pointDePassage([lien('B', 'A')])).toBeNull()
    expect(pointDePassage([lien('B', 'A'), lien('C', 'A'), lien('D', 'X'), lien('E', 'X'), lien('F', 'D')])).toEqual({ lot: 'X', aval: 3 })
  })
})

describe('insights de la vue dépendances', () => {
  const entree = { lots: LOTS, liens: LIENS, lignes: chainesDeLots(LOTS, LIENS), fenetre: fenetreDe(2027), initiatives: 8, dependancesNonTenues: 0, adherencesAQualifier: 1, chevauchements: [] }
  it('bandeau : non tenues, adhérence à qualifier, lots rangés, fin du plan', () => {
    const { bandeau } = insightsDependances(entree)
    expect(bandeau.map((i) => i.code)).toEqual(['dependances_non_tenues', 'adherences_a_qualifier', 'lots_ranges', 'fin_du_plan'])
    expect(bandeau[2]?.params).toEqual({ lots: 13, lignes: 6, initiatives: 8 })
    expect(bandeau[3]?.params).toEqual({ trimestre: '2028-T3' })
  })
  it('lecture : chaînes critiques, point de passage, pic de lots en parallèle', () => {
    const { lecture } = insightsDependances(entree)
    expect(lecture.map((i) => i.code)).toEqual(['chaines_critiques', 'point_de_passage', 'lots_en_parallele'])
    expect(lecture[0]?.params).toEqual({ n: 2, chaines: ['Référentiel client', 'Usine'], tailles: ['6', '4'] })
    expect(lecture[1]?.params).toEqual({ lot: 'INI-012-L1', aval: 5 })
    expect(lecture[2]?.params).toMatchObject({ n: 6, trimestres: ['2027-T3'] })
  })
  it('sans lot : seulement le compte de dépendances non tenues', () => {
    const { bandeau, lecture } = insightsDependances({ ...entree, lots: [], liens: [], lignes: [], adherencesAQualifier: 0, dependancesNonTenues: 2 })
    expect(bandeau).toEqual([{ code: 'dependances_non_tenues', ton: 'alerte', params: { n: 2 } }])
    expect(lecture).toEqual([])
  })
})
