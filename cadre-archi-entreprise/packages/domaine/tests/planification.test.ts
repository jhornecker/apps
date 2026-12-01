import { describe, expect, it } from 'vitest'
import {
  anneeDeDepart, chevauchements, fenetreDe, insightsSimplifies, nombreDeLignes, occupationParTrimestre, rangerBlocs, retardCumule,
  type Trimestre, type UnitePlacee,
} from '../src/index.ts'

const t = (x: string): Trimestre => x as Trimestre
const bloc = (cle: string, debut: string, duree: number) => ({ cle, debut: t(debut), duree })
const unite = (cle: string, debut: string, duree: number, souhaite: string | null = null): UnitePlacee => ({ cle, debut: t(debut), duree, souhaite: souhaite === null ? null : t(souhaite) })

describe('fenêtre de 24 mois', () => {
  it('huit trimestres de janvier de l’année de départ à décembre de la suivante', () => {
    const f = fenetreDe(2027)
    expect(f.trimestres).toHaveLength(8)
    expect(f.trimestres[0]).toBe('2027-T1')
    expect(f.trimestres[7]).toBe('2028-T4')
  })
  it('année de départ : celle du premier trimestre placé, à défaut l’année du jour', () => {
    expect(anneeDeDepart([t('2028-T2'), t('2027-T4')], '2026-11-30')).toBe(2027)
    expect(anneeDeDepart([], '2026-11-30')).toBe(2026)
  })
})

describe('rangement automatique', () => {
  it('place les blocs qui se chevauchent sur des lignes distinctes et réutilise une ligne libérée', () => {
    const lignes = rangerBlocs([bloc('A', '2027-T1', 2), bloc('B', '2027-T2', 2), bloc('C', '2027-T3', 1), bloc('D', '2027-T1', 1)])
    expect(lignes.get('A')).toBe(0)
    expect(lignes.get('D')).toBe(1)
    expect(lignes.get('B')).toBe(1)
    expect(lignes.get('C')).toBe(0)
    expect(nombreDeLignes(lignes)).toBe(2)
  })
  it('est déterministe : l’ordre d’entrée ne change pas le résultat, un trimestre de fin bloque le début identique', () => {
    const blocs = [bloc('B', '2027-T1', 1), bloc('A', '2027-T1', 1), bloc('C', '2027-T1', 1)]
    const a = rangerBlocs(blocs)
    const b = rangerBlocs(blocs.toReversed())
    expect([...a.entries()].sort()).toEqual([...b.entries()].sort())
    expect(nombreDeLignes(a)).toBe(3)
    expect(nombreDeLignes(rangerBlocs([bloc('X', '2027-T1', 1), bloc('Y', '2027-T2', 1)]))).toBe(1)
    expect(nombreDeLignes(rangerBlocs([]))).toBe(0)
  })
  it('le nombre de lignes est la plus grande pile de blocs simultanés', () => {
    const blocs = [bloc('A', '2027-T1', 4), bloc('B', '2027-T2', 1), bloc('C', '2027-T2', 2), bloc('D', '2027-T4', 1), bloc('E', '2028-T1', 1)]
    expect(nombreDeLignes(rangerBlocs(blocs))).toBe(3)
  })
})

describe('occupation par trimestre', () => {
  it('compte les blocs en cours et les mises en production (fin du bloc)', () => {
    const o = occupationParTrimestre([bloc('A', '2027-T1', 2), bloc('B', '2027-T2', 1)], fenetreDe(2027))
    expect(o.enParallele).toEqual([1, 2, 0, 0, 0, 0, 0, 0])
    expect(o.livraisons).toEqual([0, 2, 0, 0, 0, 0, 0, 0])
  })
  it('un bloc qui déborde de la fenêtre compte dans les trimestres visibles seulement', () => {
    const o = occupationParTrimestre([bloc('A', '2026-T4', 3)], fenetreDe(2027))
    expect(o.enParallele.slice(0, 3)).toEqual([1, 1, 0])
    expect(o.livraisons.every((n) => n === 0)).toBe(false)
  })
})

describe('retard cumulé', () => {
  it('somme les écarts positifs face au souhaité, ignore l’avance et l’absence de date souhaitée', () => {
    const r = retardCumule([unite('A', '2027-T3', 1, '2027-T1'), unite('B', '2027-T1', 1, '2027-T3'), unite('C', '2028-T1', 1), unite('D', '2027-T2', 1, '2027-T1')])
    expect(r).toEqual({ trimestres: 3, initiatives: 2 })
  })
})

describe('chevauchement des adhérences', () => {
  const unites = [unite('INI-009', '2027-T3', 3), unite('INI-030', '2028-T1', 2), unite('INI-012', '2027-T1', 1)]
  it('premier trimestre commun ; ignore les paires dont une initiative n’est pas placée ou dont les périodes ne se touchent pas', () => {
    const r = chevauchements(
      [{ a: 'INI-009', b: 'INI-030', elements: ['APP-001'] }, { a: 'INI-009', b: 'INI-012', elements: [] }, { a: 'INI-009', b: 'INI-099', elements: [] }],
      unites,
    )
    expect(r).toEqual([{ a: 'INI-009', b: 'INI-030', trimestre: '2028-T1', elements: ['APP-001'] }])
  })
})

describe('insights de la vue simplifiée', () => {
  const entree = {
    unites: [unite('INI-012', '2027-T1', 2, '2027-T1'), unite('INI-009', '2027-T3', 3, '2027-T1'), unite('INI-030', '2028-T1', 3)],
    total: 5, fenetre: fenetreDe(2027), dependancesNonTenues: 0, adherencesAQualifier: 1,
    chevauchements: [{ a: 'INI-009', b: 'INI-030', trimestre: t('2028-T1'), elements: ['APP-001'] }],
  }
  it('bandeau : placées, dépendances, retard, adhérences, fin du plan', () => {
    const { bandeau } = insightsSimplifies(entree)
    expect(bandeau.map((i) => i.code)).toEqual(['placees', 'dependances_non_tenues', 'retard_cumule', 'adherences_a_qualifier', 'adherence_chevauchement', 'fin_du_plan'])
    expect(bandeau[0]?.params).toEqual({ placees: 3, total: 5 })
    expect(bandeau[1]).toMatchObject({ ton: 'ok', params: { n: 0 } })
    expect(bandeau[2]?.params).toEqual({ trimestres: 2, initiatives: 1 })
    expect(bandeau[5]?.params).toEqual({ trimestre: '2028-T3' })
  })
  it('une dépendance non tenue passe le ton à alerte', () => {
    expect(insightsSimplifies({ ...entree, dependancesNonTenues: 2 }).bandeau[1]).toMatchObject({ ton: 'alerte', params: { n: 2 } })
  })
  it('lecture : pic en parallèle, pic de livraisons, trou, adhérence', () => {
    const { lecture } = insightsSimplifies(entree)
    expect(lecture.map((i) => i.code)).toEqual(['pic_parallele', 'pic_livraisons', 'adherence_chevauchement'])
    expect(lecture[0]?.params).toEqual({ n: 2, trimestres: ['2028-T1'] })
    const avecTrou = insightsSimplifies({ ...entree, unites: [unite('A', '2027-T1', 1), unite('B', '2027-T4', 1)], chevauchements: [] }).lecture
    expect(avecTrou.find((i) => i.code === 'trou')?.params).toEqual({ trimestre: '2027-T2' })
  })
  it('sans bloc posé : aucun pic, aucune fin de plan, aucun retard sans date souhaitée', () => {
    const { bandeau, lecture } = insightsSimplifies({ ...entree, unites: [], chevauchements: [], adherencesAQualifier: 0, total: 4 })
    expect(bandeau.map((i) => i.code)).toEqual(['placees', 'dependances_non_tenues'])
    expect(lecture).toEqual([])
  })
})
