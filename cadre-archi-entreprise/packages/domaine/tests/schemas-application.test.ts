import { describe, expect, it } from 'vitest'
import { empreinteFlux, empreintesFlux, fluxAbsents, type ContenuSchema } from '../src/index.ts'

// UX-E22-F08 : flux du référentiel absents du schéma propre à une application (LLD editeur-graphe-c1c2 § 2.10).

const boite = (cle: string, nom: string) => ({ cle, nom, type: 'composant' as const, description: '', application: null, technologies: '', x: null, y: null })
const flux = (de: string, vers: string, libelle: string) => ({ de, vers, libelle, technologie: '', mode: null })
const referentiel: ContenuSchema = { elements: [boite('a', 'A'), boite('b', 'B'), boite('c', 'C')], relations: [flux('a', 'b', 'Lit'), flux('b', 'c', 'Notifie'), flux('b', 'c', 'Notifie')] }

describe('flux absents', () => {
  it('empreinte : départ, arrivée et libellé normalisé (casse, espaces)', () => {
    expect(empreinteFlux(flux('a', 'b', '  Lit  les   données '))).toBe(empreinteFlux(flux('a', 'b', 'lit les données')))
    expect(empreintesFlux(referentiel)).toEqual(['a>b>lit', 'b>c>notifie'])
    expect(empreintesFlux(null)).toEqual([])
  })
  it('un flux connu à la dernière écriture n\'est jamais redemandé ; un flux apparu ensuite est nommé une fois', () => {
    expect(fluxAbsents(referentiel, { relations: [], fluxReferentiel: ['a>b>lit'] })).toEqual([{ de: 'b', vers: 'c', deNom: 'B', versNom: 'C', libelle: 'Notifie', technologie: '', mode: null }])
    expect(fluxAbsents(referentiel, { relations: [flux('b', 'c', 'NOTIFIE')], fluxReferentiel: ['a>b>lit'] })).toEqual([])
    expect(fluxAbsents(null, { relations: [] })).toEqual([])
  })
})
