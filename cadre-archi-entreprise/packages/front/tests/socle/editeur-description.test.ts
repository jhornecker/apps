import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import EditeurDescription from '~/components/socle/EditeurDescription.vue'
import { creerI18n } from '~/i18n/options'

const monter = (modelValue: string) => mount(EditeurDescription, { props: { id: 'e-corps', modelValue }, global: { plugins: [creerI18n()] }, attachTo: document.body })

describe('EditeurDescription (éditeur de description commun)', () => {
  it('montre le markdown mis en forme, avec sa barre d\'outils', async () => {
    const w = monter('Bonjour **monde**\n\n- un\n- deux')
    await flushPromises()
    expect(w.find('.tiptap strong').text()).toBe('monde')
    expect(w.findAll('.tiptap li')).toHaveLength(2)
    expect(w.findAll('[role="toolbar"] button').map((b) => b.text())).toEqual(['Gras', 'Italique', 'Titre', 'Liste', 'Liste numérotée', 'Lien'])
    w.unmount()
  })

  it('rend la valeur en markdown quand on met en forme', async () => {
    const w = monter('Bonjour')
    await flushPromises()
    await w.findAll('[role="toolbar"] button')[3]?.trigger('click')
    await flushPromises()
    const emis = w.emitted('update:modelValue')
    expect(String(emis?.[emis.length - 1]?.[0])).toContain('- Bonjour')
    w.unmount()
  })
})
