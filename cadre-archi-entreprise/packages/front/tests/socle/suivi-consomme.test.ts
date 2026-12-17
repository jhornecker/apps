import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SuiviConsomme from '~/components/budget/cloture/SuiviConsomme.vue'
import { creerI18n } from '~/i18n/options'
import { transportMemoire } from './transport-memoire'

// Signal « Clôture et suivi » (UX-E36) : lu sur `GET budget/consumption-follow-up`, affiché tel quel ; rien n'est calculé ni bloqué ici.
afterEach(() => vi.unstubAllGlobals())
describe('suivi du consommé par portefeuille', () => {
  it('affiche dépassement et marge servis, et marque le portefeuille en dépassement', async () => {
    const transport = transportMemoire({
      'budget/consumption-follow-up?exercice=EX-2027': { exercice: 'EX-2027', portefeuilles: [
        { portefeuille: 'PTF-1', initiatives: 4, enDepassement: 1, depassement: 15_000, marge: 0 },
        { portefeuille: 'PTF-2', initiatives: 2, enDepassement: 0, depassement: 0, marge: 50_000 },
      ], total: { initiatives: 6, enDepassement: 1, depassement: 15_000, marge: 50_000 } },
    })
    vi.stubGlobal('useApi', () => transport)
    const w = mount(SuiviConsomme, { props: { exercice: 'EX-2027' }, global: { plugins: [creerI18n()] } })
    await flushPromises()
    expect(w.text()).toContain('1 sur 4')
    expect(w.text()).toMatch(/15\s*k€/)
    expect(w.text()).toContain('Aucun')
    expect(w.findAll('tr.alerte')).toHaveLength(1)
  })
  it('une lecture en échec dit l\'erreur, sans rien bloquer', async () => {
    vi.stubGlobal('useApi', () => transportMemoire({}))
    const w = mount(SuiviConsomme, { props: { exercice: 'EX-2027' }, global: { plugins: [creerI18n()] } })
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toContain('pas pu être lu')
  })
})
