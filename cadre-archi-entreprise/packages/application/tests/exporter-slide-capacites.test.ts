import { describe, expect, it } from 'vitest'
import { exporterSlideCapacites, nomExportSlideCapacites } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// La slide Capacités métier rend la carte des capacités : une zone, ses capacités métier (ou îlots sans capacité métier), leur couverture.

type Niveau = 'zone' | 'quartier' | 'ilot' | 'capacite_metier'
const cap = (id: string, niveau: Niveau, parent: string | null, titre: string, surcharge: object = {}) => objets.capacite({ id, niveau, parent, titre, ...surcharge })
const app = (id: string, caps: [string, 'totale' | 'partielle'][]) =>
  objets.application({ id, titre: `Appli ${id}`, liens: caps.map(([cible, couverture]) => ({ type: 'sert', cible, couverture })) })

describe('exporterSlideCapacites : slide Capacités métier par le port RenduDocuments', () => {
  it('rend une tuile par capacité métier (ou îlot sans capacité métier) avec la couverture de la carte', async () => {
    const m = monde()
    await m.poser(
      cap('CAP-01', 'zone', null, 'Distribution'), cap('CAP-02', 'zone', null, 'Zone retirée', { statut: 'retiree' }),
      cap('CAP-10', 'quartier', 'CAP-01', 'Relation client'),
      cap('CAP-20', 'ilot', 'CAP-10', 'Prospection'), cap('CAP-22', 'ilot', 'CAP-10', 'Îlot sans capacité métier'),
      cap('CAP-30', 'capacite_metier', 'CAP-20', 'Qualifier un prospect'), cap('CAP-31', 'capacite_metier', 'CAP-20', 'Suivre un prospect'),
      app('APP-001', [['CAP-30', 'totale']]), app('APP-002', [['CAP-30', 'totale']]), app('APP-003', [['CAP-31', 'partielle']]),
    )
    const r = await exporterSlideCapacites(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideCapacites(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('capacites')
    expect(f?.contenu['zones']).toEqual([{
      nom: 'Distribution',
      capacites: [
        { nom: 'Qualifier un prospect', couverture: 'redondante' },
        { nom: 'Suivre un prospect', couverture: 'partielle' },
        { nom: 'Îlot sans capacité métier', couverture: 'sans_application' },
      ],
    }])
  })

  it('une carte vide s\'exporte telle quelle ; une erreur du rendu est relayée', async () => {
    const m = monde()
    expect((await exporterSlideCapacites(m.deps)()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['zones']).toEqual([])
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideCapacites(m.deps)()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
