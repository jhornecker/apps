import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import FiltresAccordeon from '~/components/socle/FiltresAccordeon.vue'
import { creerI18n } from '~/i18n/options'

const monter = (nombre: number, ouvertParDefaut?: boolean) =>
  mount(FiltresAccordeon, { props: { nombre, ...(ouvertParDefaut === undefined ? {} : { ouvertParDefaut }) }, slots: { default: '<label>Statut <select /></label>' }, global: { plugins: [creerI18n()] } })

describe('FiltresAccordeon', () => {
  it('fermé par défaut : en-tête, aucun filtre actif, volet inerte', () => {
    const w = monter(0)
    const bouton = w.get('button.entete')
    expect(bouton.attributes('aria-expanded')).toBe('false')
    expect(bouton.text()).toContain('Filtres')
    expect(bouton.text()).toContain('Aucun filtre actif')
    expect(w.find('.compteur').exists()).toBe(false)
    expect(w.get('.volet').attributes('inert')).toBeDefined()
    w.unmount()
  })

  it('le clic ouvre le volet puis le referme ; le bouton pointe vers lui', async () => {
    const w = monter(0)
    const bouton = w.get('button.entete')
    expect(bouton.attributes('aria-controls')).toBe(w.get('.volet').attributes('id'))
    await bouton.trigger('click')
    expect(bouton.attributes('aria-expanded')).toBe('true')
    expect(w.get('.volet').attributes('inert')).toBeUndefined()
    await bouton.trigger('click')
    expect(bouton.attributes('aria-expanded')).toBe('false')
    w.unmount()
  })

  it('le compteur dit combien de filtres sont actifs, au singulier comme au pluriel', () => {
    const un = monter(1)
    expect(un.get('.compteur').text()).toBe('1')
    expect(un.get('.resume').text()).toBe('1 filtre actif')
    const trois = monter(3)
    expect(trois.get('.resume').text()).toBe('3 filtres actifs')
    un.unmount()
    trois.unmount()
  })

  it('peut s\'ouvrir d\'emblée', () => {
    const w = monter(0, true)
    expect(w.get('button.entete').attributes('aria-expanded')).toBe('true')
    w.unmount()
  })
})
