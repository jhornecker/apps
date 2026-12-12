import { describe, expect, it } from 'vitest'
import { creerApiFlash } from '~/api/flash'
import { transportMemoire } from '../socle/transport-memoire'

describe('client flash', () => {
  it('lit le flash par profil et le flash des pastilles, et note la visite', async () => {
    const t = transportMemoire()
    const api = creerApiFlash(t)
    await api.lireFlashProfil()
    await api.lireFlash()
    await api.noterVisiteFlash()
    expect(t.appels).toEqual([
      { methode: 'GET', chemin: 'flash-profil' },
      { methode: 'GET', chemin: 'flash' },
      { methode: 'POST', chemin: 'flash-profil/visite', corps: {} },
    ])
  })
})
