import { describe, expect, it } from 'vitest'
import { exporterSlideApplications, nomExportSlideApplications } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// La slide Applications rend la notation du parc : application, domaine, criticité, cycle de vie, TIME proposé, note retenue moyenne.

describe('exporterSlideApplications : slide Applications par le port RenduDocuments', () => {
  it('rend les applications du parc en codes neutres avec domaine et cycle de vie', async () => {
    const m = monde()
    await m.poser(objets.application({ id: 'APP-001', titre: 'CRM', domaine: 'Relation client', criticite: 'haute', statut: 'actuelle' }))
    const r = await exporterSlideApplications(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideApplications(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('application')
    const lignes = (f?.contenu['lignes'] ?? []) as { nom: string; domaine: string | null; criticite: string; cycle_de_vie: string; note: number | null }[]
    expect(lignes).toHaveLength(1)
    expect(lignes[0]).toMatchObject({ nom: 'CRM', domaine: 'Relation client', criticite: 'haute', cycle_de_vie: 'actuelle', note: null })
  })

  it('un parc vide s\'exporte tel quel ; une erreur du rendu est relayée', async () => {
    const m = monde()
    expect((await exporterSlideApplications(m.deps)()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['lignes']).toEqual([])
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideApplications(m.deps)()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
