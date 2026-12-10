import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Ligne = { id: string; code: string | null; titre: string; niveau: string; statut: string; lien: 'direct' | 'via_gap' }
const lire = (s: ReturnType<typeof creerFauxServeur>, ini: string) => s.fetcher<{ lignes: Ligne[] }>(`/api/enjeux-servis?initiative=${ini}`)
const lien = (s: ReturnType<typeof creerFauxServeur>, id: string, enjeu: string, action: 'ajouter' | 'retirer') =>
  s.fetcher('/api/commandes/gererLien', { method: 'POST', body: { id, action, lien: { type: 'sert', cible: enjeu } } })

describe('faux serveur : tags « famille : valeur » (vraie commande modifierObjet)', () => {
  it('porte les tags du jeu fictif sur les initiatives, lus par le vrai serveur', async () => {
    const s = creerFauxServeur()
    const f = await s.fetcher<{ objet: { tags: string[] } }>('/api/objets/INI-001')
    expect(f.objet.tags).toContain('Programme : Distributeurs')
  })

  it('modifie les tags par la vraie commande ; un lecteur est refusé', async () => {
    const s = creerFauxServeur()
    await s.fetcher('/api/commandes/modifierObjet', { method: 'POST', body: { id: 'INI-003', champs: { tags: ['Nature : obligatoire'] } } })
    expect((await s.fetcher<{ objet: { tags: string[] } }>('/api/objets/INI-003')).objet.tags).toEqual(['Nature : obligatoire'])
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/commandes/modifierObjet', { method: 'POST', body: { id: 'INI-003', champs: { tags: [] } } })).rejects.toMatchObject({ statusCode: 403 })
  })
})

describe('faux serveur : enjeux servis (vraies routes : lien direct par gererLien, calcul « via un gap » par le serveur)', () => {
  it('liste les enjeux directs posés par le scénario, stratégiques ou opérationnels', async () => {
    const s = creerFauxServeur()
    const { lignes } = await lire(s, 'INI-002')
    const directs = lignes.filter((l) => l.lien === 'direct')
    expect(directs.map((l) => l.code).sort()).toEqual(['O3.1', 'S3'])
    expect(new Set(directs.map((l) => l.niveau))).toEqual(new Set(['strategique', 'operationnel']))
  })

  it('rattache puis retire un enjeu ; un enjeu inconnu est refusé ; un lecteur ne peut pas écrire', async () => {
    const s = creerFauxServeur()
    const arbre = await s.fetcher<{ strategiques: { id: string; code: string }[] }>('/api/enjeux/arbre')
    const s1 = arbre.strategiques.find((e) => e.code === 'S1')?.id ?? ''
    await lien(s, 'INI-003', s1, 'ajouter')
    expect((await lire(s, 'INI-003')).lignes.map((l) => l.code)).toContain('S1')
    await lien(s, 'INI-003', s1, 'retirer')
    expect((await lire(s, 'INI-003')).lignes.map((l) => l.code)).not.toContain('S1')
    await expect(lien(s, 'INI-003', 'ENJ-999', 'ajouter')).rejects.toMatchObject({ statusCode: 404 })
    await expect(lire(s, 'INI-999')).rejects.toMatchObject({ statusCode: 404 })
    s.definirRole('lecteur')
    await expect(lien(s, 'INI-003', s1, 'ajouter')).rejects.toMatchObject({ statusCode: 403 })
  })

  it('un porteur n\'écrit que sur ses initiatives', async () => {
    const s = creerFauxServeur('porteur')
    const arbre = await s.fetcher<{ strategiques: { id: string; code: string }[] }>('/api/enjeux/arbre')
    const s1 = arbre.strategiques.find((e) => e.code === 'S1')?.id ?? ''
    await lien(s, 'INI-001', s1, 'ajouter')
    expect((await lire(s, 'INI-001')).lignes.map((l) => l.code)).toContain('S1')
    await expect(lien(s, 'INI-002', s1, 'ajouter')).rejects.toMatchObject({ statusCode: 403 })
  })

  it('remet les liens à zéro avec le jeu fictif', async () => {
    const s = creerFauxServeur()
    const arbre = await s.fetcher<{ strategiques: { id: string; code: string }[] }>('/api/enjeux/arbre')
    const libre = arbre.strategiques.map((e) => e.id).find((id) => !['INI-003'].includes(id)) ?? ''
    await lien(s, 'INI-003', libre, 'ajouter')
    expect((await lire(s, 'INI-003')).lignes.filter((l) => l.lien === 'direct')).toHaveLength(1)
    s.reinitialiser()
    expect((await lire(s, 'INI-003')).lignes.filter((l) => l.lien === 'direct')).toHaveLength(0)
  })

  it('porte les tags dans la liste et le parc de tags', async () => {
    const s = creerFauxServeur()
    const liste = await s.fetcher<{ id: string; tags: string[] }[]>('/api/objets?type=initiative')
    expect(liste.find((l) => l.id === 'INI-001')?.tags).toContain('Impact : finance')
    const parc = await s.fetcher<{ familles: { famille: string; nombre: number }[] }>('/api/tags/parc?type=initiative')
    expect(parc.familles.map((f) => f.famille)).toContain('Impact')
  })
})
