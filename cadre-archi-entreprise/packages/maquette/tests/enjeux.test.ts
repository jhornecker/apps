import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'
import type { ArbreEnjeuxApi } from '../../front/app/utils/enjeux-okr.ts'

const arbre = (s = creerFauxServeur()) => s.fetcher<ArbreEnjeuxApi>('/api/enjeux/arbre')

describe('faux serveur : écran Enjeux en OKR (vrai serveur, jeu fictif)', () => {
  it('range neuf enjeux opérationnels sous trois enjeux stratégiques, avec leurs résultats clés et le vrai nombre de gaps', async () => {
    const a = await arbre()
    expect(a.strategiques.map((s) => s.code)).toEqual(['S1', 'S2', 'S3'])
    const o = a.strategiques.flatMap((s) => s.operationnels)
    expect(o).toHaveLength(9)
    expect(a.maxStrategiques).toBe(4)
    expect(new Set(o.flatMap((e) => e.resultatsCles.map((r) => r.mode)))).toEqual(new Set(['calcule', 'saisi', 'jalon']))
    expect(o.find((e) => e.code === 'O2.1')?.resultatsCles).toHaveLength(2)
    expect(o.find((e) => e.code === 'O2.3')).toMatchObject({ statut: 'propose', nbGaps: 0 })
    expect(o.find((e) => e.code === 'O3.3')?.nbGaps).toBe(2)
  })

  it('calcule la progression et les valeurs « par Cadre » côté serveur', async () => {
    const o = (await arbre()).strategiques.flatMap((s) => s.operationnels)
    expect(o.find((e) => e.code === 'O1.1')?.resultatsCles[0]).toMatchObject({ actuel: -6, cible: -15, progression: 40 })
    expect(o.find((e) => e.code === 'O1.2')?.resultatsCles[0]).toMatchObject({ mode: 'calcule', actuel: 57, progression: 57 })
    expect(o.find((e) => e.code === 'O2.1')?.resultatsCles[1]).toMatchObject({ mode: 'jalon', actuel: 1, cible: 3, progression: 33 })
  })

  it('garde les dix enjeux du jeu d\'origine « non rattachés »', async () => {
    expect((await arbre()).nonRattaches).toHaveLength(10)
  })

  it('« + » crée un vrai enjeu sous l\'enjeu stratégique choisi ; un titre vide est refusé, un lecteur aussi', async () => {
    const s = creerFauxServeur()
    const a = await arbre(s)
    const strat = a.strategiques[2]
    await s.fetcher('/api/commandes/creerEnjeu', { method: 'POST', body: { niveau: 'operationnel', strategique: strat?.id, titre: 'Réduire les ruptures en rayon' } })
    const b = await arbre(s)
    expect(b.strategiques[2]?.operationnels.map((o) => o.code)).toEqual(['O3.1', 'O3.2', 'O3.3', 'O3.4'])
    await expect(s.fetcher('/api/commandes/creerEnjeu', { method: 'POST', body: { niveau: 'operationnel', strategique: strat?.id, titre: '  ' } })).rejects.toMatchObject({ statusCode: 400 })
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/commandes/creerEnjeu', { method: 'POST', body: { niveau: 'operationnel', strategique: strat?.id, titre: 'X' } })).rejects.toMatchObject({ statusCode: 403 })
  })

  it('crée un enjeu stratégique (4 au maximum), puis un enjeu opérationnel dessous', async () => {
    const s = creerFauxServeur()
    const r = await s.fetcher<{ id: string }>('/api/commandes/creerEnjeu', { method: 'POST', body: { niveau: 'strategique', titre: 'Maîtriser les risques', porteur: 'RSSI', horizon: 2028 } })
    await expect(s.fetcher('/api/commandes/creerEnjeu', { method: 'POST', body: { niveau: 'strategique', titre: 'Un cinquième', horizon: 2028 } })).rejects.toMatchObject({ statusCode: 409 })
    await s.fetcher('/api/commandes/creerEnjeu', { method: 'POST', body: { niveau: 'operationnel', strategique: r.id, titre: 'Cartographier les risques SI' } })
    const a = await arbre(s)
    expect(a.strategiques).toHaveLength(4)
    expect(a.strategiques[3]?.operationnels).toHaveLength(1)
    expect(a.strategiques[3]?.operationnels[0]?.code).toBe('O4.1')
  })

  it('crée puis modifie un résultat clé ; une valeur invalide est refusée, un lecteur aussi', async () => {
    const s = creerFauxServeur()
    const o = (await arbre(s)).strategiques[2]?.operationnels[1]
    expect(o?.code).toBe('O3.2')
    await s.fetcher('/api/commandes/ajouterResultatCle', { method: 'POST', body: { enjeu: o?.id, libelle: 'Pannes de caisse par mois', mode: 'saisi', unite: 'nombre', depart: 12, actuel: 9, cible: 3 } })
    await s.fetcher('/api/commandes/modifierResultatCle', { method: 'POST', body: { enjeu: o?.id, resultat: 'KR-2', actuel: 6 } })
    const rc = (await arbre(s)).strategiques[2]?.operationnels[1]?.resultatsCles.find((r) => r.id === 'KR-2')
    expect(rc).toMatchObject({ mode: 'saisi', actuel: 6, cible: 3, progression: 67 })
    await expect(s.fetcher('/api/commandes/ajouterResultatCle', { method: 'POST', body: { enjeu: o?.id, libelle: 'x', mode: 'inconnu', cible: 2 } })).rejects.toMatchObject({ statusCode: 400 })
    await expect(s.fetcher('/api/commandes/modifierResultatCle', { method: 'POST', body: { enjeu: o?.id, resultat: 'KR-99', actuel: 1 } })).rejects.toMatchObject({ statusCode: 404 })
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/commandes/ajouterResultatCle', { method: 'POST', body: { enjeu: o?.id, libelle: 'x', mode: 'saisi', cible: 2 } })).rejects.toMatchObject({ statusCode: 403 })
  })

  it('crée un gap avec une échéance, et rattache un gap existant par la vraie commande de lien', async () => {
    const s = creerFauxServeur()
    const o = (await arbre(s)).strategiques[1]?.operationnels[2]
    expect(o?.code).toBe('O2.3')
    const matrice = await s.fetcher<{ groupes: { enjeu: { id: string } | null; gaps: { id: string }[] }[] }>('/api/matrice-gaps')
    const libre = matrice.groupes.find((g) => g.enjeu === null)?.gaps[0]?.id ?? ''
    expect(libre).not.toBe('')
    await s.fetcher('/api/commandes/gererLien', { method: 'POST', body: { id: libre, action: 'ajouter', lien: { type: 'sert', cible: o?.id } } })
    await s.fetcher('/api/commandes/creerGap', { method: 'POST', body: { titre: 'Flux produit en différé', priorite: 'haute', etatActuel: 'Export nocturne', etatCible: 'API temps réel', echeance: '2028-12-31', enjeu: o?.id } })
    expect((await arbre(s)).strategiques[1]?.operationnels[2]?.nbGaps).toBe(2)
  })
})
