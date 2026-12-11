import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Fetcher = ReturnType<typeof creerFauxServeur>['fetcher']
const ecrire = (s: { fetcher: Fetcher }, nom: string, corps: unknown) => s.fetcher(`/api/commandes/${nom}`, { method: 'POST', body: corps })
type Liste = { lignes: { id: string; titre: string; votes: number; statut: string }[]; compteurs: { a_l_etude: number; incorporee: number; ecartee: number }; matchs: number; peutDeposer: boolean }

/** Idéation sur le faux serveur : les vrais use cases et routes, sur le jeu fictif rejoué par les vraies commandes. */
describe('faux serveur : idées (UX-E17)', () => {
  it('Chloé (sans rôle) voit les neuf idées à l\'étude, quatre incorporées, trois écartées', async () => {
    const s = creerFauxServeur('architecte', 'c.lefevre')
    expect(await s.fetcher('/api/moi')).toEqual({ roles: [] })
    expect(await s.fetcher('/auth/session')).toMatchObject({ utilisateur: { nom: 'Chloé Lefèvre (maquette)' } })
    const liste = await s.fetcher<Liste>('/api/idees')
    expect(liste.compteurs).toEqual({ a_l_etude: 9, incorporee: 4, ecartee: 3 })
    expect(liste.peutDeposer).toBe(true)
    expect(liste.matchs).toBe(4)
    const premiere = liste.lignes.find((l) => l.statut === 'a_l_etude')
    expect(premiere).toMatchObject({ titre: 'Prévenir les ruptures en magasin par prévision IA', votes: 27 })
  })
  it('elle soutient, commente et dépose ; mais ne peut ni incorporer ni écarter, ni lire le reste de l\'application', async () => {
    const s = creerFauxServeur('architecte', 'c.lefevre')
    const dep = await ecrire(s, 'deposerIdee', { titre: 'Badge de remplacement en caisse', corps: 'Un badge de secours.', enjeux: ['ENJ-01'] }) as { id: string }
    expect(dep.id).toMatch(/^IDE-\d{3}$/)
    await expect(ecrire(s, 'incorporerIdee', { id: dep.id, portefeuille: 'digital', categorie: 'evolution' })).rejects.toMatchObject({ statusCode: 403 })
    await expect(ecrire(s, 'ecarterIdee', { id: dep.id, motif: 'trop_flou' })).rejects.toMatchObject({ statusCode: 403 })
    await expect(s.fetcher('/api/objets/APP-001')).rejects.toMatchObject({ statusCode: 403 })
    const fiche = await s.fetcher<{ gestes: { incorporer: { permis: boolean } } }>('/api/idees/IDE-007')
    expect(fiche.gestes.incorporer.permis).toBe(false)
  })
  it('l\'architecte incorpore une idée : une vraie initiative naît, l\'idée devient incorporée', async () => {
    const s = creerFauxServeur('architecte')
    const r = await ecrire(s, 'incorporerIdee', { id: 'IDE-009', portefeuille: 'digital', categorie: 'nouveau_produit' }) as { initiative: string }
    const ini = await s.fetcher<{ objet: { titre: string } }>(`/api/objets/${r.initiative}`)
    expect(ini.objet.titre).toBe('Tableau de bord commun des livraisons')
    const liste = await s.fetcher<Liste>('/api/idees')
    expect(liste.compteurs).toEqual({ a_l_etude: 8, incorporee: 5, ecartee: 3 })
  })
  it('le vote est fermé hors « à l\'étude » et un +1 se reprend', async () => {
    const s = creerFauxServeur('architecte', 'c.lefevre')
    await expect(ecrire(s, 'soutenirIdee', { id: 'IDE-001' })).rejects.toMatchObject({ statusCode: 400 })
    const v = await ecrire(s, 'soutenirIdee', { id: 'IDE-007' }) as { votes: number; aVote: boolean }
    expect(v.aVote).toBe(true)
    const w = await ecrire(s, 'soutenirIdee', { id: 'IDE-007' }) as { votes: number; aVote: boolean }
    expect(w).toEqual({ votes: v.votes - 1, aVote: false })
  })
})
