import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PisteTrimestres from '~/components/roadmap/PisteTrimestres.vue'
import { creerI18n } from '~/i18n/options'

const global = { plugins: [creerI18n()] }
const TRIMESTRES = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const bandes = [{ cle: 'digital', lignes: 3, aria: 'Bande Digital' }, { cle: 'data', lignes: 0, aria: 'Bande Data' }]
const monter = (props: Record<string, unknown> = {}) => mount(PisteTrimestres, {
  props: { annee: 2027, trimestres: TRIMESTRES, bandes, ...props }, global,
  slots: {
    etiquette: '<template #etiquette="{ bande }"><strong>{{ bande.cle }}</strong></template>',
    bande: '<template #bande="{ bande, rangee }"><i class="bloc" :data-bande="bande.cle" :data-rangee="rangee" /></template>',
    vide: 'Rien à montrer',
  },
})

describe('PisteTrimestres (extraite de la vue simplifiée, F09)', () => {
  it('huit trimestres, une étiquette par bande, groupes nommés pour les lecteurs d\'écran', () => {
    const w = monter()
    expect(w.findAll('.trimestre')).toHaveLength(8)
    expect(w.findAll('.etiquette-bande').map((e) => e.text())).toEqual(['digital', 'data'])
    expect(w.findAll('.etiquette-bande').map((e) => e.attributes('aria-label'))).toEqual(['Bande Digital', 'Bande Data'])
  })

  it('chaque bande reçoit sa première rangée : au moins deux rangées par bande, séparateur entre les bandes', () => {
    const w = monter()
    expect(w.findAll('.bloc').map((b) => [b.attributes('data-bande'), b.attributes('data-rangee')])).toEqual([['digital', '1'], ['data', '4']])
    expect(w.findAll('.separateur')).toHaveLength(1)
    const petite = monter({ bandes: [{ cle: 'a', lignes: 0, aria: 'A' }, { cle: 'b', lignes: 1, aria: 'B' }] })
    expect(petite.findAll('.bloc').map((b) => b.attributes('data-rangee'))).toEqual(['1', '3'])
  })

  it('état vide : le message du slot, aucune bande requise', () => {
    expect(monter().find('.rien').exists()).toBe(false)
    const w = monter({ vide: true })
    expect(w.get('.rien').text()).toBe('Rien à montrer')
  })
})
