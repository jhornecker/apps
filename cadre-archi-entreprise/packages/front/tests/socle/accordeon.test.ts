import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Accordeon from '~/components/socle/Accordeon.vue'

const monter = (props: Record<string, unknown> = {}) => mount(Accordeon, { props: { titre: 'Alertes', ...props }, slots: { default: '<p class="contenu">Détail</p>' } })

describe('Accordeon (socle, L6)', () => {
  it('fermé par défaut : volet inerte, bouton lié au volet', () => {
    const w = monter()
    expect(w.get('button.entete').attributes('aria-expanded')).toBe('false')
    expect(w.get('.volet').attributes('inert')).toBeDefined()
    expect(w.get('button.entete').attributes('aria-controls')).toBe(w.get('.volet').attributes('id'))
    expect(w.find('.compteur').exists()).toBe(false)
  })

  it('ouvertParDefaut : ouvert au montage, compteur et résumé affichés', () => {
    const w = monter({ ouvertParDefaut: true, compteur: '3', resume: 'trimestres' })
    expect(w.get('button.entete').attributes('aria-expanded')).toBe('true')
    expect(w.get('.volet').attributes('inert')).toBeUndefined()
    expect(w.get('.compteur').text()).toBe('3')
    expect(w.get('.resume').text()).toBe('trimestres')
  })

  it('slot `icone` facultatif : rendu dans le bouton, après le chevron et avant le titre ; rien sans lui', () => {
    expect(monter().get('button.entete').findAll('svg')).toHaveLength(1)
    const w = mount(Accordeon, { props: { titre: 'Source' }, slots: { icone: '<svg class="info" aria-hidden="true"></svg>' } })
    const enfants = [...w.get('button.entete').element.children].map((e) => e.getAttribute('class'))
    expect(enfants.slice(0, 3)).toEqual(['chevron', 'info', 'titre'])
    expect(w.get('button.entete').text()).toBe('Source')
  })

  it('le clic (ou Entrée sur le bouton) bascule, le ton alerte se pose en classe', async () => {
    const w = monter({ ton: 'alerte', compteur: '1' })
    expect(w.classes()).toContain('alerte')
    await w.get('button.entete').trigger('click')
    expect(w.get('button.entete').attributes('aria-expanded')).toBe('true')
    expect(w.get('.contenu').text()).toBe('Détail')
    await w.get('button.entete').trigger('click')
    expect(w.get('.volet').attributes('inert')).toBeDefined()
  })
})
