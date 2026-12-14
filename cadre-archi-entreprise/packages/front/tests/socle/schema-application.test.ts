import { describe, expect, it } from 'vitest'
import { completerSchema, dispositionDepuisContenu, enregistrerSchemaApplication, fluxAbsents, fluxDuReferentiel, lireSchemaApplication, vueDeApplication } from '~/utils/schema-application'
import type { DispositionApi } from '~/utils/schemas'

const boite = (cle: string, x: number) => ({ cle, nom: cle, type: 'application', description: '', application: null, technologies: '', x, y: 40 })
const lien = (de: string, vers: string, libelle: string) => ({ de, vers, libelle, technologie: '', mode: null, x1: 0, y1: 0, x2: 0, y2: 0, via: null, lx: 0, ly: 0 })
const noeud = (cle: string, x: number) => ({ ...boite(cle, x), interne: true, l: 190, h: 88 })
const calcule = (liens: ReturnType<typeof lien>[]): DispositionApi => ({ largeur: 900, hauteur: 300, noeuds: [noeud('a', 40), noeud('b', 300), noeud('c', 560)], perimetre: null, liens })

describe('schéma d\'une application (SIMULÉ)', () => {
  it('au premier clic, l\'éditeur part du schéma calculé', () => {
    const v = vueDeApplication('c2', 'Portail', calcule([lien('a', 'b', 'x')]), undefined, 'référentiel', '2026-12-14T10:00:00.000Z')
    expect(v.source.elements.map((e) => [e.cle, e.x])).toEqual([['a', 40], ['b', 300], ['c', 560]])
    expect(v.source.relations).toHaveLength(1)
    expect(v.cible).toBeNull()
    expect(v.revision).toBe(0)
  })
  it('l\'enregistrement devient le schéma, avec version et auteur', () => {
    const c = calcule([lien('a', 'b', 'x')])
    enregistrerSchemaApplication('APP-T1', 'c2', { elements: [boite('a', 100)], relations: [] }, fluxDuReferentiel(c), 'Durand')
    const e = lireSchemaApplication('APP-T1', 'c2')
    expect(e).toMatchObject({ revision: 1, par: 'Durand' })
    const v = vueDeApplication('c2', 'Portail', c, e, 'référentiel', 'x')
    expect(v.derniereVersion.origine).toBe('manuel')
    expect(v.source.elements).toHaveLength(1)
    expect(dispositionDepuisContenu('c2', (e as NonNullable<typeof e>).contenu).noeuds[0]?.x).toBe(100)
  })
  it('un flux retiré à la main n\'est pas redemandé, un flux apparu ensuite est absent puis ajouté au clic', () => {
    const avant = calcule([lien('a', 'b', 'x')])
    enregistrerSchemaApplication('APP-T2', 'c1', { elements: [boite('a', 40), boite('b', 300)], relations: [] }, fluxDuReferentiel(avant), 'Durand')
    expect(fluxAbsents(avant, lireSchemaApplication('APP-T2', 'c1'))).toEqual([])
    const apres = calcule([lien('a', 'b', 'x'), lien('b', 'c', 'y')])
    const e = lireSchemaApplication('APP-T2', 'c1') as NonNullable<ReturnType<typeof lireSchemaApplication>>
    expect(fluxAbsents(apres, e).map((r) => r.libelle)).toEqual(['y'])
    const complet = completerSchema(apres, e)
    expect(complet.relations.map((r) => r.libelle)).toEqual(['y'])
    expect(complet.elements.map((x) => x.cle)).toEqual(['a', 'b', 'c'])
    enregistrerSchemaApplication('APP-T2', 'c1', complet, fluxDuReferentiel(apres), 'Durand')
    expect(fluxAbsents(apres, lireSchemaApplication('APP-T2', 'c1'))).toEqual([])
  })
})
