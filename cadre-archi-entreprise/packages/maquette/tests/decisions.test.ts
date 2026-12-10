import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Ligne = { id: string; statut: string; titre: string; extrait: { typeDecision: string; portefeuille: string | null } }
type Fiche = { objet: { id: string; statut: string; trace: { nature: string; issue: string | null; revue: string | null }[]; taches: { statut: string }[]; liens: { type: string; cible: string; issue?: string | null; ordre?: number | null; dureeMin?: number | null }[] } }

const liste = (s: ReturnType<typeof creerFauxServeur>, filtre = '') => s.fetcher<Ligne[]>(`/api/objets?type=decision${filtre}`)

describe('faux serveur : écran Décisions', () => {
  it('chaque type disponible (sans Budget) et chaque statut du cycle de vie sont représentés', async () => {
    const l = await liste(creerFauxServeur())
    for (const type of ['arbitrage', 'porte', 'avis_architecture', 'adr']) expect(l.some((d) => d.extrait.typeDecision === type), type).toBe(true)
    for (const statut of ['brouillon', 'soumise', 'acceptee', 'rejetee', 'remplacee', 'depreciee']) expect(l.some((d) => d.statut === statut), statut).toBe(true)
    // La clôture de la campagne T1 (scénario Budget) laisse une décision d'arbitrage budgétaire
    expect(l.some((d) => d.extrait.typeDecision === 'arbitrage_budgetaire')).toBe(true)
  })

  it('chaque filtre rend un sous-ensemble non vide : type, statut, portefeuille', async () => {
    const s = creerFauxServeur()
    const tout = await liste(s)
    for (const filtre of ['&typeDecision=arbitrage', '&typeDecision=avis_architecture', '&typeDecision=porte', '&statut=rejetee', '&statut=depreciee', '&portefeuille=socle', '&portefeuille=data', '&portefeuille=finance&statut=soumise']) {
      const l = await liste(s, filtre)
      expect(l.length, filtre).toBeGreaterThan(0)
      expect(l.length, filtre).toBeLessThan(tout.length)
    }
  })

  it('une décision soumise est inscrite à une séance (rang et durée choisis) ; une autre, retirée de l’ordre du jour, ne l’est plus', async () => {
    const s = creerFauxServeur()
    const inscrite = (await s.fetcher<Fiche>('/api/objets/DEC-018')).objet
    expect(inscrite.liens.some((l) => l.type === 'inscrit_a')).toBe(true)
    const choisie = (await s.fetcher<Fiche>('/api/objets/DEC-033')).objet
    expect(choisie.liens).toContainEqual(expect.objectContaining({ type: 'inscrit_a', cible: 'INS-03', ordre: 1, dureeMin: 20 }))
    const retiree = (await s.fetcher<Fiche>('/api/objets/DEC-034')).objet
    expect(retiree.statut).toBe('soumise')
    expect(retiree.liens.some((l) => l.type === 'inscrit_a')).toBe(false)
  })

  it('une décision reportée en séance garde sa trace, son inscription sans issue de séance close et sa tâche ouverte', async () => {
    const d = (await creerFauxServeur().fetcher<Fiche>('/api/objets/DEC-035')).objet
    expect(d.statut).toBe('soumise')
    expect(d.trace.some((e) => e.nature === 'issue' && e.issue === 'reporte' && e.revue !== null)).toBe(true)
    expect(d.taches.filter((t) => t.statut === 'todo')).toHaveLength(1)
  })

  it('le rôle décideur est requis pour décider : l’architecte seul est refusé', async () => {
    const s = creerFauxServeur()
    await expect(s.fetcher('/api/commandes/deciderAdr', { method: 'POST', body: { id: 'DEC-033', issue: 'accepte', motif: 'Essai' } })).rejects.toMatchObject({ statusCode: 403 })
  })
})
