import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppTopbar from '~/components/socle/AppTopbar.vue'
import { creerI18n } from '~/i18n/options'

/** Le composant s'appuie sur les auto-imports de Nuxt (vue, composables) : on les fournit à la main. */
type Etat = { chargee: boolean; connecte: boolean; nom: string | null; roles: string[]; sansRole?: boolean }
const etat = ref<Etat>({ chargee: true, connecte: true, nom: 'Anne Durand', roles: ['decideur', 'lecteur'] })
const deconnecter = vi.fn<() => Promise<void>>(async () => undefined)
const chemin = ref('/flash')
const Vide = { render: () => null }
const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => slots['default']?.() ?? p.to })
const global = { plugins: [creerI18n()], stubs: { NuxtLink, RechercheGlobale: Vide, BasculeTheme: Vide } }

beforeEach(() => {
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('onMounted', onMounted)
  vi.stubGlobal('onBeforeUnmount', onBeforeUnmount)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('useRoute', () => ({ get path() { return chemin.value } }))
  vi.stubGlobal('useSession', () => ({ etat, deconnecter }))
  vi.stubGlobal('useTiroir', () => ({ ouvert: ref(false), basculer: vi.fn(), ouvrir: vi.fn(), fermer: vi.fn() }))
  vi.stubGlobal('useAide', () => ({ ouvert: ref(false), basculer: vi.fn(), ouvrir: vi.fn(), fermer: vi.fn() }))
  etat.value = { chargee: true, connecte: true, nom: 'Anne Durand', roles: ['decideur', 'lecteur'] }
  deconnecter.mockReset()
  deconnecter.mockResolvedValue(undefined)
  chemin.value = '/flash'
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

  it('retire le focus sur le bouton après Échap, ferme à la navigation, retire ses écouteurs au démontage', async () => {
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    await w.find('button.compte').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(document.activeElement).toBe(w.find('button.compte').element)
    await w.find('button.compte').trigger('click')
    chemin.value = '/adr'
    await w.vm.$nextTick()
    expect(w.find('.menu-compte').exists()).toBe(false)
    await w.find('button.compte').trigger('click')
    w.unmount()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(document.querySelector('.menu-compte')).toBeNull()
  })

  it('échec de la déconnexion : message d\'alerte et bouton réactivé', async () => {
    deconnecter.mockRejectedValueOnce(new Error('403'))
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    await w.find('button.compte').trigger('click')
    await w.find('button.deconnexion').trigger('click')
    await w.vm.$nextTick()
    expect(w.find('[role="alert"]').text()).toContain('La déconnexion a échoué')
    expect(w.find('button.deconnexion').attributes('disabled')).toBeUndefined()
    w.unmount()
  })

  it('nom absent : libellé accessible « Utilisateur », pas « Compte de »', () => {
    etat.value = { chargee: true, connecte: true, nom: null, roles: [] }
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    expect(w.find('button.compte').attributes('aria-label')).toBe('Compte de Utilisateur')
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

describe('AppTopbar : plein écran', () => {
  it('un bouton nommé passe en plein écran', async () => {
    const basculer = vi.fn()
    vi.stubGlobal('usePleinEcran', () => ({ actif: ref(false), basculer, quitter: () => undefined }))
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global, attachTo: document.body })
    const bouton = w.get('button.plein-ecran')
    expect(bouton.attributes('aria-label')).toBe('Passer en plein écran')
    await bouton.trigger('click')
    expect(basculer).toHaveBeenCalledOnce()
    w.unmount()
  })
})

describe('AppTopbar : recherche globale', () => {
  const Recherche = { render: () => h('div', { class: 'recherche-globale' }) }
  const avecRecherche = { ...global, stubs: { ...global.stubs, RechercheGlobale: Recherche } }

  it('présente pour une personne qui a un rôle', () => {
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global: avecRecherche })
    expect(w.find('.recherche-globale').exists()).toBe(true)
  })

  it('masquée pour une session sans rôle : elle ne lit que les idées (LLD ideation § 3.1)', () => {
    etat.value = { chargee: true, connecte: true, nom: 'Chloé Lefèvre', roles: [], sansRole: true }
    const w = mount(AppTopbar, { props: { titre: 'Idées' }, global: avecRecherche })
    expect(w.find('.recherche-globale').exists()).toBe(false)
    expect(w.text()).toContain('Chloé Lefèvre')
  })
})

describe('AppTopbar : burger du menu en largeur étroite', () => {
  it('un bouton nommé ouvre le tiroir du menu et annonce son état', () => {
    const w = mount(AppTopbar, { props: { titre: 'Flash' }, global })
    const b = w.get('button.burger')
    expect(b.attributes('aria-label')).toBe('Ouvrir le menu')
    expect(b.attributes('aria-controls')).toBe('menu-lateral')
    expect(b.attributes('aria-expanded')).toBe('false')
  })
})
