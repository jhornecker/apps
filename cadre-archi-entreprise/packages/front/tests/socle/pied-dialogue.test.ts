import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import { creerI18n } from '~/i18n/options'

describe('PiedDialogue (TECH-E02-F10)', () => {
  it('« Annuler » par défaut, « Valider » soumet et se désactive pendant l’envoi ; Annuler est annoncé', async () => {
    const w = mount(PiedDialogue, { props: { valider: 'Créer', envoi: true }, global: { plugins: [creerI18n()] } })
    const [annuler, valider] = w.findAll('button')
    expect(annuler?.text()).toBe('Annuler')
    expect(valider?.attributes('type')).toBe('submit')
    expect(valider?.text()).toBe('Créer')
    expect(valider?.attributes('disabled')).toBeDefined()
    await annuler?.trigger('click')
    expect(w.emitted('annule')).toHaveLength(1)
    await w.setProps({ envoi: false, annuler: 'Fermer' })
    expect(w.findAll('button')[0]?.text()).toBe('Fermer')
    expect(w.findAll('button')[1]?.attributes('disabled')).toBeUndefined()
  })
})
