import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import ExportReferentiel from '~/components/parametrage/ExportReferentiel.vue'
import Carte from '~/components/socle/Carte.vue'
import Onglets from '~/components/socle/Onglets.vue'
import { creerI18n } from '~/i18n/options'
import Parametrage from '~/pages/parametrage.vue'

const i18n = creerI18n()
const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>()
let liens: HTMLAnchorElement[] = []
const monter = (composant: object) => mount(composant, { global: { plugins: [i18n], components: { Carte }, stubs: { ReglagesNotifications: true, PreferencesNotifications: true, Pill: true } } })

beforeEach(() => {
  ecrire.mockReset()
  liens = []
  vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { liens.push(this) })
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('ExportReferentiel (L4-E06-F01)', () => {
  it('appelle la commande sans entrée, télécharge l\'archive et résume l\'export', async () => {
    ecrire.mockResolvedValue({ nom: 'cadre-export-2026-12-01.zip', type: 'application/zip', contenuBase64: btoa('PK'), taille: 4096, genereLe: '2026-12-01T09:00:00.000Z', totalObjets: 12, fichiers: 30, ignores: 0 })
    const w = monter(ExportReferentiel)
    expect(w.text()).toContain('Export du référentiel')
    expect(w.text()).toContain('conversations du chat')
    await w.get('button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/exporterReferentiel', 'POST', {})
    expect(liens[0]?.download).toBe('cadre-export-2026-12-01.zip')
    expect(w.get('[role=status]').text()).toContain('cadre-export-2026-12-01.zip')
    expect(w.get('[role=status]').text()).toContain('12 objets')
    expect(w.find('[role=alert]').exists()).toBe(false)
  })

  it('dit les ignorés, sans les nommer', async () => {
    ecrire.mockResolvedValue({ nom: 'x.zip', type: 'application/zip', contenuBase64: '', taille: 1, genereLe: 'd', totalObjets: 1, fichiers: 1, ignores: 2 })
    const w = monter(ExportReferentiel)
    await w.get('button').trigger('click')
    await flushPromises()
    expect(w.get('[role=status]').text()).toContain('2 fichier(s) au nom non admis')
  })

  it('traduit les refus : rôle, volume, export déjà en cours ; rien n\'est téléchargé', async () => {
    const cas: [object, string][] = [
      [{ statusCode: 403, data: { erreur: { code: 'non_autorise' } } }, 'Votre rôle ne permet pas cette action.'],
      [{ statusCode: 413, data: { erreur: { code: 'export_refuse', raison: 'volume' } } }, 'trop volumineux'],
      [{ statusCode: 429, data: { erreur: { code: 'export_refuse', raison: 'en_cours' } } }, 'déjà en cours'],
    ]
    for (const [e, texte] of cas) {
      ecrire.mockRejectedValueOnce(e)
      const w = monter(ExportReferentiel)
      await w.get('button').trigger('click')
      await flushPromises()
      expect(w.get('[role=alert]').text()).toContain(texte)
      expect(w.find('[role=status]').exists()).toBe(false)
    }
    expect(liens).toHaveLength(0)
  })

  it('désactive le bouton pendant l\'export', async () => {
    let fin: (v: unknown) => void = () => undefined
    ecrire.mockReturnValue(new Promise((r) => { fin = r }))
    const w = monter(ExportReferentiel)
    await w.get('button').trigger('click')
    expect(w.get('button').attributes('disabled')).toBeDefined()
    expect(w.get('button').text()).toContain('Export en cours')
    fin({ nom: 'x.zip', type: 'application/zip', contenuBase64: '', taille: 1, genereLe: 'd', totalObjets: 0, fichiers: 0, ignores: 0 })
    await flushPromises()
    expect(w.get('button').attributes('disabled')).toBeUndefined()
  })
})

describe('page Paramétrage : la carte d\'export n\'est offerte qu\'à l\'architecte', () => {
  const monterPage = (roles: string[]) => {
    vi.stubGlobal('useTheme', () => ({ theme: ref('clair') }))
    vi.stubGlobal('useRoute', () => ({ query: {} }))
    vi.stubGlobal('navigateTo', vi.fn())
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    return mount(Parametrage, { global: { plugins: [i18n], components: { Carte, Onglets }, stubs: { ReglagesNotifications: true, PreferencesNotifications: true, ExportReferentiel: { template: '<div class="export" />' }, Pill: true } } })
  }
  it('architecte : visible', () => { expect(monterPage(['architecte']).find('.export').exists()).toBe(true) })
  it.each(['decideur', 'porteur', 'lecteur'])('%s : absente', (r) => { expect(monterPage([r]).find('.export').exists()).toBe(false) })
})
