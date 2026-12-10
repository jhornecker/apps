import { describe, expect, it } from 'vitest'
import { exporterSlideReglesEcart, nomExportSlideReglesEcart } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// La slide « Règles en écart » rend les non-conformités en cours : règle violée, objet concerné, gravité, ADR acceptant, échéance, état.

describe('exporterSlideReglesEcart : slide par le port RenduDocuments', () => {
  it('rend les NC en cours, les plus graves d\'abord, sans les NC levées', async () => {
    const m = monde()
    await m.poser(
      objets.regle(), objets.initiative({ id: 'INI-001', titre: 'Refonte contrats' }),
      objets.nc({ echeance: '2027-06-30' }),
      objets.nc({ id: 'NC-002', gravite: 'mineure', titre: 'Autre', liens: [{ type: 'viole', cible: 'REG-SAAS-02' }, { type: 'concerne', cible: 'INI-001' }] }),
      objets.nc({ id: 'NC-003', statut: 'levee', titre: 'Close' }),
    )
    const r = await exporterSlideReglesEcart(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideReglesEcart(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('regles_ecart')
    const lignes = (f?.contenu['lignes'] ?? []) as { regle: string; objet: string; gravite: string; etat: string; echeance: string | null; decision: string | null }[]
    expect(lignes.map((l) => l.gravite)).toEqual(['majeure', 'mineure'])
    expect(lignes[0]).toEqual({ regle: 'REG-SAAS-02 · Réversibilité SaaS', objet: 'Refonte contrats', gravite: 'majeure', decision: null, echeance: '2027-06-30', etat: 'ouverte' })
  })

  it('une liste vide s\'exporte telle quelle ; une erreur du rendu est relayée', async () => {
    const m = monde()
    expect((await exporterSlideReglesEcart(m.deps)()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['lignes']).toEqual([])
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideReglesEcart(m.deps)()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
