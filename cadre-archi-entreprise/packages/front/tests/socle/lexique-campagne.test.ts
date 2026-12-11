import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import LexiqueCampagne from '~/components/budget/campagne/LexiqueCampagne.vue'
import { creerI18n } from '~/i18n/options'

const monter = (annuelle: boolean) => mount(LexiqueCampagne, { props: { annuelle }, global: { plugins: [creerI18n()] } })

describe('LexiqueCampagne', () => {
  it('un « i » discret, la bulle ne s\'ouvre qu\'au survol ou au clic', async () => {
    const w = monter(true)
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    await w.get('button.i').trigger('click')
    const texte = w.get('[role="tooltip"]').text()
    expect(texte).toContain('retenue')
    expect(texte).toContain('planifiée')
    expect(texte).toContain('reliquat')
    await w.trigger('mouseleave')
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
  })
  it('période : planifiée et non retenue, pas de reliquat', async () => {
    const w = monter(false)
    await w.get('button.i').trigger('click')
    expect(w.get('[role="tooltip"]').text()).not.toContain('reliquat')
  })
})
