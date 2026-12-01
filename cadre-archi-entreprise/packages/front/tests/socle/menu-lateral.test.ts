import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, watch } from 'vue'
import AppMenu from '~/components/socle/AppMenu.vue'
import { creerI18n } from '~/i18n/options'
import { basculerMenu, etatMenuValide, initialeRubrique } from '~/utils/menu-lateral'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink } }

describe('état du menu latéral', () => {
  it('une valeur inconnue ou absente donne le menu épinglé ; seul « rail » le replie', () => {
    for (const v of [undefined, null, '', 'x', 'epingle', 42]) expect(etatMenuValide(v)).toBe('epingle')
    expect(etatMenuValide('rail')).toBe('rail')
  })
  it('la bascule alterne épinglé et barre d\'icônes', () => {
    expect(basculerMenu('epingle')).toBe('rail')
    expect(basculerMenu('rail')).toBe('epingle')
  })
  it('l\'initiale vient du libellé traduit (accent conservé, vide toléré)', () => {
    expect(initialeRubrique('Flash')).toBe('F')
    expect(initialeRubrique('  Échanges')).toBe('É')
    expect(initialeRubrique('')).toBe('')
  })
})

describe('AppMenu : ouvert, replié, épinglé', () => {
  const monter = (epingleInitial: boolean) => {
    const etat = ref(epingleInitial)
    const survol = ref(false)
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('useRoute', () => ({ path: '/flash' }))
    vi.stubGlobal('useBadges', () => ({ badges: ref({}) }))
    vi.stubGlobal('useMenu', () => ({
      epingle: etat, survol, ouvert: computed(() => etat.value || survol.value),
      basculer: () => { etat.value = !etat.value; survol.value = false }, ouvrir: () => { survol.value = true }, fermer: () => { survol.value = false },
    }))
    return mount(AppMenu, { global })
  }
  afterEach(() => vi.unstubAllGlobals())

  it('épinglé : ouvert, ni barre d\'icônes ni recouvrement ; le bouton propose de replier', () => {
    const w = monter(true)
    const menu = w.get('nav.menu')
    expect(menu.classes()).not.toContain('etroit')
    expect(menu.classes()).not.toContain('survole')
    expect(w.get('button.epingle').attributes('aria-pressed')).toBe('true')
    expect(w.get('button.epingle').text()).toContain('Replier le menu')
    w.unmount()
  })

  it('non épinglé : barre d\'icônes ; le survol l\'ouvre par-dessus le contenu, la sortie la referme', async () => {
    const w = monter(false)
    const menu = w.get('nav.menu')
    expect(menu.classes()).toContain('etroit')
    await menu.trigger('mouseenter')
    expect(menu.classes()).toContain('survole')
    expect(menu.classes()).not.toContain('etroit')
    await menu.trigger('mouseleave')
    expect(menu.classes()).toContain('etroit')
    w.unmount()
  })

  it('au clavier : le focus ouvre la barre, Échap la referme', async () => {
    const w = monter(false)
    const menu = w.get('nav.menu')
    await menu.trigger('focusin')
    expect(menu.classes()).toContain('survole')
    await menu.trigger('keydown', { key: 'Escape' })
    expect(menu.classes()).toContain('etroit')
    w.unmount()
  })

  it('le bouton épingle le menu ouvert puis le replie, sans laisser la barre ouverte', async () => {
    const w = monter(false)
    const menu = w.get('nav.menu')
    await menu.trigger('mouseenter')
    expect(w.get('button.epingle').text()).toContain('Épingler le menu ouvert')
    await w.get('button.epingle').trigger('click')
    expect(w.get('button.epingle').attributes('aria-pressed')).toBe('true')
    expect(menu.classes()).not.toContain('etroit')
    await w.get('button.epingle').trigger('click')
    expect(menu.classes()).toContain('etroit')
    w.unmount()
  })

  it('chaque entrée porte son initiale (repère de la barre) sans la mêler au texte du lien', () => {
    const w = monter(false)
    const flash = w.findAll('a.entree')[0]
    expect(flash?.attributes('data-initiale')).toBe('F')
    expect(flash?.text()).toBe('Flash')
    w.unmount()
  })
})
