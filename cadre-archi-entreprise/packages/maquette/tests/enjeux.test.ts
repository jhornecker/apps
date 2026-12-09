import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'
import type { ArbreEnjeuxApi } from '../src/enjeux-okr.ts'

describe('faux serveur : écran Enjeux en OKR (hiérarchie simulée, enjeux et gaps réels)', () => {
  it('range neuf enjeux opérationnels sous trois enjeux stratégiques, avec leurs résultats clés et le vrai nombre de gaps', async () => {
    const a = await creerFauxServeur().fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    expect(a.strategiques.map((s) => s.code)).toEqual(['S1', 'S2', 'S3'])
    expect(a.strategiques.flatMap((s) => s.operationnels)).toHaveLength(9)
    expect(a.maxStrategiques).toBe(4)
    const o = a.strategiques.flatMap((s) => s.operationnels)
    expect(new Set(o.flatMap((e) => e.resultatsCles.map((r) => r.mode)))).toEqual(new Set(['calcule', 'saisi', 'jalon']))
    expect(o.find((e) => e.code === 'O2.1')?.resultatsCles).toHaveLength(2)
    expect(o.find((e) => e.code === 'O2.3')).toMatchObject({ statut: 'propose', nbGaps: 0 })
    expect(o.find((e) => e.code === 'O3.3')?.nbGaps).toBe(2)
  })

  it('garde les dix enjeux du jeu d\'origine « non rattachés »', async () => {
    const a = await creerFauxServeur().fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    expect(a.nonRattaches).toHaveLength(10)
  })

  it('« + » crée un vrai enjeu sous l\'enjeu stratégique choisi ; un titre vide est refusé, un lecteur aussi', async () => {
    const s = creerFauxServeur()
    const r = await s.fetcher<{ id: string; code: string }>('/api/enjeux/operationnel', { method: 'POST', body: { strategique: 'S3', titre: 'Réduire les ruptures en rayon' } })
    expect(r.code).toBe('O3.4')
    const a = await s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    expect(a.strategiques[2]?.operationnels.map((o) => o.id)).toContain(r.id)
    await expect(s.fetcher('/api/enjeux/operationnel', { method: 'POST', body: { strategique: 'S3', titre: '  ' } })).rejects.toMatchObject({ statusCode: 400 })
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/enjeux/operationnel', { method: 'POST', body: { strategique: 'S3', titre: 'X' } })).rejects.toMatchObject({ statusCode: 403 })
  })

  it('« + gap » depuis un résultat clé crée un vrai gap rattaché à l\'enjeu (état actuel et cible repris de l\'OKR)', async () => {
    const s = creerFauxServeur()
    const a = await s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    const o = a.strategiques[1]?.operationnels[0]
    expect(o?.code).toBe('O2.1')
    await s.fetcher('/api/commandes/creerGap', { method: 'POST', body: { titre: 'Stock web décalé', priorite: 'haute', etatActuel: 'Précision du stock magasin : 91 %', etatCible: 'Précision du stock magasin : 97 %', enjeu: o?.id } })
    const b = await s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    expect(b.strategiques[1]?.operationnels[0]?.nbGaps).toBe((o?.nbGaps ?? 0) + 1)
  })
})
