import { describe, expect, it } from 'vitest'
import { OrdreConstruction } from '@cadre/application'
import { creerFauxServeur } from '../src/serveur.ts'

type Matrice = {
  total: number
  initiatives: { id: string }[]
  adherences: { a: string; b: string; etat: string; qualification: string | null; conflitOuvert: boolean }[]
  dependances: { nonTenue: boolean }[]
  conflitsPriorite: unknown[]
  bandeau: { nonQualifiees: number; conflitsOuverts: number }
}
const lire = (s: ReturnType<typeof creerFauxServeur>, portee: string) => s.fetcher<Matrice>(`/api/adherences/matrice?portee=${portee}`)
const ids = (m: Matrice) => m.initiatives.map((i) => i.id).sort()

describe('faux serveur : écran Adhérences', () => {
  it('le scénario joue des adhérences à traiter et qualifiées, un conflit ouvert, une dépendance non tenue et un conflit de priorité', async () => {
    const m = await lire(creerFauxServeur(), 'toutes')
    expect(m.adherences.filter((a) => a.etat === 'proposee').length).toBeGreaterThanOrEqual(3)
    expect(m.adherences.some((a) => a.etat === 'qualifiee' && a.qualification === 'voisinage')).toBe(true)
    expect(m.adherences.some((a) => a.conflitOuvert)).toBe(true)
    expect(m.dependances.some((d) => d.nonTenue)).toBe(true)
    expect(m.conflitsPriorite.length).toBeGreaterThanOrEqual(1)
  })

  it('la portée est servie par le serveur : « adhérentes » écarte les initiatives sans lien, « toutes » les rend', async () => {
    const s = creerFauxServeur()
    const toutes = await lire(s, 'toutes')
    const adherentes = await lire(s, 'adherentes')
    expect(toutes.initiatives).toHaveLength(15)
    expect(ids(adherentes)).toEqual(['INI-001', 'INI-002', 'INI-003', 'INI-004', 'INI-006', 'INI-007'])
    for (const sans of ['INI-005', 'INI-008', 'INI-009', 'INI-010']) expect(ids(adherentes)).not.toContain(sans)
  })

  it('« non qualifiées » ne garde que les initiatives d\'une adhérence à traiter ; « en difficulté » celles qui coincent', async () => {
    const s = creerFauxServeur()
    const nq = await lire(s, 'non_qualifiees')
    expect(ids(nq)).toEqual(['INI-001', 'INI-002', 'INI-003', 'INI-006', 'INI-007'])
    expect(nq.adherences.every((a) => a.etat !== 'qualifiee')).toBe(true)
    const difficulte = await lire(s, 'en_difficulte')
    expect(ids(difficulte)).toEqual(['INI-001', 'INI-004', 'INI-006', 'INI-007'])
    // Le bandeau garde toute la situation, quelle que soit la portée
    expect(difficulte.bandeau).toEqual((await lire(s, 'toutes')).bandeau)
  })

  it('qualifier une adhérence par la vraie commande la fait passer de « à traiter » à qualifiée, et la matrice la relit', async () => {
    const s = creerFauxServeur()
    const avant = await lire(s, 'non_qualifiees')
    await s.fetcher('/api/commandes/qualifierAdherence', { method: 'POST', body: { a: 'INI-002', b: 'INI-006', qualification: 'doublon', justification: null } })
    const apres = await lire(s, 'non_qualifiees')
    expect(apres.bandeau.nonQualifiees).toBe(avant.bandeau.nonQualifiees - 1)
    expect(ids(apres)).not.toContain('INI-002')
    expect(ids(await lire(s, 'adherentes'))).toContain('INI-002')
  })

  it('une portée inconnue est refusée comme sur le vrai serveur', async () => {
    await expect(creerFauxServeur().fetcher('/api/adherences/matrice?portee=nimporte')).rejects.toMatchObject({ statusCode: 400 })
  })

  it('l\'ordre de construction statique est conforme au schéma de sortie et ne cite que des initiatives du jeu', async () => {
    const s = creerFauxServeur()
    const ordre = OrdreConstruction.parse(await s.fetcher('/api/adherences/ordre'))
    const jeu = new Set((await s.fetcher<{ id: string }[]>('/api/objets?type=initiative')).map((o) => o.id))
    const citees = [...ordre.niveaux.flatMap((n) => n.elements.flatMap((e) => (e.type === 'initiative' ? [e.initiative] : e.initiatives))), ...ordre.bloques.flatMap((b) => b.initiatives)]
    expect(citees.length).toBeGreaterThan(3)
    for (const c of citees) expect(jeu.has(c.id), c.id).toBe(true)
    expect(ordre.niveaux.map((n) => n.rang)).toEqual([1, 2])
  })
})
