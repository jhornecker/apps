import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RecapVoyants from '~/components/budget/exercice/RecapVoyants.vue'
import { creerI18n } from '~/i18n/options'

const i18n = creerI18n()
const lire = vi.fn(async (url: string) => {
  if (url.includes('syntheses-campagnes')) return { portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, atterrissage: 700_000 }], budget: { portefeuillesEnDepassement: 0, nonRetenues: 0, ecart: { etat: 'dedans', depassement: 0 }, portefeuilles: [{ portefeuille: 'digital', arbitre: 800_000, entete: { initiatives: 3, enveloppe: 900_000, engage: 500_000, projete: 300_000, atterrissage: 800_000, ecart: -100_000 } }] } } as never
  if (url.startsWith('equipes/ecart')) return { trimestre: '2027-T3', portefeuilles: [], horsTrimestre: [] }
  return { complements: { portefeuilles: { digital: { demande: 800_000 } } } }
})
const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>(async () => ({ nom: 'cout-equipes-2027-T3.pptx', type: 'application/octet-stream', contenuBase64: btoa('PK') }))
const monter = (mode: 'arbitrage' | 'suivi') =>
  mount(RecapVoyants, { props: { exercice: 'EXE-2027', annee: 2027, mode, libelle: (c: string) => c }, global: { plugins: [i18n], stubs: { PastilleEcartEquipes: true } } })

beforeEach(() => {
  lire.mockClear(); ecrire.mockClear()
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('export pptx de la slide coût par équipe', () => {
  it('au Suivi : un bouton, le trimestre de référence est envoyé, le fichier est téléchargé', async () => {
    const telecharge = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(telecharge)
    const w = monter('suivi')
    await flushPromises()
    await w.get('[data-testid="exporter-slide-cout-equipes"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire.mock.calls[0]?.[0]).toBe('commandes/exporterSlideCoutEquipes')
    expect(ecrire.mock.calls[0]?.[2]).toMatchObject({ trimestre: expect.stringMatching(/^2027-T[1-4]$/) as unknown })
    expect(telecharge).toHaveBeenCalled()
    expect(w.text()).toContain('Export prêt')
  })

  it('la slide Budget : le bouton envoie l\'exercice, à l\'Arbitrage comme au Suivi', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(vi.fn())
    const w = monter('arbitrage')
    await flushPromises()
    await w.get('[data-testid="exporter-slide-budget"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/exporterSlideBudget', 'POST', { exercice: 'EXE-2027' })
  })

  it('une erreur du rendu est dite, rien n\'est téléchargé ; pas de bouton à l\'Arbitrage', async () => {
    ecrire.mockRejectedValueOnce({ data: { code: 'rendu_indisponible' } })
    const w = monter('suivi')
    await flushPromises()
    await w.get('[data-testid="exporter-slide-cout-equipes"]').trigger('click')
    await flushPromises()
    expect(w.text()).not.toContain('Export prêt')
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(monter('arbitrage').find('[data-testid="exporter-slide-cout-equipes"]').exists()).toBe(false)
  })
})

describe('exports hors du volet replié', () => {
  it('les boutons et leur message ne sont jamais dans le volet de l\'accordéon (replié, ils seraient cachés)', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(vi.fn())
    const w = monter('suivi')
    await flushPromises()
    const accordeon = w.get('[data-testid="recap-accordeon"]').element
    expect(accordeon.contains(w.get('[data-testid="exporter-slide-budget"]').element)).toBe(false)
    expect(w.get('[data-testid="recap-accordeon"]').find('button.entete').attributes('aria-expanded')).toBe('false')
    await w.get('[data-testid="exporter-slide-budget"]').trigger('click')
    await flushPromises()
    expect(accordeon.contains(w.get('[role="status"]').element)).toBe(false)
    expect(w.get('[role="status"]').text()).toContain('Export prêt')
  })
})

describe('récapitulatif en accordéon', () => {
  it('replié par défaut, avec une ligne de synthèse ; le bouton d\'en-tête l\'ouvre', async () => {
    const w = monter('arbitrage')
    await flushPromises()
    const entete = w.get('button[aria-expanded]')
    expect(entete.attributes('aria-expanded')).toBe('false')
    expect(w.text()).toContain('1 portefeuille, aucun dépassement')
    await entete.trigger('click')
    expect(entete.attributes('aria-expanded')).toBe('true')
  })

  it('le résumé vient de la synthèse budgétaire du serveur : un budget dépassé ne se dit jamais « aucun dépassement »', async () => {
    lire.mockImplementation((async (url: string) => {
      if (url.includes('syntheses-campagnes')) return { portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, atterrissage: 700_000 }], budget: { portefeuillesEnDepassement: 0, nonRetenues: 0, ecart: { etat: 'depasse', depassement: 318_000 }, portefeuilles: [{ portefeuille: 'digital', arbitre: 800_000, entete: { initiatives: 3, enveloppe: 900_000, engage: 500_000, projete: 300_000, atterrissage: 800_000, ecart: -100_000 } }] } } as never
      if (url.startsWith('equipes/ecart')) return { trimestre: '2027-T3', portefeuilles: [], horsTrimestre: [] }
      return {}
    }) as never)
    const w = monter('arbitrage')
    await flushPromises()
    expect(w.text()).not.toContain('aucun dépassement')
    expect(w.text()).toContain('budget dépassé de')
  })

  it('A6 : au Suivi, le titre lit l\'atterrissage (un dépassement d\'atterrissage n\'est jamais « aucun dépassement »)', async () => {
    lire.mockImplementation((async (url: string) => {
      if (url.includes('syntheses-campagnes')) return { portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_150_000, atterrissage: 1_191_000, ecartAtterrissage: 41_000 }], atterrissage: { ecart: 41_000 }, budget: { portefeuillesEnDepassement: 0, nonRetenues: 0, ecart: { etat: 'dedans', depassement: 0 }, portefeuilles: [] } } as never
      if (url.startsWith('equipes/ecart')) return { trimestre: '2027-T3', portefeuilles: [], horsTrimestre: [] }
      return { complements: { portefeuilles: {} } }
    }) as never)
    const w = monter('suivi')
    await flushPromises()
    expect(w.text()).toContain('1 en dépassement')
    expect(w.text()).not.toContain('aucun dépassement')
  })

  it('A6 : en Arbitrage aussi, un atterrissage au-dessus du disponible n\'est jamais « aucun dépassement »', async () => {
    lire.mockImplementation((async (url: string) => {
      if (url.includes('syntheses-campagnes')) return { portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_150_000, atterrissage: 1_191_000, ecartAtterrissage: 41_000 }], atterrissage: { ecart: 41_000 }, budget: { portefeuillesEnDepassement: 0, nonRetenues: 0, ecart: { etat: 'dedans', depassement: 0 }, portefeuilles: [] } } as never
      if (url.startsWith('equipes/ecart')) return { trimestre: '2027-T3', portefeuilles: [], horsTrimestre: [] }
      return { complements: { portefeuilles: {} } }
    }) as never)
    const w = monter('arbitrage')
    await flushPromises()
    expect(w.text()).not.toContain('aucun dépassement')
    expect(w.text()).toContain('budget dépassé de')
  })
})
