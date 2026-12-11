import { describe, expect, it } from 'vitest'
import { donneesSlideGantt, exporterSlideGantt, lireRoadmapVues, moisDuTrimestre, nomExportSlideGantt, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// La slide Roadmap mensuelle rend la lecture de l'écran Roadmap : une barre par initiative sur la fenêtre de huit trimestres.

const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }] })
const avec = (m: Monde) => ({ ...m.deps, portefeuilles: PARAM, extensions: ['architecture'] as never })
const ini = (id: string, portefeuille: string | null, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille, origine: 'metier', ...surcharge })

describe('moisDuTrimestre', () => {
  it('premier et dernier mois d\'un trimestre', () => {
    expect([moisDuTrimestre('2027-T1', 'debut'), moisDuTrimestre('2027-T1', 'fin'), moisDuTrimestre('2027-T4', 'debut'), moisDuTrimestre('2027-T4', 'fin')]).toEqual(['2027-01', '2027-03', '2027-10', '2027-12'])
  })
})

describe('exporterSlideGantt : frise mensuelle par le port RenduDocuments', () => {
  it('rend une barre par initiative datée sur la fenêtre de la lecture, groupée comme l\'écran', async () => {
    const m = monde()
    await m.poser(
      ini('INI-009', 'digital', { demarrage: '2027-T3', dureeTrimestres: 2, priorite: 'p1' }),
      ini('INI-041', 'finance', { demarrage: '2027-T2', dureeTrimestres: 12, priorite: 'p2' }),
      ini('INI-050', 'finance', { dateSouhaitee: '2027-T1', priorite: 'p3' }),
    )
    const r = await exporterSlideGantt(avec(m))()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideGantt(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('gantt')
    const c = f?.contenu as { debut: string; nb_mois: number; groupes: { nom: string; barres: { libelle: string; debut: string; fin: string }[] }[]; note?: string }
    expect(c.debut).toBe('2027-01')
    expect(c.nb_mois).toBe(24)
    expect(c.groupes.map((g) => [g.nom, g.barres.map((b) => [b.libelle, b.debut, b.fin])])).toEqual([
      ['P1', [['INI-009 Initiative INI-009', '2027-07', '2027-12']]],
      ['P2', [['INI-041 Initiative INI-041', '2027-04', '2028-12']]],
    ])
    expect(c.note).toBeUndefined()
    const lecture = await lireRoadmapVues(avec(m))()
    expect(lecture.ok && lecture.valeur.bandes.flatMap((b) => b.lignes.map((l) => l.initiative))).toEqual(['INI-009', 'INI-041'])
  })

  it('au-delà de 18 barres la slide garde les premières et le dit dans une note', () => {
    const lignes = Array.from({ length: 25 }, (_, i) => ({ initiative: `INI-${String(i + 1).padStart(3, '0')}`, titre: 'T', portefeuille: 'digital', priorite: 'p1', teinte: 0, debut: '2027-T1', duree: 2, fin: '2027-T2', horsFenetre: false, situation: null, dependances: null, lots: [] }))
    const lecture = { fenetre: { annee: 2027, trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4'], annees: [2027, 2028] }, budget: null, bandes: [{ genre: 'portefeuille', code: 'digital', lignes }], aDater: [], metro: { bandes: [], liens: [] }, capacitaire: { etp: null, groupes: [], sansEquipe: null, nonReconnues: [] } }
    const f = donneesSlideGantt(lecture as never, new Map([['digital', 'Digital']]), '2026-12-10')
    const c = f.contenu as { groupes: { barres: unknown[] }[]; note: string }
    expect(c.groupes.flatMap((g) => g.barres)).toHaveLength(10)
    expect(c.note).toBe('10 initiatives sur 25 affichées, dans l\'ordre de l\'écran.')
  })

  it('une roadmap vide s\'exporte telle quelle ; une erreur du rendu est relayée', async () => {
    const m = monde()
    expect((await exporterSlideGantt(avec(m))()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['groupes']).toEqual([])
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideGantt(avec(m))()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
