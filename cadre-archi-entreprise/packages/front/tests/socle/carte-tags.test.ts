import { describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import tags from '~/locales/fr/tags.json'
import CarteTags from '~/components/fiches/CarteTags.vue'

const i18n = createI18n({ legacy: false, locale: 'fr', messages: { fr: { tags } }, missingWarn: false, fallbackWarn: false })

describe('CarteTags : combobox au clavier et empreinte', () => {
  const lire = vi.fn(async (c: string) => (c.startsWith('objets?') ? [{ id: 'INI-001' }, { id: 'INI-002' }] : { objet: { tags: c.endsWith('INI-002') ? ['Impact : logistique'] : [] }, empreinte: 'v1' }))
  let finir: () => void = () => undefined
  const ecrire = vi.fn(() => new Promise<void>((r) => { finir = r }))
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  const fiche = { id: 'INI-001', type: 'initiative', brut: { tags: [] }, modifiable: ['tags'], empreinte: 'v1' }
  const monter = () => mount(CarteTags, { props: { fiche: fiche as never }, global: { plugins: [i18n], stubs: { Carte: { template: '<div><slot /></div>' } } } })

  it('lie la liste au champ, annonce l\'option active et écrit une seule fois avec l\'empreinte', async () => {
    const w = monter()
    await flushPromises()
    const champ = w.find('input[role="combobox"]')
    await champ.setValue('Impact : lo')
    await champ.trigger('input')
    expect(champ.attributes('aria-expanded')).toBe('true')
    const liste = w.find('[role="listbox"]')
    expect(champ.attributes('aria-controls')).toBe(liste.attributes('id'))
    await champ.trigger('keydown', { key: 'ArrowDown' })
    const options = w.findAll('[role="option"]')
    expect(champ.attributes('aria-activedescendant')).toBe(options[1]?.attributes('id'))
    expect(options[1]?.attributes('aria-selected')).toBe('true')
    await champ.trigger('keydown', { key: 'ArrowUp' })
    await champ.trigger('keydown', { key: 'Enter' })
    await champ.trigger('keydown', { key: 'Enter' })
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierObjet', 'POST', { id: 'INI-001', champs: { tags: ['Impact : logistique'] }, empreinte: 'v1' })
    finir()
    await flushPromises()
  })

  it('Échap ferme la liste, qui se ferme aussi quand le champ perd le focus', async () => {
    const w = monter()
    await flushPromises()
    const champ = w.find('input[role="combobox"]')
    await champ.setValue('log')
    await champ.trigger('input')
    await champ.trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="listbox"]').exists()).toBe(false)
    await champ.trigger('keydown', { key: 'ArrowDown' })
    expect(w.find('[role="listbox"]').exists()).toBe(true)
    await champ.trigger('blur')
    expect(w.find('[role="listbox"]').exists()).toBe(false)
  })
})
