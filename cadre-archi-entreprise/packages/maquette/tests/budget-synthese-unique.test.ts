import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

/** Une seule synthèse budgétaire : le bandeau de l'arbitrage et le récapitulatif lisent les mêmes chiffres, calculés une fois par le serveur. */
type Chiffres = { disponible: number | null; arbitre: number; ecart: { etat: string; depassement: number }; portefeuilles: { portefeuille: string; arbitre: number; enveloppe: number | null; ecart: { etat: string; depassement: number } }[]; portefeuillesEnDepassement: number }
type Syntheses = { budget: Chiffres; campagnes: { campagne: string }[] }
type Bandeau = { bandeau: { ventilation: { retenus: { total: number }; reste: { etat: string | null; total: number | null } } } }

describe('synthèse budgétaire unique', () => {
  it('le bandeau « Retenus / Reste ou Dépassement » est la synthèse budgétaire, arrondie au millier', async () => {
    const s = creerFauxServeur()
    const lu = await s.fetcher<{ exercices: { id: string }[] }>('/api/budget/exercices')
    const exercice = lu.exercices[0]?.id ?? ''
    const syn = await s.fetcher<Syntheses>(`/api/budget/exercices/${exercice}/syntheses-campagnes`)
    const annuelle = syn.campagnes[0]?.campagne ?? ''
    const { bandeau } = await s.fetcher<Bandeau>(`/api/budget/campagnes/${annuelle}/synthese`)
    const v = bandeau.ventilation
    const k = (n: number): number => Math.round(n / 1000) * 1000
    expect(v.retenus.total).toBe(k(syn.budget.arbitre))
    expect(v.reste.etat).toBe(syn.budget.ecart.etat === 'depasse' ? 'depasse' : 'dedans')
    expect(v.reste.total).toBe(Math.abs(k(syn.budget.disponible ?? 0) - k(syn.budget.arbitre)))
  })

  it('le total est la somme des portefeuilles et le décompte des dépassements vient du même écart', async () => {
    const s = creerFauxServeur()
    const exercice = (await s.fetcher<{ exercices: { id: string }[] }>('/api/budget/exercices')).exercices[0]?.id ?? ''
    const { budget } = await s.fetcher<Syntheses>(`/api/budget/exercices/${exercice}/syntheses-campagnes`)
    expect(budget.portefeuilles.reduce((t, p) => t + p.arbitre, 0)).toBeLessThanOrEqual(budget.arbitre)
    expect(budget.portefeuillesEnDepassement).toBe(budget.portefeuilles.filter((p) => p.ecart.etat === 'depasse').length)
    for (const p of budget.portefeuilles) expect(p.ecart.etat === 'depasse').toBe(p.enveloppe !== null && p.arbitre > p.enveloppe)
  })

  it('un seul compteur de non retenues : la Roadmap (masquées), l\'arbitrage et la synthèse disent le même nombre (A15)', async () => {
    const s = creerFauxServeur()
    const exercice = (await s.fetcher<{ exercices: { id: string }[] }>('/api/budget/exercices')).exercices[0]?.id ?? ''
    const syn = await s.fetcher<Syntheses & { budget: { nonRetenues: number } }>(`/api/budget/exercices/${exercice}/syntheses-campagnes`)
    const annuelle = syn.campagnes[0]?.campagne ?? ''
    const { bandeau } = await s.fetcher<{ bandeau: { ventilation: { nonRetenues: { nombre: number } } } }>(`/api/budget/campagnes/${annuelle}/synthese`)
    const vues = await s.fetcher<{ budget: { nonRetenuesMasquees: number } }>(`/api/roadmap/vues?exercice=${exercice}`)
    expect(bandeau.ventilation.nonRetenues.nombre).toBe(syn.budget.nonRetenues)
    expect(vues.budget.nonRetenuesMasquees).toBe(syn.budget.nonRetenues)
  })
})
