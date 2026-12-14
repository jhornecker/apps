import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Fetcher = ReturnType<typeof creerFauxServeur>['fetcher']
const ecrire = (s: { fetcher: Fetcher }, nom: string, corps: unknown) => s.fetcher(`/api/commandes/${nom}`, { method: 'POST', body: corps })

describe('faux serveur : écrans Initiatives et Lots', () => {
  it('liste les vingt-trois initiatives (dont quatre doublons de démo, quatre issues d’idées incorporées), les lots datés et les portefeuilles du jeu fictif', async () => {
    const s = creerFauxServeur()
    expect(await s.fetcher<unknown[]>('/api/objets?type=initiative')).toHaveLength(23)
    const lots = await s.fetcher<{ id: string; parent: string }[]>('/api/lots')
    expect(lots.length).toBeGreaterThanOrEqual(12)
    expect(new Set(lots.map((l) => l.parent)).size).toBeGreaterThanOrEqual(5)
    expect(JSON.stringify(await s.fetcher('/api/portefeuilles'))).toContain('socle')
  })

  it('montre des dépendances tenues et non tenues (cas en difficulté)', async () => {
    const s = creerFauxServeur()
    const nonTenues = await s.fetcher<{ dependances: unknown[] } | unknown[]>('/api/dependances/non-tenues')
    const liste = Array.isArray(nonTenues) ? nonTenues : nonTenues.dependances
    expect(liste.length).toBeGreaterThanOrEqual(2)
    const ini002 = await s.fetcher<{ dependances: unknown[] } | { lots: unknown[] }>('/api/objets/INI-002/dependances')
    expect(JSON.stringify(ini002)).toContain('INI-003-L1')
  })

  it('chaque onglet d’une initiative a de quoi s’afficher', async () => {
    const s = creerFauxServeur()
    for (const id of ['INI-001', 'INI-002', 'INI-004', 'INI-007']) {
      const fiche = await s.fetcher<{ objet: { commentaires: unknown[]; lots: unknown[] } }>(`/api/objets/${id}`)
      expect(fiche.objet.commentaires.length).toBeGreaterThan(0)
      expect((await s.fetcher<{ entrees: unknown[] }>(`/api/objets/${id}/historique`)).entrees.length).toBeGreaterThan(0)
      await s.fetcher(`/api/objets/${id}/lots`)
      await s.fetcher(`/api/objets/${id}/validation`)
      await s.fetcher(`/api/objets/${id}/valeur/apercu`)
    }
    // note de cadrage, C1 et C2 (source et pptx de remplacement, écrits par enregistrerSchema) et la cible du C2
    expect((await s.fetcher<{ objet: { piecesJointes: unknown[] } }>('/api/objets/INI-001')).objet.piecesJointes).toHaveLength(6)
  })

  it('le C2 d\'INI-001 est positionné, avec technologies, modes et une cible à part qui donne l\'écart de l\'éditeur', async () => {
    const s = creerFauxServeur()
    const { schema } = await s.fetcher<{ schema: { revision: number; source: { origine: string; elements: { cle: string; x: number | null; technologies: string }[]; relations: { mode: string | null }[] }; derniereVersion: { genese: { origine: string }; origine: string; par: string }; cible: { revision: number } | null; ecart: { boitesAjoutees: { nom: string }[]; boitesRetirees: { nom: string }[]; fluxModifies: unknown[]; fluxRetires: unknown[] } } }>('/api/initiatives/INI-001/schemas/c2')
    expect(schema.revision).toBe(2)
    expect(schema.source.elements.every((e) => e.x !== null)).toBe(true)
    expect(schema.source.elements.find((e) => e.cle === 'base_portail')?.technologies).toBe('PostgreSQL')
    expect(schema.source.relations.some((r) => r.mode === 'evenement')).toBe(true)
    expect(schema.derniereVersion).toMatchObject({ genese: { origine: 'manuel' }, origine: 'manuel', par: 'a.durand' })
    expect(schema.cible?.revision).toBe(1)
    expect(schema.ecart.boitesAjoutees.map((b) => b.nom)).toEqual(['Cache commandes'])
    expect(schema.ecart.boitesRetirees.map((b) => b.nom)).toEqual(['Référentiel client'])
    expect(schema.ecart.fluxModifies).toHaveLength(1)
    expect(schema.ecart.fluxRetires).toHaveLength(1)
  })

  it('écrit par les vrais use cases : lot, dépendance, valeur, commentaire, statut, rattachement', async () => {
    const s = creerFauxServeur()
    await ecrire(s, 'ajouterLot', { initiative: 'INI-006', titre: 'Lot de test', livrables: null, dureeTrimestres: 1, demarrage: '2028-T3', equipe: null })
    expect((await s.fetcher<{ objet: { lots: unknown[] } }>('/api/objets/INI-006')).objet.lots).toHaveLength(2)
    await expect(ecrire(s, 'declarerDependance', { source: 'INI-001-L1', cible: 'INI-001-L1' })).rejects.toMatchObject({ statusCode: 422 })
    await ecrire(s, 'rattacherInitiative', { id: 'INI-008', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T4' })
    expect((await s.fetcher<{ objet: { portefeuille: string } }>('/api/objets/INI-008')).objet.portefeuille).toBe('digital')
    await ecrire(s, 'noterValeur', { id: 'INI-008', valeurMetier: 3, urgence: 3, reductionRisque: 2, effetLevier: 2, taille: 3 })
    await ecrire(s, 'ajouterCommentaire', { id: 'INI-008', texte: 'Un commentaire' })
    await expect(ecrire(s, 'changerEtapeInitiative', { id: 'INI-008', vers: 'decidee' })).rejects.toMatchObject({ statusCode: 422 })
  })

  it('un lecteur ne peut pas écrire', async () => {
    const s = creerFauxServeur('lecteur')
    await expect(ecrire(s, 'ajouterLot', { initiative: 'INI-006', titre: 'Refusé', livrables: null, dureeTrimestres: null, demarrage: null, equipe: null })).rejects.toMatchObject({ statusCode: 403 })
  })
})
