import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import GrapheEnGrand from '~/components/socle/GrapheEnGrand.vue'
import { i18n } from './adherences-donnees'

enableAutoUnmount(afterEach)

describe('GrapheEnGrand : bouton « Ouvrir en grand » commun à tous les graphes', () => {
  const monter = () => mount(GrapheEnGrand, { props: { titre: 'Dépendances' }, slots: { default: '<svg data-testid="dessin" />' }, attachTo: document.body, global: { plugins: [i18n] } })
  it('montre le graphe et le bouton ; la fenêtre n\'est pas ouverte', () => {
    const w = monter()
    expect(w.find('[data-testid="dessin"]').exists()).toBe(true)
    expect(w.find('[data-testid="graphe-ouvrir-en-grand"]').text()).toBe('Ouvrir en grand')
    expect(document.querySelector('[data-testid="graphe-en-grand"]')).toBeNull()
  })
  it('ouvre le graphe en grand avec zoom (125 % puis 100 %)', async () => {
    const w = monter()
    await w.find('[data-testid="graphe-ouvrir-en-grand"]').trigger('click')
    const plan = document.querySelector('[data-testid="graphe-en-grand"]')
    expect(plan?.querySelector('[data-testid="dessin"]')).not.toBeNull()
    const boutons = [...document.querySelectorAll<HTMLButtonElement>('.zooms button')]
    expect(document.querySelector('.niveau')?.textContent).toBe('100 %')
    boutons.find((b) => b.getAttribute('aria-label') === 'Agrandir')?.click()
    await w.vm.$nextTick()
    expect(document.querySelector('.niveau')?.textContent).toBe('125 %')
    expect((plan?.querySelector('.contenu-zoom') as HTMLElement).style.zoom).toBe('1.25')
  })
})
