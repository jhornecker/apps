import { describe, expect, it } from 'vitest'
import { transportMemoire, type AppelTransport } from './transport-memoire'

describe('transportMemoire', () => {
  it('enregistre méthode, chemin et corps, et répond selon la table', async () => {
    const t = transportMemoire({ 'a/1': { id: 1 }, 'commandes/x': (a: AppelTransport) => ({ recu: a.corps }) })
    expect(await t.lire('a/1')).toEqual({ id: 1 })
    expect(await t.ecrire('commandes/x', 'POST', { k: 2 })).toEqual({ recu: { k: 2 } })
    await t.ecrire('b', 'DELETE')
    expect(t.appels).toEqual([
      { methode: 'GET', chemin: 'a/1' },
      { methode: 'POST', chemin: 'commandes/x', corps: { k: 2 } },
      { methode: 'DELETE', chemin: 'b' },
    ])
  })
})
