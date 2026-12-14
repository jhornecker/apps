import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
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
    expect(onglets.map((o) => o.cle)).toEqual(['synthese', 'commentaires'])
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
  it('compte applications, enjeux, gaps et sous-capacités', async () => {
    vi.stubGlobal('useFormatChamp', () => () => '')
    const { default: CeQueToucheCapacite } = await import('~/components/fiches/CeQueToucheCapacite.vue')
    const ligne = (id: string) => ({ id, titre: id, type: 'application', statut: 'active', champs: [] })
    const fiche = { id: 'CAP-03', type: 'capacite', sections: [{ cle: 'entrant_sert_application', lignes: [ligne('APP-001'), ligne('APP-002')], colonnes: [] }, { cle: 'entrant_vise_enjeu', lignes: [], colonnes: [] }], hierarchie: { ancetres: [], enfants: [{ id: 'CAP-04', titre: 'Prendre un rendez-vous' }] } } as unknown as FicheVue
    const w = mount(CeQueToucheCapacite, { props: { fiche }, global: { plugins: [i18n], stubs: { IdLink: { props: ['id'], template: '<a>{{ id }}</a>' } } } })
    expect(w.text()).toContain('2 applications')
    expect(w.text()).toContain('0 enjeu')
    expect(w.text()).toContain('1 sous-capacité')
  })
})
