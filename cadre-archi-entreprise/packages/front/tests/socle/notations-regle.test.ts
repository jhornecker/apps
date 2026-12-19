import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import NotationsRegle from '~/components/fiches/NotationsRegle.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { creerI18n } from '~/i18n/options'

// Rejeu 19/12 (B3) : la fiche d'une règle liste les applications qui la notent, avec leur verdict.
describe('NotationsRegle', () => {
  it('liste les applications et leur verdict ; dit où poser un verdict quand il n\'y en a pas', () => {
    const global = { plugins: [creerI18n()], components: { IdLink }, stubs: { IdLink: { props: ['id', 'titre'], template: '<a>{{ id }}</a>' } } }
    const w = mount(NotationsRegle, { props: { notations: [{ application: 'APP-015', titre: 'Portail', niveau: 'non_conforme' }] }, global })
    expect(w.text()).toContain('Applications qui notent cette règle (1)')
    expect(w.text()).toContain('APP-015')
    expect(w.text()).toContain('Non conforme')
    const vide = mount(NotationsRegle, { props: { notations: [] }, global })
    expect(vide.text()).toContain('Aucune application')
  })
})
