import { describe, expect, it } from 'vitest'
import { exporterSlideGaps, matriceGaps, nomExportSlideGaps } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// La slide Gaps rend la matrice des gaps : un gap par ligne sous son enjeu, priorité, couverture, échéance.

const jeu = async () => {
  const m = monde()
  await m.poser(
    objets.enjeu({ id: 'ENJ-02', titre: 'Distribution et partenaires' }),
    objets.gap({ id: 'G-03', titre: 'Souscription manuelle', priorite: 'haute', echeance: '2027-12-31', liens: [{ type: 'sert', cible: 'ENJ-02' }] }),
    objets.gap({ id: 'G-04', titre: 'Pas de vue client', priorite: 'basse', statut: 'resorbe' }),
    objets.initiative({ id: 'INI-001', liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }] }),
  )
  return m
}

describe('exporterSlideGaps : slide Gaps par le port RenduDocuments', () => {
  it('rend les mêmes gaps que la matrice : groupe par enjeu, couverture, résorbé gardé, échéance', async () => {
    const m = await jeu()
    const r = await exporterSlideGaps(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideGaps(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('gap')
    const lignes = (f?.contenu['lignes'] ?? []) as { fondation: string; gap: string; priorite: string; couverture: string; echeance: string | null }[]
    expect(lignes).toEqual([
      { fondation: 'Distribution et partenaires', gap: 'Souscription manuelle', priorite: 'haute', couverture: 'couvert', echeance: '2027-12-31' },
      { fondation: 'Sans enjeu', gap: 'Pas de vue client', priorite: 'basse', couverture: 'resorbe', echeance: null },
    ])
    const lecture = await matriceGaps(m.deps)({})
    expect(lecture.ok && lecture.valeur.groupes.flatMap((g) => g.gaps.map((x) => x.id))).toEqual(['G-03', 'G-04'])
  })

  it('une erreur du rendu est relayée ; une matrice vide s\'exporte telle quelle', async () => {
    const m = monde()
    expect((await exporterSlideGaps(m.deps)()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['lignes']).toEqual([])
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideGaps(m.deps)()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
