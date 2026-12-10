import { describe, expect, it } from 'vitest'
import { analyserTag, doublonsProbables, famillesDuParc, formaterTag, suggererTags, transformerTags, valeursDeFamille } from '~/utils/tags'
import { versCsv } from '~/utils/export-tableau'

const parc = { 'INI-1': ['Impact : logistique', 'Impact : finance', 'Nature : obligatoire'], 'INI-2': ['impact : logistique', 'api'], 'INI-3': ['Programme : Socle'] }

describe('tags « famille : valeur »', () => {
  it('analyse un tag, avec ou sans famille', () => {
    expect(analyserTag('Impact :  logistique ')).toEqual({ famille: 'Impact', valeur: 'logistique', brut: 'Impact : logistique' })
    expect(analyserTag('api')).toEqual({ famille: null, valeur: 'api', brut: 'api' })
    expect(analyserTag('Impact :')).toMatchObject({ famille: null })
    expect(formaterTag(' Impact', 'x ')).toBe('Impact : x')
  })
  it('range le parc par famille sans casse ni accents, compte les initiatives', () => {
    const f = famillesDuParc(parc)
    expect(f.map((x) => x.famille)).toEqual(['Impact', 'Nature', 'Programme'])
    expect(f[0]?.valeurs).toEqual([{ valeur: 'logistique', nombre: 2 }, { valeur: 'finance', nombre: 1 }])
    expect(f[0]?.nombre).toBe(2)
  })
  it('lit les valeurs d\'une famille pour un objet', () => {
    expect(valeursDeFamille(['Impact : logistique', 'impact : finance', 'Nature : x'], 'Impact')).toEqual(['logistique', 'finance'])
  })
  it('propose les valeurs existantes puis la création, sans reproposer un tag déjà posé', () => {
    const s = suggererTags('Impact : lo', parc, [])
    expect(s.map((x) => [x.brut, x.creation])).toEqual([['Impact : logistique', false], ['Impact : lo', true]])
    expect(suggererTags('Impact : lo', parc, ['Impact : logistique']).map((x) => x.brut)).toEqual(['Impact : lo'])
    expect(suggererTags('log', parc, []).map((x) => x.brut)).toContain('Impact : logistique')
    expect(suggererTags('  ', parc, [])).toEqual([])
    expect(suggererTags('Impact : logistique', parc, []).some((x) => x.creation)).toBe(false)
  })
  it('renomme une famille, fusionne des valeurs et supprime une valeur, sans doublon', () => {
    expect(transformerTags(['Impact : a', 'Nature : b'], { type: 'renommer_famille', de: 'impact', vers: 'Effet' })).toEqual(['Effet : a', 'Nature : b'])
    expect(transformerTags(['Programme : Omnicanal', 'Programme : Omnicanal 2027', 'x'], { type: 'fusionner_valeurs', famille: 'Programme', de: ['Omnicanal', 'Omnicanal 2027'], vers: 'Omnicanal' })).toEqual(['Programme : Omnicanal', 'x'])
    expect(transformerTags(['Impact : a'], { type: 'supprimer_valeur', famille: 'Impact', valeur: 'a' })).toEqual([])
    expect(transformerTags(['Nature : b'], { type: 'renommer_famille', de: 'Impact', vers: 'Effet' })).toBeUndefined()
  })
})

describe('doublons de familles', () => {
  it('repère une faute de frappe sur une famille peu utilisée', () => {
    const f = famillesDuParc({ 'INI-1': ['Programme : a'], 'INI-2': ['Programme : b'], 'INI-3': ['Programmme : c'] })
    expect([...doublonsProbables(f).entries()]).toEqual([['Programmme', 'Programme']])
    expect(doublonsProbables(famillesDuParc(parc)).size).toBe(0)
  })
})

describe('export du tableau en CSV', () => {
  it('écrit une ligne d\'en-tête et une ligne par ligne, échappe les guillemets et neutralise les formules', () => {
    const csv = versCsv([{ cle: 'a', libelle: 'ID' }, { cle: 'b', libelle: 'Titre' }], [{ a: 'INI-1', b: 'Un "titre"; long' }, { a: 'INI-2', b: '=SOMME(A1)' }])
    expect(csv).toBe('\uFEFFID;Titre\r\nINI-1;"Un ""titre""; long"\r\nINI-2;\'=SOMME(A1)\r\n')
  })
})
