import { requeteDeCommande } from '../../api/src/chemins.ts'
import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Fetcher = ReturnType<typeof creerFauxServeur>['fetcher']
const ecrire = (s: { fetcher: Fetcher }, nom: string, corps: unknown) => {
  const r = requeteDeCommande(nom, corps)
  return s.fetcher(`/api${r.url}`, { method: r.methode, ...(r.corps === undefined ? {} : { body: r.corps }) })
}
type Liste = { lignes: { id: string; titre: string; votes: number; statut: string; archive?: { motif: string; par: string } | null }[]; compteurs: { a_l_etude: number; incorporee: number; ecartee: number; archivee: number }; personnes: Record<string, { nom: string; direction: string | null }>; ongletArchivees: boolean; matchs: number; peutDeposer: boolean }

/** Idéation sur le faux serveur : les vrais use cases et routes, sur le jeu fictif rejoué par les vraies commandes. */
describe('faux serveur : idées (UX-E17)', () => {
  it('Chloé (sans rôle) voit les onze idées à l\'étude, quatre incorporées, trois écartées', async () => {
    const s = creerFauxServeur('architecte', 'c.lefevre')
    expect(await s.fetcher('/api/moi')).toEqual({ id: 'c.lefevre', roles: [] })
    expect(await s.fetcher('/auth/session')).toMatchObject({ utilisateur: { nom: 'Chloé Lefèvre (maquette)' } })
    const liste = await s.fetcher<Liste>('/api/idees')
    expect(liste.compteurs).toEqual({ a_l_etude: 11, incorporee: 4, ecartee: 3, archivee: 1 })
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
    await expect(s.fetcher('/api/objets/APP-001')).rejects.toMatchObject({ statusCode: 403, data: { erreur: 'aucun_role' } })
    const fiche = await s.fetcher<{ gestes: { incorporer: { permis: boolean } } }>('/api/idees/IDE-007')
    expect(fiche.gestes.incorporer.permis).toBe(false)
  })
  it('l\'architecte incorpore une idée : une vraie initiative naît, l\'idée devient incorporée', async () => {
    const s = creerFauxServeur('architecte')
    const r = await ecrire(s, 'incorporerIdee', { id: 'IDE-009', portefeuille: 'digital', categorie: 'nouveau_produit' }) as { initiative: string }
    const ini = await s.fetcher<{ objet: { titre: string } }>(`/api/objets/${r.initiative}`)
    expect(ini.objet.titre).toBe('Tableau de bord commun des livraisons')
    const liste = await s.fetcher<Liste>('/api/idees')
    expect(liste.compteurs).toEqual({ a_l_etude: 10, incorporee: 5, ecartee: 3, archivee: 2 })
  })
  it('le vote est fermé hors « à l\'étude » et un +1 se reprend', async () => {
    const s = creerFauxServeur('architecte', 'c.lefevre')
    await expect(ecrire(s, 'soutenirIdee', { id: 'IDE-001' })).rejects.toMatchObject({ statusCode: 400 })
    const v = await ecrire(s, 'soutenirIdee', { id: 'IDE-007' }) as { votes: number; aVote: boolean }
    expect(v.aVote).toBe(true)
    const w = await ecrire(s, 'soutenirIdee', { id: 'IDE-007' }) as { votes: number; aVote: boolean }
    expect(w).toEqual({ votes: v.votes - 1, aVote: false })
  })
  it('les auteurs se montrent par leur nom, même sans rôle', async () => {
    const s = creerFauxServeur('architecte', 'c.lefevre')
    const liste = await s.fetcher<Liste>('/api/idees')
    expect(liste.personnes['m.pinel']).toEqual({ nom: 'Marc Pinel', direction: 'Magasins' })
    const fiche = await s.fetcher<{ personnes: Record<string, { nom: string }> }>('/api/idees/IDE-007')
    expect(fiche.personnes['c.lefevre']?.nom).toBe('Chloé Lefèvre')
    // Un seul registre : les noms de l'idéation sont ceux de l'annuaire de Paramétrage > Utilisateurs (a.durand y est « Camille Durand »).
    expect(fiche.personnes['a.durand']?.nom).toBe('Camille Durand')
  })
  it('un seul annuaire : l\'idéation montre les personnes de Paramétrage > Utilisateurs, sans adresse ni rôle ; « systeme » se nomme Cadre', async () => {
    const s = creerFauxServeur('architecte')
    const personnes = (await s.fetcher<{ personnes: { id: string; nom: string; role: string | null }[]; aTraiter: { id: string; nom: string; role: string | null }[] }>('/api/parametrage/personnes'))
    const toutes = [...personnes.personnes, ...personnes.aTraiter]
    const liste = await s.fetcher<Liste>('/api/idees')
    const archivee = await s.fetcher<{ personnes: Record<string, { nom: string; direction: string | null }> }>('/api/idees/IDE-017')
    expect(toutes.find((p) => p.id === 'm.pinel')).toMatchObject({ nom: 'Marc Pinel', role: null })
    expect(liste.personnes['m.pinel']).toEqual({ nom: 'Marc Pinel', direction: 'Magasins' })
    expect(archivee.personnes['systeme']).toEqual({ nom: 'Cadre', direction: null })
    expect(JSON.stringify(liste.personnes)).not.toMatch(/@|role/)
  })
  it('ménage : deux idées archivées, l\'une à la main, l\'autre par le passage du planificateur ; seul l\'architecte voit tout', async () => {
    const archi = creerFauxServeur('architecte')
    const liste = await archi.fetcher<Liste>('/api/idees?statut=archivee')
    expect(liste.ongletArchivees).toBe(true)
    expect(liste.lignes.map((l) => [l.id, l.archive?.motif, l.archive?.par])).toEqual([['IDE-017', 'expiration', 'systeme'], ['IDE-018', 'manuel', 'a.durand']])
    const chloe = creerFauxServeur('architecte', 'c.lefevre')
    expect((await chloe.fetcher<Liste>('/api/idees?statut=archivee')).lignes.map((l) => l.id)).toEqual(['IDE-017'])
    await expect(chloe.fetcher('/api/idees/IDE-018')).rejects.toMatchObject({ statusCode: 404 })
    await expect(ecrire(chloe, 'archiverIdees', { ids: ['IDE-007'] })).rejects.toMatchObject({ statusCode: 403 })
    await expect(ecrire(chloe, 'supprimerIdee', { id: 'IDE-017', motif: 'x' })).rejects.toMatchObject({ statusCode: 403 })
  })
  it('restaurer une idée expirée la fait repartir pour une durée de vie neuve ; supprimer exige un motif et refuse une idée incorporée', async () => {
    const s = creerFauxServeur('architecte')
    await expect(ecrire(s, 'supprimerIdee', { id: 'IDE-018', motif: ' ' })).rejects.toMatchObject({ statusCode: 400 })
    await expect(ecrire(s, 'supprimerIdee', { id: 'IDE-013', motif: 'Ménage' })).rejects.toMatchObject({ statusCode: 400 })
    expect(await ecrire(s, 'restaurerIdee', { id: 'IDE-017' })).toEqual({ id: 'IDE-017', statut: 'a_l_etude' })
    const fiche = await s.fetcher<{ idee: { statut: string; expiration: string | null } }>('/api/idees/IDE-017')
    expect(fiche.idee).toMatchObject({ statut: 'a_l_etude', expiration: null })
    expect(await ecrire(s, 'supprimerIdee', { id: 'IDE-018', motif: 'Doublon sans intérêt' })).toEqual({ id: 'IDE-018' })
    await expect(s.fetcher('/api/idees/IDE-018')).rejects.toMatchObject({ statusCode: 404 })
  })
  it('une idée proche de son échéance annonce « expire le » ; l\'architecte règle la durée de vie', async () => {
    const s = creerFauxServeur('architecte')
    const fiche = await s.fetcher<{ idee: { titre: string; expiration: string | null } }>('/api/idees/IDE-008')
    expect(fiche.idee).toMatchObject({ titre: 'Affichage dynamique des prix en caisse', expiration: '2026-12-09' })
    expect(await s.fetcher('/api/parametrage/idees')).toMatchObject({ reglages: { dureeVieJours: 180, rappelJours: 14 }, source: 'defaut' })
    await ecrire(s, 'modifierParametrageIdees', { dureeVieJours: 365, rappelJours: 7 })
    expect((await s.fetcher<{ idee: { expiration: string | null } }>('/api/idees/IDE-008')).idee.expiration).toBeNull()
    await expect(s.fetcher('/api/parametrage/idees', {}).then(() => creerFauxServeur('architecte', 'c.lefevre').fetcher('/api/parametrage/idees'))).rejects.toMatchObject({ statusCode: 403 })
  })
})
