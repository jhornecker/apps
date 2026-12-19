import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BoutonDossierPorte from '~/components/validation/BoutonDossierPorte.vue'
import { creerI18n } from '~/i18n/options'
import type { RevueApi } from '~/api/revues.types'

const i18n = creerI18n()
const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>(async () => ({ degrade: false, version: 1, piece: { nom: 'dossier-porte-INI-001-b-v1.pptx', chemin: 'documents/INI-001/dossier-porte-INI-001-b-v1.pptx' } }))
const revue = (permis: boolean, type = 'b') => ({ id: 'INI-001-E2', type, gestes: { preparerDossier: permis ? { permis: true } : { permis: false, raison: 'role' } } }) as unknown as RevueApi
const clics: HTMLAnchorElement[] = []

beforeEach(() => {
  clics.length = 0; ecrire.mockClear()
  vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1]), { status: 200 })))
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clics.push(this) })
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('dossier de la porte : bouton visible sur l\'onglet Gouvernance', () => {
  it('le clic génère le deck, le télécharge tout de suite et dit « Fichier joint à la fiche »', async () => {
    const w = mount(BoutonDossierPorte, { props: { id: 'INI-001', revue: revue(true) }, global: { plugins: [i18n] } })
    expect(w.get('button').text()).toContain('Générer le dossier de la porte B')
    await w.get('button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/preparerDossierRevue', 'POST', { id: 'INI-001', revue: 'INI-001-E2' })
    expect(clics[0]?.download).toBe('dossier-porte-INI-001-b-v1.pptx')
    expect(w.get('[data-testid="dossier-porte-info"]').text()).toContain('Fichier joint à la fiche : dossier-porte-INI-001-b-v1.pptx')
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('sans le droit, le bouton est visible mais désactivé avec sa raison', () => {
    const w = mount(BoutonDossierPorte, { props: { id: 'INI-001', revue: revue(false) }, global: { plugins: [i18n] } })
    expect(w.get('button').attributes('aria-disabled')).toBe('true')
    expect(w.get('[data-testid="dossier-porte-raison"]').text()).not.toBe('')
  })
  it('porte tranchée : la raison est écrite à côté du bouton et le dossier figé reste téléchargeable (rejeu 19/12, E4/H5)', () => {
    const r = { id: 'INI-001-E2', type: 'a', gestes: { preparerDossier: { permis: false, raison: 'revue_tranchee' }, telechargerDossier: { permis: true, decision: 'DEC-001' } } } as unknown as RevueApi
    const w = mount(BoutonDossierPorte, { props: { id: 'INI-001', revue: r }, global: { plugins: [i18n] } })
    expect(w.get('[data-testid="dossier-porte-raison"]').text()).toContain('tranchée')
    expect(w.find('[data-testid="telecharger-dossier"]').exists()).toBe(true)
  })
})
