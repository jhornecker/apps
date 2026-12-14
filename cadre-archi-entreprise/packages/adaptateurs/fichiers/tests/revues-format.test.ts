import { describe, expect, it } from 'vitest'
import { Initiative, type Objet } from '@cadre/domaine'
import { analyser, serialiser } from '../src/format.ts'

// UX-E21-R2b : l'initiative gagne `revues` et `compteurRevues`, omis du fichier tant que vides (aucune migration).

const initiative = (surcharge: Record<string, unknown> = {}): Objet =>
  Initiative.parse({
    id: 'INI-001', type: 'initiative', statut: 'brouillon', categorie: 'evolution', titre: 'Initiative fictive', creeLe: '2027-01-02', creePar: 'a.durand', modifieLe: '2027-01-02', modifiePar: 'a.durand',
    ...surcharge,
  })

describe('fichier d\'initiative : revues', () => {
  it('une initiative sans revue s\'écrit sans clé de revue et se relit à l\'identique', () => {
    const texte = serialiser(initiative())
    expect(texte).not.toContain('revues')
    expect(texte).not.toContain('compteur_revues')
    const lu = analyser(texte)
    expect(lu.ok && serialiser(lu.valeur)).toBe(texte)
  })
  it('une revue posée fait l\'aller-retour du fichier', () => {
    const o = initiative({ compteurRevues: 1, revues: [{ id: 'INI-001-E1', type: 'b', perimetre: { portee: 'initiative' }, creeLe: '2027-01-05', creePar: 'a.durand', budgetPropose: { avantVu: { montant: 1000, dureeTrimestres: 2 }, ecart: { montant: 500, dureeTrimestres: 1 } } }] })
    const texte = serialiser(o)
    expect(texte).toContain('compteur_revues: 1')
    const lu = analyser(texte)
    expect(lu.ok && lu.valeur).toEqual(o)
  })
})
