import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import type { ObjetApi } from '~/utils/fiches/types'
import Pill from '~/components/socle/Pill.vue'
import PastillePortefeuille from '~/components/fiches/PastillePortefeuille.vue'
import { creerI18n } from '~/i18n/options'

const executerCommande = vi.fn(async () => ({}))
vi.mock('~/api/objets', () => ({ useApiObjets: () => ({ executerCommande }) }))

const PORTEFEUILLES = [{ code: 'digital', libelle: 'Digital' }, { code: 'socle', libelle: 'Socle' }]
beforeEach(() => {
  executerCommande.mockClear()
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useParametrage', () => ({
    parametrage: computed(() => ({ origines: [], portefeuilles: PORTEFEUILLES, erreur: null, source: 'fichier' })),
    charger: async () => undefined,
    libelle: (c: string) => PORTEFEUILLES.find((p) => p.code === c)?.libelle ?? c,
  }))
})
afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

const monter = (modifiable: string[], portefeuille: string | null = 'digital') =>
  mount(PastillePortefeuille, { props: { objet: { id: 'INI-001', portefeuille } as unknown as ObjetApi, modifiable, empreinte: 'e1' }, global: { plugins: [creerI18n()], components: { Pill } }, attachTo: document.body })

describe('pastille du portefeuille de l’initiative', () => {
  it('affiche le libellé du portefeuille, en simple pastille sans droit de modification', () => {
    const w = monter([])
    expect(w.text()).toContain('Digital')
    expect(w.find('button').exists()).toBe(false)
  })
  it('sans portefeuille, le dit', () => {
    expect(monter([], null).text()).toContain('Sans portefeuille')
  })
  it('modifiable : choisir un autre portefeuille écrit par modifierObjet avec l’empreinte', async () => {
    const w = monter(['portefeuille'])
    await w.find('button').trigger('click')
    const choix = [...document.body.querySelectorAll('[role=menuitem]')].find((e) => e.textContent?.includes('Socle')) as HTMLElement
    choix.click()
    await flushPromises()
    expect(executerCommande).toHaveBeenCalledWith('modifierObjet', { id: 'INI-001', champs: { portefeuille: 'socle' }, empreinte: 'e1' })
    expect(w.emitted('change')).toBeTruthy()
  })
})
