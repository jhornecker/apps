import { describe, expect, it } from 'vitest'
import { comptesStructure, DonneeMaitre, erreursStructure, sansDonneeMaitreVide, Structure, structureNettoyee } from '../src/index.ts'
import { DONNEE_MAITRE } from './fixtures/exemples.ts'

const vo = (cle: string, nom: string) => ({ cle, nom, cardinalite: 'un' as const, attributs: [] })

describe('structure d’une donnée maître', () => {
  it('une donnée sans structure se lit avec une structure vide, omise du fichier', () => {
    const d = DonneeMaitre.parse(DONNEE_MAITRE)
    expect(d.structure).toEqual({ revision: 0, attributs: [], valueObjects: [], references: [] })
    expect(sansDonneeMaitreVide({ ...d })).not.toHaveProperty('structure')
  })

  it('une structure renseignée est gardée dans le fichier', () => {
    const d = DonneeMaitre.parse({ ...DONNEE_MAITRE, structure: { revision: 1, attributs: ['Statut'], valueObjects: [], references: [] } })
    expect(sansDonneeMaitreVide({ ...d })).toHaveProperty('structure')
  })

  it('refuse les bornes dépassées et les clés ou références invalides', () => {
    expect(Structure.safeParse({ attributs: Array.from({ length: 31 }, (_, i) => `a${i}`) }).success).toBe(false)
    expect(Structure.safeParse({ valueObjects: [vo('Bad Cle', 'X')] }).success).toBe(false)
    expect(Structure.safeParse({ references: ['Client'] }).success).toBe(false)
    expect(Structure.safeParse({ valueObjects: [{ ...vo('a', 'A'), cardinalite: 'plusieurs' }] }).success).toBe(false)
  })

  it('détecte clé et nom dupliqués (sans casse ni accents) et la référence à soi', () => {
    const e = erreursStructure({ valueObjects: [vo('a', 'Adresse'), vo('a', 'Autre'), vo('b', 'ADRESSE')], references: [DonneeMaitre.parse(DONNEE_MAITRE).id] }, DonneeMaitre.parse(DONNEE_MAITRE).id)
    expect(e).toEqual(['cle_dupliquee', 'nom_duplique', 'reference_a_soi'])
    expect(erreursStructure({ valueObjects: [vo('a', 'A')], references: [] }, 'DM-01')).toEqual([])
  })

  it('retire les doublons sans refuser, compte les éléments', () => {
    const s = structureNettoyee({ attributs: ['a', 'a', 'b'], valueObjects: [{ ...vo('x', 'X'), attributs: ['p', 'p'] }], references: ['DM-02', 'DM-02'] as never })
    expect(s.attributs).toEqual(['a', 'b'])
    expect(s.valueObjects[0]?.attributs).toEqual(['p'])
    expect(s.references).toEqual(['DM-02'])
    expect(comptesStructure(s)).toEqual({ attributs: 2, valueObjects: 1, references: 1 })
  })
})
