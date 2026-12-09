import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Matrice = {
  groupes: { enjeu: { id: string } | null; gaps: { id: string; statut: string; couverture: string; cellules: Record<string, string> }[] }[]
  initiatives: { id: string }[]
  alertes: { gapsSansInitiative: string[]; initiativesSansGap: string[]; gapsSurcharges: string[] }
}

describe('faux serveur : écran Matrice des gaps', () => {
  it('le scénario montre chaque état : trois couvertures, les deux niveaux de lien, un groupe sans enjeu et les trois alertes', async () => {
    const m = await creerFauxServeur().fetcher<Matrice>('/api/matrice-gaps')
    const gaps = m.groupes.flatMap((g) => g.gaps)
    expect(new Set(gaps.map((g) => g.couverture))).toEqual(new Set(['couvert', 'partiel', 'aucune']))
    const niveaux = new Set(gaps.flatMap((g) => Object.values(g.cellules)))
    expect(niveaux).toEqual(new Set(['reduit', 'contribue']))
    expect(m.groupes.some((g) => g.enjeu === null)).toBe(true)
    expect(m.alertes.gapsSansInitiative.length).toBeGreaterThanOrEqual(2)
    expect(m.alertes.initiativesSansGap.length).toBeGreaterThanOrEqual(1)
    expect(m.alertes.gapsSurcharges).toContain('G-01')
    // Un gap résorbé sans initiative reste visible, sans alerte
    expect(gaps.some((g) => g.statut === 'resorbe' && g.couverture === 'aucune' && !m.alertes.gapsSansInitiative.includes(g.id))).toBe(true)
  })

  it('cliquer une cellule vide puis la même cellule remplie relie puis retire le lien par la vraie commande', async () => {
    const s = creerFauxServeur()
    const lier = (action: string) => s.fetcher('/api/commandes/lierInitiative', { method: 'POST', body: { id: 'INI-008', action, lien: { type: 'vise', cible: 'G-10', niveau: 'contribue' } } })
    await lier('ajouter')
    let m = await s.fetcher<Matrice>('/api/matrice-gaps')
    expect(m.groupes.flatMap((g) => g.gaps).find((g) => g.id === 'G-10')?.cellules['INI-008']).toBe('contribue')
    await lier('retirer')
    m = await s.fetcher<Matrice>('/api/matrice-gaps')
    expect(m.groupes.flatMap((g) => g.gaps).find((g) => g.id === 'G-10')?.cellules['INI-008']).toBeUndefined()
  })
})
