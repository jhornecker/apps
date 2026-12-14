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
    expect(toutes.initiatives).toHaveLength(23)
    expect(ids(adherentes)).toEqual(['INI-001', 'INI-002', 'INI-003', 'INI-004', 'INI-006', 'INI-007'])
    for (const sans of ['INI-005', 'INI-008', 'INI-009', 'INI-010']) expect(ids(adherentes)).not.toContain(sans)
  })

  it('« non qualifiées » ne garde que les initiatives d\'une adhérence à traiter ; « en difficulté » celles qui coincent', async () => {
    const s = creerFauxServeur()
    const nq = await lire(s, 'non_qualifiees')
    expect(ids(nq)).toEqual(['INI-001', 'INI-002', 'INI-003', 'INI-006', 'INI-007'])
    expect(nq.adherences.every((a) => a.etat !== 'qualifiee')).toBe(true)
    const difficulte = await lire(s, 'en_difficulte')
    // INI-002 s'ajoute : DEC-012, arbitrage soumis, porte sur elle (les arbitrages ouverts comptent comme conflits)
    expect(ids(difficulte)).toEqual(['INI-001', 'INI-002', 'INI-004', 'INI-006', 'INI-007'])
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

  it('l\'ordre de construction est calculé par le vrai serveur sur le jeu fictif : niveaux, ensembles d\'adhérents, aucun cycle', async () => {
    const s = creerFauxServeur()
    const ordre = OrdreConstruction.parse(await s.fetcher('/api/adherences/ordre'))
    const forme = ordre.niveaux.map((n) => ({ rang: n.rang, elements: n.elements.map((e) => (e.type === 'initiative' ? e.initiative.id : e.initiatives.map((i) => i.id))) }))
    // INI-001 et INI-007 attendent INI-006, INI-002 attend INI-003 ; INI-003 / INI-004 (voisinage) et INI-001 / INI-007 (proposée) se construisent ensemble.
    expect(forme).toEqual([
      { rang: 1, elements: [['INI-004', 'INI-003'], 'INI-006'] },
      { rang: 2, elements: [['INI-001', 'INI-007'], 'INI-002'] },
    ])
    expect(ordre.bloques).toEqual([])
  })
})
