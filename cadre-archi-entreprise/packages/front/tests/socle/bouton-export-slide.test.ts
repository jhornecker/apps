import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import { creerI18n } from '~/i18n/options'

const i18n = creerI18n()
const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>(async () => ({ nom: 'gaps-2026-12-10.pptx', type: 'application/octet-stream', contenuBase64: btoa('PK') }))
const monter = (corps?: Record<string, unknown>) =>
  mount(BoutonExportSlide, { props: { commande: 'exporterSlideGaps', libelle: 'Exporter', testid: 'bouton', ...(corps === undefined ? {} : { corps }) }, global: { plugins: [i18n] } })

beforeEach(() => {
  ecrire.mockClear()
  vi.stubGlobal('useApi', () => ({ ecrire }))
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('bouton d\'export d\'une slide', () => {
  it('appelle la commande avec le corps, télécharge le fichier et le dit', async () => {
    const telecharge = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(telecharge)
    const w = monter({ exercice: 'EXE-2027' })
    await w.get('[data-testid="bouton"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/exporterSlideGaps', 'POST', { exercice: 'EXE-2027' })
    expect(telecharge).toHaveBeenCalled()
    expect(w.text()).toContain('Export prêt : gaps-2026-12-10.pptx')
  })

  it('sans corps : un objet vide ; une erreur est dite et rien n\'est téléchargé', async () => {
    ecrire.mockRejectedValueOnce({ data: { code: 'rendu_indisponible' } })
    const w = monter()
    await w.get('[data-testid="bouton"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/exporterSlideGaps', 'POST', {})
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.text()).not.toContain('Export prêt')
  })
})
