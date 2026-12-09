import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

describe('écrans Budget, Arbitrage, Import et Santé : le jeu fictif les remplit, joué par les vraies commandes ou préparé (exceptions maquette)', () => {
  it('Budget et Arbitrage : une campagne annuelle ouverte, des initiatives retenues, un cliché', async () => {
    const s = creerFauxServeur()
    const campagnes = (await s.fetcher('/api/budget/exercices/EXE-2027/campagnes')) as { campagnes?: { id: string }[] } | { id: string }[]
    const liste = Array.isArray(campagnes) ? campagnes : (campagnes.campagnes ?? [])
    expect(liste.map((c) => c.id)).toContain('EXE-2027-A')
    const grille = (await s.fetcher('/api/budget/campagnes/EXE-2027-A/grille')) as { sansBudget: unknown[] }
    expect(Array.isArray(grille.sansBudget)).toBe(true)
    expect(JSON.stringify(await s.fetcher('/api/budget/exercices/EXE-2027/snapshots'))).toContain('comité DSI')
  })

  it('Import : deux lots préparés, un du gabarit et un de l\'assistant (données préparées, pas de lecteur dans le navigateur)', async () => {
    const s = creerFauxServeur()
    const lots = (await s.fetcher('/api/import/lots')) as { id: string; aRevoir: number }[]
    expect(lots.map((l) => l.id).toSorted()).toEqual(['IMP-2026-001', 'IMP-2026-002'])
    expect(lots.every((l) => l.aRevoir > 0)).toBe(true)
  })

  it('Santé : des mesures fictives et une alerte de rendu (données préparées, pas de collecteur dans le navigateur)', async () => {
    const s = creerFauxServeur()
    const v = (await s.fetcher('/api/observabilite/sante')) as { statut: string; alertes: { code: string }[]; observations: { requetes: { total: number } } }
    expect(v.observations.requetes.total).toBeGreaterThan(50)
    expect(v.alertes.map((a) => a.code)).toContain('rendu_en_echec')
  })
})
