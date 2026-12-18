import { describe, expect, it } from 'vitest'
import { creerApiChecklistMep } from '~/api/checklist-mep'
import { transportMemoire } from '../socle/transport-memoire'

describe('client checklist du comité de mise en production', () => {
  it('lit le modèle et envoie les deux commandes telles quelles', async () => {
    const t = transportMemoire()
    const api = creerApiChecklistMep(t)
    await api.lireChecklistMep()
    await api.modifierChecklistMep({ points: [] })
    await api.reinitialiserChecklistMep()
    expect(t.appels).toEqual([
      { methode: 'GET', chemin: 'settings/production-checklist' },
      { methode: 'POST', chemin: 'commandes/modifierChecklistMep', corps: { points: [] } },
      { methode: 'POST', chemin: 'commandes/reinitialiserChecklistMep', corps: {} },
    ])
  })
})
