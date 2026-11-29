import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import AppTopbar from '~/components/socle/AppTopbar.vue'
import { creerI18n } from '~/i18n/options'

/** Le composant s'appuie sur les auto-imports de Nuxt (vue, composables) : on les fournit à la main. */
type Etat = { chargee: boolean; connecte: boolean; nom: string | null; roles: string[] }
const etat = ref<Etat>({ chargee: true, connecte: true, nom: 'Anne Durand', roles: ['decideur', 'lecteur'] })
const deconnecter = vi.fn(async () => undefined)
const Vide = { render: () => null }
const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => slots['default']?.() ?? p.to })
const global = { plugins: [creerI18n()], stubs: { NuxtLink, RechercheGlobale: Vide, BasculeTheme: Vide } }

beforeEach(() => {
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('onMounted', onMounted)
  vi.stubGlobal('onBeforeUnmount', onBeforeUnmount)
  vi.stubGlobal('useSession', () => ({ etat, deconnecter }))
  etat.value = { chargee: true, connecte: true, nom: 'Anne Durand', roles: ['decideur', 'lecteur'] }
  deconnecter.mockClear()
})

describe('AppTopbar : connexion et menu utilisateur', () => {
  it('connecté : nom, rôle le plus élevé et initiales ; le menu est fermé', () => {
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    expect(w.text()).toContain('Anne Durand')
    expect(w.text()).toContain('Décideur')
    expect(w.find('.avatar').text()).toBe('AD')
    expect(w.find('button.compte').attributes('aria-expanded')).toBe('false')
    expect(w.find('.menu-compte').exists()).toBe(false)
    w.unmount()
  })

  it('le bouton ouvre le menu ; « Se déconnecter » appelle la déconnexion et se verrouille', async () => {
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    await w.find('button.compte').trigger('click')
    expect(w.find('button.compte').attributes('aria-expanded')).toBe('true')
    const bouton = w.find('button.deconnexion')
    expect(bouton.text()).toBe('Se déconnecter')
    await bouton.trigger('click')
    expect(deconnecter).toHaveBeenCalledTimes(1)
    expect(w.find('button.deconnexion').attributes('disabled')).toBeDefined()
    w.unmount()
  })

  it('Échap et clic extérieur ferment le menu', async () => {
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    await w.find('button.compte').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(w.find('.menu-compte').exists()).toBe(false)
    await w.find('button.compte').trigger('click')
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await w.vm.$nextTick()
    expect(w.find('.menu-compte').exists()).toBe(false)
    w.unmount()
  })

  it('session perdue : lien « Se connecter » vers la connexion du BFF, pas de menu', () => {
    etat.value = { chargee: true, connecte: false, nom: null, roles: [] }
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    expect(w.find('a.connexion').attributes('href')).toBe('/auth/connexion')
    expect(w.find('a.connexion').text()).toBe('Se connecter')
    expect(w.find('button.compte').exists()).toBe(false)
    w.unmount()
  })

  it('avant le chargement de la session : ni lien ni menu', () => {
    etat.value = { chargee: false, connecte: false, nom: null, roles: [] }
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    expect(w.find('a.connexion').exists()).toBe(false)
    expect(w.find('button.compte').exists()).toBe(false)
    w.unmount()
  })
})
