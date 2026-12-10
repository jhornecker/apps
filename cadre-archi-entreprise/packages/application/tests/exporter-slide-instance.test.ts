import { describe, expect, it } from 'vitest'
import { exporterSlideInstance, nomExportSlideInstance } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// La slide d'instance rend l'ordre du jour de la revue : ADR inscrits dans leur ordre, initiatives traitées, décisions par état, livrables.

describe('exporterSlideInstance : slide d\'une instance par le port RenduDocuments', () => {
  it('rend l\'ordre du jour de la revue : ADR inscrits dans l\'ordre, initiatives traitées, états, actions', async () => {
    const m = monde()
    await m.poser(
      objets.revue({
        ordreDuJourValideLe: '2026-12-01', membres: ['a.durand', 'b.martin'],
        actions: [{ libelle: 'Relancer', responsable: 'a.durand', echeance: '2026-12-20', statut: 'a_faire' }],
        liens: [{ type: 'traite', cible: 'INI-001', sujet: 'information' }],
      }),
      objets.initiative({ id: 'INI-001', titre: 'Refonte contrats' }),
      objets.adr({ id: 'ADR-002', titre: 'Second', statut: 'soumise', liens: [{ type: 'inscrit_a', cible: 'REV-2026-12', ordre: 2, dureeMin: 20 }] }),
      objets.adr({ id: 'ADR-001', titre: 'Premier', statut: 'acceptee', liens: [{ type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: 30 }] }),
      objets.adr({ id: 'ADR-003', titre: 'Hors revue' }),
    )
    const r = await exporterSlideInstance(m.deps)({ revue: 'REV-2026-12' })
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideInstance('REV-2026-12', m.horloge.aujourdhui()))
    const c = m.rendu.slidesObjet[0]?.contenu ?? {}
    expect((c['sujets'] as { sujet: string; type: string; duree_min: number | null; etat?: string }[]).map((s) => [s.sujet, s.type, s.duree_min, s.etat])).toEqual([
      ['ADR-001 · Premier', 'decision', 30, 'acceptee'], ['ADR-002 · Second', 'decision', 20, 'soumise'], ['INI-001 · Refonte contrats', 'initiative', undefined, undefined],
    ])
    expect(c['issues']).toEqual([{ statut: 'acceptee', nombre: 1 }, { statut: 'soumise', nombre: 1 }])
    expect(c).toMatchObject({ date: '2026-12-03', duree_min: 90, membres: 2, ordre_du_jour_valide_le: '2026-12-01', pack_envoye_le: null, actions_a_suivre: 1 })
  })

  it('une revue inconnue ou un identifiant invalide est refusé ; une erreur du rendu est relayée', async () => {
    const m = monde()
    await m.poser(objets.revue())
    expect(await exporterSlideInstance(m.deps)({ revue: 'REV-2030-01' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await exporterSlideInstance(m.deps)({ revue: 'x' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'revue' } })
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideInstance(m.deps)({ revue: 'REV-2026-12' })).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
