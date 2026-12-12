import { describe, expect, it } from 'vitest'
import { creerEquipe, exporterSlideEquipes, nomExportSlideEquipes, trimestresDepuisDate } from '../src/index.ts'
import { avecEquipes, monde } from './outils.ts'

// La slide Équipes rend le référentiel des équipes : capacité par trimestre (internes, externes des équipes actives) et une carte par équipe.

describe('exporterSlideEquipes : slide Équipes par le port RenduDocuments', () => {
  it('trimestresDepuisDate : huit trimestres à partir de la date, en passant l\'année', () => {
    expect(trimestresDepuisDate('2026-11-15', 4)).toEqual(['2026-T4', '2027-T1', '2027-T2', '2027-T3'])
  })

  it('rend la capacité par trimestre (période respectée) et les cartes des équipes actives', async () => {
    const m = monde()
    const deps = avecEquipes(m, [])
    await creerEquipe(deps)({ libelle: 'Équipe Paiement', portefeuille: 'digital', personnes: 3, internes: 2, coutInternes: 180_000, externes: 1, coutExternes: 120_000 })
    await creerEquipe(deps)({ libelle: 'Équipe Données', portefeuille: 'data', personnes: 2, internes: 2, coutInternes: 100_000, debut: '2027-T1', fin: '2027-T2' })
    await creerEquipe(deps)({ libelle: 'Équipe Vide', personnes: 1 })
    const r = await exporterSlideEquipes(deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportSlideEquipes(m.horloge.aujourdhui()))
    const f = m.rendu.slidesObjet[0]
    expect(f?.type).toBe('equipe')
    const c = f?.contenu as { aire: { periodes: string[]; series: { nom: string; valeurs: number[] }[] }; equipes: { nom: string; portefeuille: string | null; internes: number; externes: number; cout_annuel_k: number | null }[] }
    expect(c.aire.periodes).toHaveLength(8)
    expect(c.aire.series.map((s) => s.nom)).toEqual(['Internes', 'Externes'])
    expect(c.aire.series[0]?.valeurs.every((v) => v >= 2)).toBe(true)
    expect(c.equipes).toEqual([
      { nom: 'Équipe Paiement', portefeuille: 'Digital', internes: 2, externes: 1, cout_annuel_k: 300 },
      { nom: 'Équipe Données', portefeuille: 'Data', internes: 2, externes: 0, cout_annuel_k: 100 },
      { nom: 'Équipe Vide', portefeuille: null, internes: 0, externes: 0, cout_annuel_k: null },
    ])
  })

  it('aucune équipe : la slide s\'exporte vide ; une erreur du rendu est relayée', async () => {
    const m = monde()
    const deps = avecEquipes(m, [])
    expect((await exporterSlideEquipes(deps)()).ok).toBe(true)
    expect(m.rendu.slidesObjet[0]?.contenu['equipes']).toEqual([])
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterSlideEquipes(deps)()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
  })
})
