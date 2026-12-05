import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Infobulle from '~/components/socle/Infobulle.vue'

const monter = (props: Record<string, unknown> = {}) =>
  mount(Infobulle, { props: { titre: 'Détail', lignes: [{ libelle: 'Structure', valeur: '1 500' }], liste: ['DIG', 'FIN'], titreListe: 'Portefeuilles', ...props }, slots: { default: '<span class="cible">⚠</span>' }, attachTo: document.body })

describe('Infobulle (F08)', () => {
  it('fermée au départ : seule la cible est rendue, sans aria-describedby', () => {
    const w = monter()
    expect(w.find('.cible').exists()).toBe(true)
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    expect(w.attributes('aria-describedby')).toBeUndefined()
  })

  it('le survol ouvre la bulle, reliée à la cible par aria-describedby ; la sortie la ferme', async () => {
    const w = monter()
    await w.trigger('mouseenter')
    const bulle = w.find('[role="tooltip"]')
    expect(bulle.exists()).toBe(true)
    expect(w.attributes('aria-describedby')).toBe(bulle.attributes('id'))
    expect(bulle.text()).toContain('Détail')
    expect(bulle.text()).toContain('Structure')
    expect(bulle.text()).toContain('1 500')
    expect(bulle.text()).toContain('Portefeuilles')
    expect(bulle.findAll('.element').map((e) => e.text())).toEqual(['DIG', 'FIN'])
    await w.trigger('mouseleave')
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
  })

  it('le focus ouvre la bulle, Échap la ferme', async () => {
    const w = monter()
    expect(w.attributes('tabindex')).toBe('0')
    await w.trigger('focusin')
    expect(w.find('[role="tooltip"]').exists()).toBe(true)
    await w.trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    await w.trigger('focusin')
    await w.trigger('focusout')
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
  })

  it('`focalisable: false` : pas de tabindex ajouté (la cible est déjà un bouton) ; le focus de la cible ouvre quand même', async () => {
    const w = monter({ focalisable: false })
    expect(w.attributes('tabindex')).toBeUndefined()
    await w.find('.cible').trigger('focusin')
    expect(w.find('[role="tooltip"]').exists()).toBe(true)
  })

  it('n\'interprète jamais le HTML des textes', async () => {
    const w = monter({ titre: '<b>x</b>', lignes: [], liste: [] })
    await w.trigger('mouseenter')
    expect(w.find('[role="tooltip"] b').exists()).toBe(false)
    expect(w.find('[role="tooltip"]').text()).toContain('<b>x</b>')
  })
})
