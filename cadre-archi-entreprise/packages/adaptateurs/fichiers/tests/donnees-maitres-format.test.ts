import { describe, expect, it } from 'vitest'
import { DonneeMaitre } from '@cadre/domaine'
import { analyser, serialiser } from '../src/index.ts'

const donnee = DonneeMaitre.parse({
  id: 'DM-01', type: 'donnee_maitre', statut: 'active', titre: 'Client', domaine: 'Distribution', resume: '',
  creeLe: '2026-12-01', creePar: 'a.durand', modifieLe: '2026-12-01', modifiePar: 'a.durand',
  circulation: {
    elements: [{ cle: 'donnee', nom: 'Client', type: 'systeme' }, { cle: 'crm', nom: 'CRM', type: 'application', application: 'APP-001' }],
    relations: [{ de: 'crm', vers: 'donnee', libelle: 'Crée' }],
    revision: 2, maitres: ['crm'], genese: null,
  },
})

describe('donnée maître : fichier', () => {
  it('écrit en snake_case, clés vides omises, relu à l’identique', () => {
    const texte = serialiser(donnee)
    expect(texte).toContain('type: donnee_maitre')
    expect(texte).not.toContain('circulation_cible')
    expect(texte).not.toContain('resume')
    expect(texte).not.toContain('genese')
    const relu = analyser(texte)
    expect(relu.ok && relu.valeur).toEqual(donnee)
  })

  it('une cible présente est écrite sous circulation_cible', () => {
    const avecCible = DonneeMaitre.parse({ ...donnee, circulationCible: { ...donnee.circulation, revision: 0, maitres: [] } })
    const texte = serialiser(avecCible)
    expect(texte).toContain('circulation_cible:')
    const relu = analyser(texte)
    expect(relu.ok && relu.valeur).toEqual(avecCible)
  })
})
