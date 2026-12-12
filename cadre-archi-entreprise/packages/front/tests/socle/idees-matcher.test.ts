import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import BoutonSoutien from '~/components/idees/BoutonSoutien.vue'
import MatcherIdees from '~/components/idees/MatcherIdees.vue'
import { creerI18n } from '~/i18n/options'

/** Auto-imports de Nuxt fournis à la main ; l'API est un faux qui garde les appels. */
const Vide = { render: () => null }
const Passe = defineComponent({ setup: (_, { slots }) => () => h('div', slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink: Passe, Infobulle: Passe, VisuelIdee: Vide, DialogueIncorporerIdee: Vide, Chargement: Vide, EtatVide: Vide, MessageErreur: Vide } }
const cartes = [
  { id: 'IDE-001', titre: 'Prévoir les ruptures', ligne: 'Une ligne', visuel: null, incorporer: false, expiration: null },
  { id: 'IDE-002', titre: 'Badge de secours', ligne: 'Autre ligne', visuel: null, incorporer: false, expiration: null },
]
const ecrire = vi.fn<(chemin: string, methode: string, corps: unknown) => Promise<unknown>>()

beforeEach(() => {
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('useRouter', () => ({ push: vi.fn() }))
  vi.stubGlobal('useApi', () => ({ lire: () => Promise.resolve({ cartes: [...cartes], restantes: 2 }), ecrire }))
  ecrire.mockReset()
  ecrire.mockResolvedValue({})
})

describe('Matcher des idées : clavier et lecteurs d\'écran', () => {
  it('« Pas pour moi » annonce le geste et la carte suivante dans la région de statut ; les boutons restent focalisables pendant l\'envoi', async () => {
    let finir: (v: unknown) => void = () => undefined
    ecrire.mockImplementationOnce(() => new Promise((r) => { finir = r }))
    const w = mount(MatcherIdees, { global, attachTo: document.body })
    await flushPromises()
    const pasPourMoi = w.findAll('.actions button')[0]
    await pasPourMoi?.trigger('click')
    // Pendant l'envoi : aria-disabled, jamais disabled (le focus clavier reste sur le bouton) ; un second clic est ignoré.
    expect(pasPourMoi?.attributes('aria-disabled')).toBe('true')
    expect(pasPourMoi?.attributes('disabled')).toBeUndefined()
    await pasPourMoi?.trigger('click')
    expect(ecrire).toHaveBeenCalledTimes(1)
    finir({})
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/passerIdee', 'POST', { id: 'IDE-001', passee: true })
    expect(w.find('[role="status"]').text()).toBe('« Prévoir les ruptures » écartée de votre pile. Idée suivante : « Badge de secours ».')
    expect(w.find('h2').text()).toBe('Badge de secours')
    w.unmount()
  })
})

describe('Bouton de soutien', () => {
  it('ouvert : bouton à bascule (aria-pressed) ; fermé : focalisable, la raison lisible par les lecteurs d\'écran', async () => {
    const ouvert = mount(BoutonSoutien, { props: { votes: 3, aVote: true, ouvert: true }, global })
    expect(ouvert.find('button').attributes('aria-pressed')).toBe('true')
    await ouvert.find('button').trigger('click')
    expect(ouvert.emitted('bascule')).toHaveLength(1)
    const ferme = mount(BoutonSoutien, { props: { votes: 3, aVote: false, ouvert: false }, global })
    const b = ferme.find('button')
    expect(b.attributes('aria-disabled')).toBe('true')
    expect(b.attributes('disabled')).toBeUndefined()
    expect(b.text()).toContain('l\'idée n\'est plus à l\'étude')
    await b.trigger('click')
    expect(ferme.emitted('bascule')).toBeUndefined()
  })
})
