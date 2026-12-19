import { describe, expect, it } from 'vitest'
import { estAcquiescement } from '../src/chat/acquiescement.ts'

// Rejeu Haiku 19/12 (A1) : seul un acquiescement seul confirme la carte ; « Oui, <consigne> » est un message ordinaire.
describe('estAcquiescement', () => {
  it.each(['oui', 'Oui', 'ok', 'vas-y', 'Oui, enregistre', 'oui !'])('« %s » confirme', (t) => expect(estAcquiescement(t)).toBe(true))
  it.each([
    'Oui, mais mets plutôt P2',
    'Oui, passe par une modification directe : urgence moyenne, et run annuel 18 000 € par an seulement',
    'oui et ajoute un tag',
    '',
  ])('« %s » ne confirme pas', (t) => expect(estAcquiescement(t)).toBe(false))
})
