import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RemplirValeurAssistant from '~/components/valeur/RemplirValeurAssistant.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import { creerI18n } from '~/i18n/options'
import * as f from './source-l3-fixtures'

// UX-E13-L3, F07 : le geste « Remplir avec l'assistant » suit `apercuValeur.remplirAssistant` (aperçus générés par le serveur) ; le clic prépare la demande, il ne l'envoie pas.

const preparer = vi.fn(async () => undefined)
const envoyer = vi.fn(async () => undefined)
beforeEach(() => {
  preparer.mockClear()
  envoyer.mockClear()
  vi.stubGlobal('useChat', () => ({ preparer, envoyer }))
})
afterEach(() => vi.unstubAllGlobals())
const monter = (geste: typeof f.apercuPermis.remplirAssistant) => mount(RemplirValeurAssistant, { props: { geste }, global: { plugins: [creerI18n()], components: { Infobulle } } })

describe('RemplirValeurAssistant', () => {
  it('permis : un clic prépare la demande de la locale et n\'envoie rien', async () => {
    const w = monter(f.apercuPermis.remplirAssistant)
    const b = w.find('button')
    expect(b.text()).toBe('Proposer avec l\'assistant')
    expect(b.attributes('aria-disabled')).toBeUndefined()
    expect(w.find('.raison').exists()).toBe(false)
    await b.trigger('click')
    expect(preparer).toHaveBeenCalledWith('Remplis la valeur d\'après la qualification.')
    expect(envoyer).not.toHaveBeenCalled()
  })

  it.each([
    ['assistant inactif', f.apercuAssistantInactif, 'assistant_inactif'],
    ['droit insuffisant', f.apercuRole, 'role'],
    ['Qualification vide', f.apercuQualificationVide, 'qualification_vide'],
  ])('%s : désactivé, avec sa raison dite à voir et à entendre', async (_n, apercu, raison) => {
    const w = monter(apercu.remplirAssistant)
    const b = w.find('button')
    expect(b.attributes('aria-disabled')).toBe('true')
    expect(b.attributes('data-raison')).toBe(raison)
    expect(w.find('.raison').text().length).toBeGreaterThan(5)
    await b.trigger('click')
    expect(preparer).not.toHaveBeenCalled()
  })
})
