import { describe, expect, it } from 'vitest'
import { cleNom, masquerTableau, motifCellule, nombreDepuisTexte, tableauDepuisTexte, uniteEntete } from '../src/chat/tableau/texte.ts'
import { lireEuros, porteSonUnite } from '../src/chat/tableau/valeurs.ts'

describe('tableau : fonctions pures (UX-E13-L5)', () => {
  it('cleNom ignore casse, accents et ponctuation', () => {
    expect(cleNom('  Projet  DÉMO-1 ')).toBe(cleNom('projet demo 1'))
  })

  it('motifCellule reconnaît les motifs personnels, jamais envoyés', () => {
    expect(motifCellule('jean.dupont@exemple.fr')).toBe('courriel')
    expect(motifCellule('FR7630006000011234567890189')).toBe('iban')
    expect(motifCellule('2024-03-15')).not.toBe('courriel')
    expect(motifCellule(null)).toBeNull()
  })

  it('uniteEntete lit l unité portée par l en-tête', () => {
    expect(uniteEntete('Budget (k€)')).toBe('milliers_euros')
    expect(uniteEntete('Nom')).toBeNull()
  })

  it('nombreDepuisTexte et lireEuros', () => {
    expect(nombreDepuisTexte('1 234,5')).toBe(1234.5)
    expect(lireEuros(12, 'milliers_euros')).toBe(12_000)
    expect(lireEuros('1,5 M€', null)).toBe(1_500_000)
    expect(porteSonUnite('12 k€')).toBe(true)
    expect(porteSonUnite(12)).toBe(false)
  })

  it('un tableau collé est lu puis masqué', () => {
    const texte = 'Voici :\nID\tBudget\nPRJ-1\t10\nPRJ-2\t20\nPRJ-3\t30\nmerci'
    const t = tableauDepuisTexte(texte)
    expect(t).not.toBeNull()
    const m = masquerTableau(texte)
    expect(m).toContain('[tableau collé')
    expect(m).not.toContain('PRJ-2')
    expect(masquerTableau('bonjour')).toBeNull()
  })
})
