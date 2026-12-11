import { describe, expect, it } from 'vitest'
import { exporterSlideLots, nomExportSlideLots } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

// La slide Lots par vague rend l'ordre de construction : une vague par niveau, une carte par initiative, regroupées quand elles sont adhérentes.

const touche = (app: string, nature = 'modifie') => ({ type: 'touche', cible: app, nature })
const ini = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })

describe('exporterSlideLots : slide Lots par vague par le port RenduDocuments', () => {
  it('rend les niveaux de l\'ordre de construction : vagues, portefeuille, démarrage, prérequis, regroupement', async () => {
    const m = monde()
    await m.poser(
      objets.application(), objets.application({ id: 'APP-002' }),
      ini('INI-001', { priorite: 'p1', demarrage: '2027-T1', liens: [touche('APP-001', 'decommissionne')], lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier', dureeTrimestres: 2 }], compteurLots: 1 }),
      ini('INI-002', { priorite: 'p1', liens: [touche('APP-001')] }),
      ini('INI-004', { demarrage: '2027-T3', dureeTrimestres: 2, liens: [touche('APP-002'), { type: 'depend_de', cible: 'INI-001', criticite: 'bloquante' }] }),
    )
    const deps = avecEquipes(m, [])
    const r = await exporterSlideLots(deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideLots(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('lots')
    const vagues = (f?.contenu['vagues'] ?? []) as { titre: string; ton: string; lots: { titre: string; portefeuille: string | null; demarrage: string | null; attend: number; regroupee: boolean }[] }[]
    expect(vagues.map((v) => [v.titre, v.ton, v.lots.map((l) => l.titre)])).toEqual([
      ['Vague 1', 'noir', ['INI-001 · Initiative INI-001', 'INI-002 · Initiative INI-002']],
      ['Vague 2', 'bleu', ['INI-004 · Initiative INI-004']],
    ])
    expect(vagues[0]?.lots[0]).toEqual({ titre: 'INI-001 · Initiative INI-001', portefeuille: 'Digital', demarrage: '2027-T1', attend: 0, regroupee: true })
    expect(vagues[1]?.lots[0]).toEqual({ titre: 'INI-004 · Initiative INI-004', portefeuille: 'Digital', demarrage: '2027-T3', attend: 1, regroupee: false })
  })

  it('sans ordre à rendre la slide s\'exporte vide ; une erreur du rendu est relayée', async () => {
    const m = monde()
    expect((await exporterSlideLots(avecEquipes(m, []))()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['vagues']).toEqual([])
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideLots(avecEquipes(m, []))()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
