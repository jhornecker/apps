import { describe, expect, it } from 'vitest'
import { analyserTag, cleTag, famillesDuParc, formaterTag, lienGerable, liensGerablesDuType, transformerTags, Transformation, valeursDeFamille } from '../src/index.ts'

describe('analyse des tags (RG-TAG-01)', () => {
  it('sépare famille et valeur, espaces réduits', () => {
    expect(analyserTag('  Impact   :  finance ')).toEqual({ famille: 'Impact', valeur: 'finance', brut: 'Impact : finance' })
  })
  it('sans « : », vide d’un côté ou « : » en tête : pas de famille', () => {
    expect(analyserTag('urgent').famille).toBeNull()
    expect(analyserTag('Impact :').famille).toBeNull()
    expect(analyserTag(': finance').famille).toBeNull()
  })
  it('compare sans casse ni accents', () => {
    expect(cleTag('  Impàct ')).toBe(cleTag('impact'))
    expect(formaterTag(' Impact ', ' x ')).toBe('Impact : x')
  })
  it('lit les valeurs d’une famille dans l’ordre de saisie', () => {
    expect(valeursDeFamille(['impact : logistique', 'autre : z', 'Impact : finance'], 'IMPACT')).toEqual(['logistique', 'finance'])
  })
})

describe('familles du parc', () => {
  it('compte une fois par objet et par valeur, trié par fréquence', () => {
    const f = famillesDuParc({ 'INI-001': ['Impact : a', 'impact : A', 'Data : x'], 'INI-002': ['Impact : a', 'Impact : b'], 'INI-003': ['libre'] })
    expect(f.map((x) => [x.famille, x.nombre])).toEqual([['Impact', 2], ['Data', 1]])
    expect(f[0]?.valeurs).toEqual([{ valeur: 'a', nombre: 2 }, { valeur: 'b', nombre: 1 }])
  })
})

describe('transformation de tags', () => {
  it('renomme une famille sans doublon', () => {
    expect(transformerTags(['Impact : a', 'Impacts : a', 'x'], { type: 'renommer_famille', de: 'impact', vers: 'Impacts' })).toEqual(['Impacts : a', 'x'])
  })
  it('fusionne des valeurs', () => {
    expect(transformerTags(['Impact : a', 'Impact : b', 'Impact : c'], { type: 'fusionner_valeurs', famille: 'Impact', de: ['a', 'B'], vers: 'ab' })).toEqual(['Impact : ab', 'Impact : c'])
  })
  it('supprime une valeur', () => {
    expect(transformerTags(['Impact : a', 'Impact : b'], { type: 'supprimer_valeur', famille: 'Impact', valeur: 'A' })).toEqual(['Impact : b'])
  })
  it('rend undefined quand rien ne change', () => {
    expect(transformerTags(['Impact : a'], { type: 'renommer_famille', de: 'Autre', vers: 'X' })).toBeUndefined()
  })
  it('le schéma borne les entrées', () => {
    expect(Transformation.safeParse({ type: 'renommer_famille', de: 'a', vers: 'v'.repeat(41) }).success).toBe(false)
    expect(Transformation.safeParse({ type: 'renommer_famille', de: 'a', vers: 'b', en_trop: 1 }).success).toBe(false)
  })
})

describe('lien direct gérable', () => {
  it('une initiative gère `sert` vers un enjeu', () => {
    expect(lienGerable('initiative', 'sert', 'enjeu')).toBe(true)
    expect(lienGerable('initiative', 'sert', 'gap')).toBe(false)
    expect(liensGerablesDuType('initiative').map((l) => l.lien)).toContain('sert')
  })
})
