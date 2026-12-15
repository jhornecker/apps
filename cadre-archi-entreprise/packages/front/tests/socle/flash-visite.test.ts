import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createI18n } from 'vue-i18n'
import flashTextes from '~/locales/fr/flash.json'
import PageFlash from '~/pages/flash.vue'
import type { FlashProfil } from '~/utils/flash-profil'

const i18n = createI18n({ legacy: false, locale: 'fr', messages: { fr: { flash: flashTextes } }, missingWarn: false, fallbackWarn: false })
const FLASH: FlashProfil = {
  profil: 'architecte', lectureSeule: false, perimetre: { type: 'si', libelle: '' }, derniereVisite: '2026-11-24', simule: [], tuiles: [], blocs: [],
}
const global = {
  plugins: [i18n],
  stubs: { Chargement: { template: '<p class="chargement" />' }, Erreur: { template: '<p class="erreur" />' } },
}
const monter = (api: object) => {
  vi.stubGlobal('useApi', () => api)
  vi.stubGlobal('useFormat', () => ({ date: (iso: string) => iso }))
  // Le bloc « décisions à rendre » (UX-E27) ne s'affiche qu'aux décideurs et architectes : ici, aucun rôle.
  vi.stubGlobal('useSession', () => ({ etat: ref({ roles: [] }) }))
  return mount(PageFlash, { global })
}

describe('Flash : dernière visite (RG-FLP-06)', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('une fois le Flash affiché, la visite est notée une seule fois (POST, corps vide)', async () => {
    const ecrire = vi.fn().mockResolvedValue({ jour: '2026-12-10' })
    const w = monter({ lire: vi.fn().mockResolvedValue(FLASH), ecrire })
    await flushPromises()
    expect(w.find('.flash').exists()).toBe(true)
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('flash-profil/visite', 'POST', {})
  })

  it('une erreur de l\'écriture est ignorée : le Flash reste affiché', async () => {
    const ecrire = vi.fn().mockRejectedValue(new Error('indisponible'))
    const w = monter({ lire: vi.fn().mockResolvedValue(FLASH), ecrire })
    await flushPromises()
    expect(w.find('.flash').exists()).toBe(true)
    expect(w.find('.erreur').exists()).toBe(false)
    expect(ecrire).toHaveBeenCalledTimes(1)
  })

  it('rien n\'est noté quand le Flash ne s\'affiche pas', async () => {
    const ecrire = vi.fn()
    monter({ lire: vi.fn().mockRejectedValue(new Error('x')), ecrire })
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
  })

  const avecPerimetre = async (perimetre: FlashProfil['perimetre']) => {
    const w = monter({ lire: vi.fn().mockResolvedValue({ ...FLASH, perimetre }), ecrire: vi.fn().mockResolvedValue({}) })
    await flushPromises()
    return w.get('.sous-titre').text()
  }

  it('le périmètre : « Mes initiatives » sans portefeuille déclaré, libellé servi sinon, rien pour le SI', async () => {
    expect(await avecPerimetre({ type: 'portefeuille', libelle: '' })).toContain('Mes initiatives')
    expect(await avecPerimetre({ type: 'portefeuille', libelle: 'Digital' })).toContain('Digital')
    expect(await avecPerimetre({ type: 'direction', libelle: 'Direction commerciale' })).toContain('Direction commerciale')
    const si = await avecPerimetre({ type: 'si', libelle: '' })
    expect(si).not.toContain('Mes initiatives')
    expect(si).not.toContain(' ·  · ')
  })
})
