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

  describe('masquage de tout le tableau (A9)', () => {
    const SECRETS = ['Secret', 'Jean', 'Marie', 'Paul', 'Curie', 'Dupont']
    const aucune = (m: string | null): void => {
      expect(m).not.toBeNull()
      for (const s of SECRETS) expect(m).not.toContain(s)
      expect(m).not.toMatch(/INI-\d/)
    }

    it('une rupture de largeur ne laisse rien en clair', () => {
      const m = masquerTableau('Mets à jour :\nID;Budget;Porteur\nINI-001;100 k€;Jean Dupont\nINI-002;200 k€;Marie Curie\nINI-003;300 k€\nINI-004;400 k€;Paul Secret')
      aucune(m)
      expect(m).toContain('Mets à jour')
      expect(m).toContain('[tableau collé')
    })

    it('une liste « ID : valeur » non contiguë est masquée à ses rangs réels', () => {
      const m = masquerTableau('Voici :\nINI-001 : 100 k€ Jean\n\nINI-002 : 200 k€ Marie\n\nINI-003 : 300 k€ Paul\nINI-004 : 400 k€ Secret\nMerci')
      aucune(m)
      expect(m).toContain('Voici')
      expect(m).toContain('Merci')
    })

    it('un tableau à virgules est reconnu et masqué', () => {
      aucune(masquerTableau('ID,Budget,Porteur\nINI-001,100,Jean Dupont\nINI-002,200,Marie Curie'))
    })

    it('une phrase avec des virgules reste de la prose', () => {
      expect(masquerTableau('Bonjour, voici ma demande, merci\nEt une autre, avec des virgules, ici')).toBeNull()
    })

    it('tous les blocs sont masqués, pas seulement le plus long', () => {
      const m = masquerTableau('ID;Budget\nINI-001;100 Jean\nINI-002;200 Marie\n\nEt ensuite\n\nID;Budget\nINI-003;300 Paul\nINI-004;400 Secret\nINI-005;500')
      aucune(m)
      expect(m).toContain('Et ensuite')
      expect(m?.match(/\[tableau collé/g)).toHaveLength(2)
    })
  })
})
