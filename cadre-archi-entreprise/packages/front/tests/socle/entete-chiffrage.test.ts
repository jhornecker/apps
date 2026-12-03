import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import EnteteChiffrage from '~/components/fiches/EnteteChiffrage.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'

const BUDGET = { initiative: { id: 'INI-001', titre: 'Portail', portefeuille: 'digital' }, devise: 'EUR', coutJourSquad: 700, estime: false, capex: 420_000, opexAnnuel: 60_000, chargeJh: 1400 }

const monter = async (actives: string[], reponse: unknown, erreur = false) => {
  const lire = vi.fn(async () => { if (erreur) throw new Error('KO'); return reponse })
  vi.stubGlobal('useApi', () => ({ lire }))
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => actives), charger: async () => undefined, active: (e: string) => actives.includes(e) }))
  vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
  const w = mount(EnteteChiffrage, { props: { id: 'INI-001' }, global: { plugins: [creerI18n()], components: { Pill } } })
  await flushPromises()
  return { w, lire }
}
afterEach(() => vi.unstubAllGlobals())

describe('en-tête de chiffrage de la fiche', () => {
  it('affiche la charge en j·h et le build en k€, une seule requête', async () => {
    const { w, lire } = await monter(['budget', 'capacite'], BUDGET)
    expect(lire).toHaveBeenCalledTimes(1)
    expect(w.find('[data-test="entete-charge"]').text().replace(/\s/g, ' ')).toContain('1 400 j·h')
    expect(w.find('[data-test="entete-build"]').text().replace(/\s/g, ' ')).toContain('420 k€')
    expect(w.find('[data-test="entete-estime"]').exists()).toBe(false)
  })
  it('marque le build estimé', async () => {
    const { w } = await monter(['budget', 'capacite'], { ...BUDGET, estime: true })
    expect(w.find('[data-test="entete-estime"]').text()).toBe('Estimé')
  })
  it('initiative non chiffrée : « non chiffré », jamais 0', async () => {
    const { w } = await monter(['budget', 'capacite'], { ...BUDGET, capex: null, chargeJh: null, estime: true })
    expect(w.find('[data-test="entete-charge"]').text()).toContain('non chiffré')
    expect(w.find('[data-test="entete-build"]').text()).toContain('non chiffré')
    expect(w.find('[data-test="entete-estime"]').exists()).toBe(false)
    expect(w.text()).not.toMatch(/\b0\b/)
  })
  it('Budget inactif : seule la charge, qui ouvre l\'onglet Lots', async () => {
    const { w } = await monter(['capacite'], BUDGET)
    expect(w.find('[data-test="entete-build"]').exists()).toBe(false)
    await w.find('[data-test="entete-charge"]').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['lots']])
  })
  it('Capacité inactive : seul le build, qui ouvre l\'onglet Budget', async () => {
    const { w } = await monter(['budget'], BUDGET)
    expect(w.find('[data-test="entete-charge"]').exists()).toBe(false)
    await w.find('[data-test="entete-build"]').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['budget']])
  })
  it('aucune extension : aucune trace, aucune requête', async () => {
    const { w, lire } = await monter(['architecture'], BUDGET)
    expect(w.find('[data-test="entete-chiffrage"]').exists()).toBe(false)
    expect(lire).not.toHaveBeenCalled()
  })
  it('erreur : message discret, sans bloquer', async () => {
    const { w } = await monter(['budget'], null, true)
    expect(w.find('[data-test="entete-erreur"]').text()).toBe('Chiffrage indisponible')
  })
})
