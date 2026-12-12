import { describe, expect, it } from 'vitest'
import { analyser, serialiser } from '../src/format.ts'

// Annuaire partout (LLD annuaire-partout § 4) : `porteur: Inès Roux` (texte) ou `porteur: { annuaire: u-ines }`, sans migration. Données fictives.
const ENJEU = (porteur: string) => `---
id: ENJ-01
type: enjeu
statut: valide
origine: sdsi
titre: Fiabiliser la chaîne
porteur: ${porteur}
horizon: 2027
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
---
Corps
`

describe('fichier : personne désignée', () => {
  it('lit un porteur en texte libre, comme avant', () => {
    const lu = analyser(ENJEU('Inès Roux'))
    if (!lu.ok || lu.valeur.type !== 'enjeu') throw new Error('attendu')
    expect(lu.valeur.porteur).toBe('Inès Roux')
  })
  it('lit un porteur en forme annuaire', () => {
    const lu = analyser(ENJEU('\n  annuaire: u-ines'))
    if (!lu.ok || lu.valeur.type !== 'enjeu') throw new Error('attendu')
    expect(lu.valeur.porteur).toEqual({ annuaire: 'u-ines' })
  })
  it('la forme annuaire s\'écrit en YAML et se relit à l\'identique ; le texte aussi', () => {
    for (const source of ['Inès Roux', '\n  annuaire: u-ines']) {
      const lu = analyser(ENJEU(source))
      if (!lu.ok) throw new Error('attendu')
      const texte = serialiser(lu.valeur)
      if (source.includes('annuaire')) expect(texte).toMatch(/porteur:\n {2}annuaire: u-ines\n/)
      else expect(texte).toContain('porteur: Inès Roux\n')
      const relu = analyser(texte)
      expect(relu).toEqual(lu)
    }
  })
  it('refuse une forme annuaire invalide (identifiant avec espace, champ en trop)', () => {
    expect(analyser(ENJEU('\n  annuaire: u ines')).ok).toBe(false)
    expect(analyser(ENJEU('\n  annuaire: u-ines\n  nom: Inès')).ok).toBe(false)
  })
})
