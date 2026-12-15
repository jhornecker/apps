import { describe, expect, it } from 'vitest'
import { attendusManquants, proposerSimule, questionsManquantes, reponsesValidees } from '../../app/utils/a-completer'

// UX-E23 : la carte « À compléter » lit les mêmes valeurs que la tuile Qualification (completude du serveur) et que la frise (score de la revue).
describe('a-completer', () => {
  it('reponsesValidees est la complétude du serveur, rien de recompté', () => {
    expect(reponsesValidees({ completude: 7 })).toBe(7)
    expect(reponsesValidees({})).toBe(0)
  })
  it('questionsManquantes liste les réponses non validées ou vides', () => {
    const q = { enjeu: { reponse: 'x', valide: true }, sponsor: { reponse: 'y', valide: false }, nature: { reponse: '  ', valide: true } }
    const m = questionsManquantes(q)
    expect(m).not.toContain('enjeu')
    expect(m).toContain('sponsor')
    expect(m).toContain('nature')
    expect(m).toHaveLength(9)
  })
  it('attendusManquants ignore les attendus fournis', () => {
    const revue = { attendus: [{ code: 'a', statut: 'fourni' }, { code: 'b', statut: 'partiel' }, { code: 'c', statut: 'non_demarre' }] } as never
    expect(attendusManquants(revue)).toEqual(['b', 'c'])
    expect(attendusManquants(undefined)).toEqual([])
  })
  it('proposerSimule cite sa source et laisse une question sur trois sans texte', () => {
    const p = proposerSimule(['enjeu', 'sponsor', 'nature'], 'Note.pdf')
    expect(p.map((x) => x.reponse === null)).toEqual([false, false, true])
    expect(p.every((x) => x.source.startsWith('Note.pdf · page '))).toBe(true)
  })
})
