import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

// Les lectures et commandes des wizards du porteur (UX-E40) jouées sur le faux serveur : mêmes routes que le vrai serveur, données de la maquette.
describe('faux serveur : wizards du porteur', () => {
  it('sert les directions du Paramétrage, actives', async () => {
    const s = creerFauxServeur()
    const d = await s.fetcher<{ directions: { libelle: string; active: boolean }[] }>('/api/settings/directions')
    expect(d.directions.map((x) => x.libelle)).toContain('Direction commerciale et ADV')
  })

  it('aperçu de création : cinq étapes dans l\'ordre du matin, trimestres proposés, voisines et placement', async () => {
    const s = creerFauxServeur()
    const a = await s.fetcher<{ etapes: { code: string }[]; trimestresProposes: string[]; dureeMax: number; placement: { quadrant: string | null } }>(
      '/api/commandes/previsualiserCreation', { method: 'POST', body: { titre: 'Portail self-service distributeurs', taille: 3, notes: { valeurMetier: 4, urgence: 4, reductionRisque: 3, effetLevier: 4 } } })
    expect(a.etapes.map((e) => e.code)).toEqual(['quoi', 'que_fait_on', 'pourquoi', 'combien', 'recapitulatif'])
    expect(a.trimestresProposes).toHaveLength(8)
    expect(a.dureeMax).toBe(8)
    expect(a.placement.quadrant).not.toBeNull()
  })

  it('préparation de porte et prochaine étape d\'une initiative du jeu', async () => {
    const s = creerFauxServeur()
    const p = await s.fetcher<{ porte: string; qualification: { total: number }; documents: unknown[]; calendrier: { dureeMax: number } }>('/api/initiatives/INI-001/gate-preparation?porte=b')
    expect(p).toMatchObject({ porte: 'b', qualification: { total: 10 }, calendrier: { dureeMax: 8 } })
    expect(p.documents).toHaveLength(3)
    const n = await s.fetcher<{ genre: string; porte: string | null }>('/api/initiatives/INI-001/next-step')
    expect(['reprendre', 'inscrire', 'preparer', 'completer_opportunite', 'aucune']).toContain(n.genre)
  })

  it('un lecteur ne peut pas écrire la note de cadrage', async () => {
    const s = creerFauxServeur()
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/commandes/redigerNoteCadrage', { method: 'POST', body: { id: 'INI-001', empreinte: 'x', perimetre: 'p' } })).rejects.toBeDefined()
  })
})
