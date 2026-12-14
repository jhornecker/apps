import { describe, expect, it } from 'vitest'
import { creerApiRapprochement } from '~/api/rapprochement'
import { transportMemoire } from '../socle/transport-memoire'

describe('client rapprochement', () => {
  it('lit les idées proches, le rapprochement d’une idée et les doublons sur les bons chemins', async () => {
    const t = transportMemoire()
    const api = creerApiRapprochement(t)
    await api.ideesProchesDuTexte({ titre: 'Prévoir les ruptures', enjeux: ['ENJ-01', 'ENJ-02'] })
    await api.ideesProchesDuTexte({ titre: 'x', enjeux: [] })
    await api.rapprochementIdee({ id: 'IDE-007' })
    await api.doublonsInitiatives()
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET ideas/similar?titre=Pr%C3%A9voir+les+ruptures&enjeux=ENJ-01%2CENJ-02',
      'GET ideas/similar?titre=x',
      'GET ideas/IDE-007/similar',
      'GET initiatives/duplicates',
    ])
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/fusionnerInitiatives': { gardee: 'INI-020', absorbee: 'INI-021', decision: 'DEC-1', lotsNonRepris: [], dependancesVersAbsorbee: [] } })
    const api = creerApiRapprochement(t)
    await api.separerIdees({ a: 'IDE-001', b: 'IDE-002' })
    await api.lierIdees({ a: 'IDE-001', b: 'IDE-002' })
    await api.fusionnerIdees({ gardee: 'IDE-001', absorbee: 'IDE-002' })
    await api.annulerFusionIdee({ id: 'IDE-002' })
    await api.separerInitiatives({ a: 'INI-020', b: 'INI-021' })
    await api.lierInitiatives({ a: 'INI-020', b: 'INI-021' })
    expect(await api.fusionnerInitiatives({ gardee: 'INI-020', absorbee: 'INI-021', budgetDe: 'gardee', datesDe: 'absorbee' })).toMatchObject({ decision: 'DEC-1' })
    await api.annulerFusionInitiative({ id: 'INI-021' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'POST commandes/separerIdees', 'POST commandes/lierIdees', 'POST commandes/fusionnerIdees', 'POST commandes/annulerFusionIdee',
      'POST commandes/separerInitiatives', 'POST commandes/lierInitiatives', 'POST commandes/fusionnerInitiatives', 'POST commandes/annulerFusionInitiative',
    ])
    expect(t.appels[6]?.corps).toEqual({ gardee: 'INI-020', absorbee: 'INI-021', budgetDe: 'gardee', datesDe: 'absorbee' })
  })
})
