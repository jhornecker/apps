import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

/**
 * Mises en production (UX-E16) dans la maquette : plus aucune simulation, le faux serveur joue les vraies routes sur le jeu fictif rejoué par les vraies
 * commandes (`scenario-mep.ts`). Les règles elles-mêmes sont testées dans `application/tests/mises-en-production.test.ts`.
 */
type Vue = {
  documents: { type: string; lien: unknown }[]
  releases: { id: string; version: string; etat: string; inscriptible: boolean; decidable: boolean; nc: string | null; seance: string | null }[]
  ncs: { id: string; bloquante: boolean; levee: boolean; intitule: string }[]
  seances: { id: string }[]
  bloqueePar: string | null
  alertes: string[]
  gestes: { documents: boolean; releases: boolean; inscrire: boolean; ncs: boolean }
}
const serveur = async (personne = 'a.durand') => {
  const s = creerFauxServeur('architecte', 'a.durand')
  s.definirPersonne(personne)
  return s
}
const lire = async (s: Awaited<ReturnType<typeof serveur>>, ini: string): Promise<Vue> => s.fetcher<Vue>(`/api/objets/${ini}/mises-en-production`)

describe('mises en production sur le jeu fictif', () => {
  it('INI-001 : trois releases dont une rejetée avec une non-conformité bloquante, un document manquant, rien d\'inscriptible', async () => {
    const s = await serveur()
    const v = await lire(s, 'INI-001')
    expect(v.releases.map((r) => [r.id, r.version, r.etat])).toEqual([['INI-001-R1', 'v1.0', 'validee'], ['INI-001-R2', 'v1.1', 'rejetee'], ['INI-001-R3', 'v2.0', 'pas_inscrite']])
    expect(v.ncs).toHaveLength(1)
    expect(v.ncs[0]).toMatchObject({ bloquante: true, levee: false, intitule: 'Formulaire de conformité RGPD absent' })
    expect(v.bloqueePar).toBe(v.ncs[0]?.id)
    expect(v.releases[2]).toMatchObject({ inscriptible: false })
    expect(v.documents.map((d) => [d.type, d.lien !== null])).toEqual([['cadrage', false], ['hld', true], ['securite', true], ['conformite', false], ['pv_recette', false], ['retour_arriere', false]])
    expect(v.alertes).toEqual(['documents_gouvernance_manquants'])
    expect(v.seances).toHaveLength(3)
  })
  it('INI-004 : une validée, une à valider ; INI-006 : reportée donc réinscriptible', async () => {
    const s = await serveur()
    expect((await lire(s, 'INI-004')).releases.map((r) => [r.version, r.etat, r.decidable])).toEqual([['v3.2', 'validee', false], ['v3.3', 'a_valider', true]])
    expect((await lire(s, 'INI-006')).releases.map((r) => [r.etat, r.inscriptible])).toEqual([['reportee', true]])
  })
  it('les gestes dépendent du rôle : l\'architecte et le responsable de la production inscrivent et décident (droits à revoir), le lecteur ne fait que lire', async () => {
    const gestes = async (p: string) => (await lire(await serveur(p), 'INI-004')).gestes
    expect(await gestes('a.durand')).toEqual({ documents: true, releases: true, inscrire: true, ncs: true })
    expect(await gestes('p.lambert')).toEqual({ documents: false, releases: false, inscrire: true, ncs: true })
    expect(await gestes('k.leroy')).toEqual({ documents: false, releases: false, inscrire: false, ncs: false })
  })
  it('décider : refusé au décideur (403), accepté à l\'architecte ; la séance montre l\'ordre du jour', async () => {
    const s = await serveur('c.bernard')
    const mars = (await lire(s, 'INI-004')).releases[1]?.seance ?? ''
    const corps = { release: 'INI-004-R2', seance: mars, decision: 'validee' }
    await expect(s.fetcher('/api/commandes/deciderRelease', { method: 'POST', body: corps })).rejects.toMatchObject({ statusCode: 403 })
    s.definirPersonne('a.durand')
    await s.fetcher('/api/commandes/deciderRelease', { method: 'POST', body: corps })
    const seance = await s.fetcher<{ releases: { id: string; etat: string }[]; gestes: { decider: boolean } }>(`/api/instances/${mars}/mises-en-production`)
    expect(seance.releases.map((r) => [r.id, r.etat])).toEqual([['INI-001-R2', 'rejetee'], ['INI-004-R1', 'validee'], ['INI-004-R2', 'validee'], ['INI-006-R1', 'reportee']])
    expect(seance.gestes.decider).toBe(true)
  })
  it('lever la non-conformité bloquante débloque l\'inscription (architecte ou responsable de la production, pas le décideur)', async () => {
    const s = await serveur('c.bernard')
    const nc = (await lire(s, 'INI-001')).ncs[0]?.id ?? ''
    await expect(s.fetcher('/api/commandes/leverNcComite', { method: 'POST', body: { nc } })).rejects.toMatchObject({ statusCode: 403 })
    s.definirPersonne('p.lambert')
    await s.fetcher('/api/commandes/leverNcComite', { method: 'POST', body: { nc } })
    const v = await lire(s, 'INI-001')
    expect(v.bloqueePar).toBeNull()
    expect(v.releases[2]).toMatchObject({ inscriptible: true })
  })
  it('une adresse qui n\'est pas en https est refusée (400)', async () => {
    const s = await serveur()
    await expect(s.fetcher('/api/commandes/definirDocumentGouvernance', { method: 'POST', body: { initiative: 'INI-001', type: 'conformite', url: 'http://x.fr' } })).rejects.toMatchObject({ statusCode: 400 })
  })
})
