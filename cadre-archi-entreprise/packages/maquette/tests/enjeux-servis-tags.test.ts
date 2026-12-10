import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Ligne = { id: string; code: string; titre: string; niveau: string; lien: 'direct' | 'via_gap' }
const lire = (s: ReturnType<typeof creerFauxServeur>, ini: string) => s.fetcher<{ lignes: Ligne[] }>(`/api/enjeux-servis?initiative=${ini}`)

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

describe('faux serveur : enjeux servis (SIMULÉ : liens directs en mémoire ; « via un gap » calculé par le vrai serveur)', () => {
  it('liste les enjeux directs, stratégiques ou opérationnels', async () => {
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
    await s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: 'INI-003', enjeu: s1, action: 'ajouter' } })
    expect((await lire(s, 'INI-003')).lignes.map((l) => l.code)).toContain('S1')
    await s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: 'INI-003', enjeu: s1, action: 'retirer' } })
    expect((await lire(s, 'INI-003')).lignes.map((l) => l.code)).not.toContain('S1')
    await expect(s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: 'INI-003', enjeu: 'ENJ-999', action: 'ajouter' } })).rejects.toMatchObject({ statusCode: 400 })
    await expect(lire(s, 'INI-999')).rejects.toMatchObject({ statusCode: 404 })
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: 'INI-003', enjeu: s1, action: 'ajouter' } })).rejects.toMatchObject({ statusCode: 403 })
  })

  it('un porteur n\'écrit que sur ses initiatives (liens gérables annoncés par le vrai serveur) ; un autre objet ou une action inconnue est refusé', async () => {
    const s = creerFauxServeur('porteur')
    const arbre = await s.fetcher<{ strategiques: { id: string; code: string }[] }>('/api/enjeux/arbre')
    const s1 = arbre.strategiques.find((e) => e.code === 'S1')?.id ?? ''
    await s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: 'INI-001', enjeu: s1, action: 'ajouter' } })
    expect((await lire(s, 'INI-001')).lignes.map((l) => l.code)).toContain('S1')
    await expect(s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: 'INI-002', enjeu: s1, action: 'ajouter' } })).rejects.toMatchObject({ statusCode: 403 })
    await expect(s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: 'INI-001', enjeu: s1, action: 'vider' } })).rejects.toMatchObject({ statusCode: 400 })
    await expect(s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: s1, enjeu: s1, action: 'ajouter' } })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('remet les liens simulés à zéro avec le jeu fictif', async () => {
    const s = creerFauxServeur()
    const arbre = await s.fetcher<{ strategiques: { id: string; code: string }[] }>('/api/enjeux/arbre')
    await s.fetcher('/api/enjeux-servis', { method: 'POST', body: { initiative: 'INI-003', enjeu: arbre.strategiques[0]?.id, action: 'ajouter' } })
    s.reinitialiser()
    expect((await lire(s, 'INI-003')).lignes.filter((l) => l.lien === 'direct')).toHaveLength(0)
  })
})
