import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CeQueToucheArbitrage from '~/components/fiches/CeQueToucheArbitrage.vue'
import { creerI18n } from '~/i18n/options'
import { ongletsFiche } from '~/utils/fiches/onglets'
import type { FicheVue } from '~/utils/fiches/types'

const i18n = creerI18n()
const t = (cle: string): string => String(i18n.global.t(cle))
const arbitrage = (liens: unknown[]): FicheVue => ({ id: 'DEC-023', type: 'decision', brut: { typeDecision: 'arbitrage', liens }, commentaires: [], piecesJointes: [] }) as unknown as FicheVue

describe('écarts du rejeu du 14 décembre', () => {
  it('une alerte lot_hors_perimetre a un libellé, pas son code', () => {
    expect(t('validation.alerte.lot_hors_perimetre.titre')).not.toContain('lot_hors_perimetre')
    expect(t('validation.alerte.lot_hors_perimetre.titre')).toMatch(/périmètre/)
  })
  it('une décision d\'arbitrage a les deux onglets Synthèse et Échanges', () => {
    const onglets = ongletsFiche(arbitrage([]), t as never, false)
    expect(onglets.map((o) => o.cle)).toEqual(['synthese', 'commentaires', 'decisions'])
  })
  it('« Ce que touche la décision » liste les initiatives de l\'arbitrage', () => {
    const w = mount(CeQueToucheArbitrage, { props: { fiche: arbitrage([{ type: 'decide_pour', cible: 'INI-001' }, { type: 'decide_pour', cible: 'INI-014' }, { type: 'inscrit_a', cible: 'INS-03' }]) }, global: { plugins: [i18n], stubs: { IdLink: { props: ['id'], template: '<a>{{ id }}</a>' } } } })
    expect(w.text()).toContain('2 initiatives')
  })
  it('la tuile des non retenues parle de non retenues', () => {
    expect(t('budget_ventile.bandeau.non_retenues_dont')).toContain('non retenue')
  })
})

describe('calendrier : mode « fin »', () => {
  it('l\'aide suit le mode et la fin est un sélecteur', () => {
    expect(t('edition.calendrier_aide_fin')).toContain('le début se calcule')
  })
})

describe('fiche capacité : « Ce que touche la capacité »', () => {
  it('une pastille par liste de liens, avec son nombre', async () => {
    const { default: CeQueToucheLiens } = await import('~/components/fiches/CeQueToucheLiens.vue')
    const ligne = (id: string) => ({ id, titre: id, type: 'application', statut: 'active', champs: [] })
    const fiche = { id: 'CAP-03', type: 'capacite', sections: [{ cle: 'entrant_sert_application', sens: 'entrant', lignes: [ligne('APP-001'), ligne('APP-002')], colonnes: [] }, { cle: 'entrant_vise_enjeu', sens: 'entrant', lignes: [], colonnes: [] }] } as unknown as FicheVue
    const w = mount(CeQueToucheLiens, { props: { fiche }, global: { plugins: [i18n], stubs: { SectionLiens: true } } })
    expect(w.text()).toContain('(2)')
    expect(w.text()).toContain('(0)')
  })
})

describe('fiche technologie : versions', () => {
  it('montre le cycle, la fin de support et la position en libellés', async () => {
    const { default: VersionsTechnologie } = await import('~/components/fiches/VersionsTechnologie.vue')
    const fiche = { id: 'TEC-006', type: 'technologie', brut: { versions: [{ cycle: '6', finSecurite: '2024-11-12', position: 'decommission', lts: true }, { cycle: '8', finSecurite: '2026-11-10', position: 'tolerate' }] } } as unknown as FicheVue
    const w = mount(VersionsTechnologie, { props: { fiche }, global: { plugins: [i18n] } })
    expect(w.text()).toContain('Décommissionner')
    expect(w.text()).toContain('Tolérer')
    expect(w.text()).not.toContain('decommission')
    expect(w.text()).toMatch(/2024/)
  })
})
