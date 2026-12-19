import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Onglets from '~/components/socle/Onglets.vue'
import { creerI18n } from '~/i18n/options'

const onglets = [
  { cle: 'a', libelle: 'Synthèse' },
  { cle: 'b', libelle: 'Planning et budget', compteur: 2 },
  { cle: 'c', libelle: 'Échanges' },
]
const monter = (modelValue = 'b') => mount(Onglets, { props: { onglets, modelValue, etiquette: 'Sections' }, global: { plugins: [creerI18n()] }, attachTo: document.body })

afterEach(() => vi.unstubAllGlobals())

describe('Onglets : largeur étroite (variante B)', () => {
  it('sous 40 rem : un sélecteur « Section (2 sur 3) » remplace la rangée, tout reste accessible', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    const w = monter()
    await w.vm.$nextTick()
    await new Promise((r) => setTimeout(r, 0))
    expect(w.find('.section-compte').text()).toBe('Section (2 sur 3)')
    const options = w.findAll('select.section-choix option').map((o) => o.text())
    expect(options).toEqual(['Synthèse', 'Planning et budget (2)', 'Échanges'])
    await w.get('select.section-choix').setValue('c')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['c'])
    w.unmount()
  })

  it('largeur normale : la rangée d\'onglets est là, sans sélecteur de section', async () => {
    const w = monter()
    await w.vm.$nextTick()
    expect(w.findAll('[role=tab]')).toHaveLength(3)
    expect(w.find('.section').exists()).toBe(false)
    w.unmount()
  })
})
