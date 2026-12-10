import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import EtapesExercice from '~/components/budget/EtapesExercice.vue'
import FenetreEnveloppe from '~/components/budget/FenetreEnveloppe.vue'
import { creerI18n } from '~/i18n/options'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

const i18n = creerI18n()
const ligne: LigneEcartEquipesApi = { portefeuille: 'digital', libelle: 'Digital', coutTrimestre: 195_000, equipesSansCout: 0, etpInternes: 6, coutAnnuel: 780_000, capaciteAnnuelle: null, ecartAnnuel: null, capaciteTrimestre: null, ecart: null, statut: 'capacite_non_fixee' }
const monter = (enveloppeK: number | null, l: LigneEcartEquipesApi | undefined = ligne) =>
  mount(FenetreEnveloppe, { props: { libelle: 'Digital', enveloppeK, ligne: l, trimestre: '2027-T3' }, global: { plugins: [i18n] } })

describe('fenêtre d\'enveloppe : le voyant suit la saisie', () => {
  it('vert, rouge puis gris selon l\'enveloppe annuelle ÷ 4 et le staffing du trimestre', async () => {
    const w = monter(900)
    expect(w.get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--vert')
    await w.get('[data-testid="saisie-enveloppe"]').setValue('700')
    expect(w.get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--rouge')
    expect(w.text()).toContain('6 ETP')
    await w.get('[data-testid="saisie-enveloppe"]').setValue('')
    expect(w.get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--gris')
  })
  it('sans coût d\'équipes connu, le voyant reste gris', () => {
    expect(monter(900, { ...ligne, coutTrimestre: null, statut: 'cout_non_renseigne' }).get('[data-testid="voyant-enveloppe"]').classes()).toContain('voyant--gris')
  })
  it('enregistrer annonce l\'enveloppe saisie en k€', async () => {
    const w = monter(null)
    await w.get('[data-testid="saisie-enveloppe"]').setValue('1 000')
    expect(w.get('[data-testid="saisie-enveloppe"]').attributes('aria-invalid')).toBe('true')
    await w.get('[data-testid="saisie-enveloppe"]').setValue('1000,5')
    w.getComponent({ name: 'Dialogue' }).vm.$emit('soumet')
    expect(w.emitted('valider')?.[0]).toEqual([1000.5])
  })
})

describe('étapes de l\'exercice budgétaire', () => {
  it('quatre étapes, l\'étape courante est marquée, un clic annonce le choix', async () => {
    const w = mount(EtapesExercice, { props: { etape: 'arbitrage' }, global: { plugins: [i18n] } })
    expect(w.findAll('button')).toHaveLength(4)
    expect(w.get('[data-testid="etape-arbitrage"]').attributes('aria-current')).toBe('step')
    await w.get('[data-testid="etape-suivi"]').trigger('click')
    expect(w.emitted('choisir')?.[0]).toEqual(['suivi'])
  })
})
