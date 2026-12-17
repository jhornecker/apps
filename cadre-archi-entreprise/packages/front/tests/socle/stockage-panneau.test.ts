import { describe, expect, it } from 'vitest'
import { stockagePanneau } from '~/composables/useChat'
import { lireEtatPanneau, ecrireEtatPanneau } from '~/utils/chat'

const memoire = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }

describe('état du panneau de l\'assistant : partagé pour « ouvert », propre à l\'onglet pour la conversation', () => {
  it('un autre onglet voit « ouvert » mais pas la conversation du premier', () => {
    const partage = memoire()
    const a = stockagePanneau(partage, memoire())
    const b = stockagePanneau(partage, memoire())
    ecrireEtatPanneau(a, { ouvert: true, conversation: 'CNV-0123456789ab', sujet: 'initiative:INI-001' })
    expect(lireEtatPanneau(a)).toEqual({ ouvert: true, conversation: 'CNV-0123456789ab', sujet: 'initiative:INI-001' })
    expect(lireEtatPanneau(b)).toEqual({ ouvert: true, conversation: null })
  })
})
