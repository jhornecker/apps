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

  it('crée un enjeu stratégique (4 au maximum), puis un enjeu opérationnel dessous', async () => {
    const s = creerFauxServeur()
    await expect(s.fetcher('/api/enjeux/strategique', { method: 'POST', body: { titre: '', horizon: 2028 } })).rejects.toMatchObject({ statusCode: 400 })
    const r = await s.fetcher<{ code: string }>('/api/enjeux/strategique', { method: 'POST', body: { titre: 'Maîtriser les risques', porteur: 'RSSI', horizon: 2028 } })
    expect(r.code).toBe('S4')
    await expect(s.fetcher('/api/enjeux/strategique', { method: 'POST', body: { titre: 'Un cinquième', horizon: 2028 } })).rejects.toMatchObject({ statusCode: 409 })
    const o = await s.fetcher<{ code: string }>('/api/enjeux/operationnel', { method: 'POST', body: { strategique: 'S4', titre: 'Cartographier les risques SI' } })
    expect(o.code).toBe('O4.1')
    const a = await s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    expect(a.strategiques).toHaveLength(4)
    expect(a.strategiques[3]?.operationnels).toHaveLength(1)
  })

  it('crée à la volée puis modifie un résultat clé ; une valeur invalide est refusée, un lecteur aussi', async () => {
    const s = creerFauxServeur()
    const a = await s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    const o = a.strategiques[2]?.operationnels[1]
    expect(o?.code).toBe('O3.2')
    const cree = await s.fetcher<{ id: string }>('/api/enjeux/resultat-cle', { method: 'POST', body: { enjeu: o?.id, libelle: 'Pannes de caisse par mois', mode: 'saisi', actuel: '12', cible: 'cible 3', progression: 25 } })
    await s.fetcher('/api/enjeux/resultat-cle/modifier', { method: 'POST', body: { id: cree.id, libelle: 'Pannes de caisse par mois', mode: 'calcule', actuel: '8', cible: 'cible 3', progression: 60 } })
    const b = await s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    const rc = b.strategiques[2]?.operationnels[1]?.resultatsCles.find((r) => r.id === cree.id)
    expect(rc).toMatchObject({ mode: 'calcule', actuel: '8', progression: 60 })
    await expect(s.fetcher('/api/enjeux/resultat-cle', { method: 'POST', body: { enjeu: o?.id, libelle: 'x', mode: 'inconnu', actuel: '1', cible: '2', progression: 0 } })).rejects.toMatchObject({ statusCode: 400 })
    await expect(s.fetcher('/api/enjeux/resultat-cle', { method: 'POST', body: { enjeu: o?.id, libelle: 'x', mode: 'saisi', actuel: '1', cible: '2', progression: 140 } })).rejects.toMatchObject({ statusCode: 400 })
    await expect(s.fetcher('/api/enjeux/resultat-cle/modifier', { method: 'POST', body: { id: 'RC-99', libelle: 'x', mode: 'saisi', actuel: '1', cible: '2', progression: 0 } })).rejects.toMatchObject({ statusCode: 404 })
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/enjeux/resultat-cle', { method: 'POST', body: { enjeu: o?.id, libelle: 'x', mode: 'saisi', actuel: '1', cible: '2', progression: 0 } })).rejects.toMatchObject({ statusCode: 403 })
  })

  it('rattache un gap existant à un enjeu opérationnel par la vraie commande de lien', async () => {
    const s = creerFauxServeur()
    const a = await s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    const o = a.strategiques[1]?.operationnels[2]
    expect(o?.code).toBe('O2.3')
    expect(o?.nbGaps).toBe(0)
    const matrice = await s.fetcher<{ groupes: { enjeu: { id: string } | null; gaps: { id: string }[] }[] }>('/api/matrice-gaps')
    const libre = matrice.groupes.find((g) => g.enjeu === null)?.gaps[0]?.id ?? ''
    expect(libre).not.toBe('')
    await s.fetcher('/api/commandes/gererLien', { method: 'POST', body: { id: libre, action: 'ajouter', lien: { type: 'sert', cible: o?.id } } })
    const b = await s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')
    expect(b.strategiques[1]?.operationnels[2]?.nbGaps).toBe(1)
  })
})
