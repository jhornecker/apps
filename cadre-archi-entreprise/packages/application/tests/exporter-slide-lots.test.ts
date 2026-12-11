import { describe, expect, it } from 'vitest'
import { AssistantFactice, exporterSlideLots, JournalIaMemoire, nomExportSlideLots } from '../src/index.ts'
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

  describe('conflits de dates et zone de droite', () => {
    const poserConflit = async (m: ReturnType<typeof monde>) => m.poser(
      objets.application(),
      ini('INI-001', { priorite: 'p1', demarrage: '2028-T1', lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier', dureeTrimestres: 2 }], compteurLots: 1 }),
      ini('INI-004', { demarrage: '2027-T1', dureeTrimestres: 2, liens: [{ type: 'depend_de', cible: 'INI-001', criticite: 'bloquante' }] }),
    )

    it('marque la carte en conflit et, sans assistant, la zone de droite reprend les faits (non rédigés par l\'IA)', async () => {
      const m = monde()
      await poserConflit(m)
      const r = await exporterSlideLots(avecEquipes(m, []))()
      expect(r.ok).toBe(true)
      const c = m.rendu.slidesObjet[0]?.contenu as { lecture: string[]; lecture_par_ia: boolean; vagues: { lots: { titre: string; conflit?: string }[] }[] }
      expect(c.lecture_par_ia).toBe(false)
      expect(c.lecture.join('\n')).toContain('INI-001 doit précéder INI-004')
      expect(c.vagues.flatMap((v) => v.lots).find((l) => l.titre.startsWith('INI-004'))?.conflit).toBe('INI-001 démarre 4 trim. trop tard')
    })

    it('avec l\'assistant : sa lecture remplace les faits, l\'appel est tracé ; en quota, retour aux faits', async () => {
      const m = monde()
      await poserConflit(m)
      const traces = new JournalIaMemoire()
      const assistant = new AssistantFactice([JSON.stringify({ lecture: ['INI-001 arrive trop tard pour INI-004.'] })])
      await exporterSlideLots({ ...avecEquipes(m, []), assistant, traces })()
      expect(m.rendu.slidesObjet[0]?.contenu).toMatchObject({ lecture: ['INI-001 arrive trop tard pour INI-004.'], lecture_par_ia: true })
      expect(traces.traces[0]).toMatchObject({ usage: 'lecture_ordre', statut: 'ok' })
      expect(assistant.demandes[0]?.donnees[1]?.contenu).toContain('INI-001 doit précéder INI-004')
      const m2 = monde()
      await poserConflit(m2)
      await exporterSlideLots({ ...avecEquipes(m2, []), assistant: new AssistantFactice([{ code: 'quota_atteint' }]) })()
      expect(m2.rendu.slidesObjet[0]?.contenu).toMatchObject({ lecture_par_ia: false })
    })
  })
})
