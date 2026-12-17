import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Markdown from '~/components/socle/Markdown.vue'
import Onglets from '~/components/socle/Onglets.vue'
import PanneauAide from '~/components/socle/PanneauAide.vue'
import { creerI18n } from '~/i18n/options'
import { RUBRIQUES } from '~/utils/menu'
import { cleAide, clesAide, texteAide } from '~/utils/aide'

const ouvert = ref(true)
const chemin = ref('/roadmap')
const preparer = vi.fn<(t: string) => Promise<void>>(async () => undefined)
const global = { plugins: [creerI18n()], components: { Markdown, Onglets } }

beforeEach(() => {
  for (const [k, v] of Object.entries({ computed, ref, watch, onMounted, onBeforeUnmount, nextTick })) vi.stubGlobal(k, v)
  vi.stubGlobal('useRoute', () => ({ get path() { return chemin.value } }))
  vi.stubGlobal('useAide', () => ({ ouvert, fermer: () => { ouvert.value = false } }))
  vi.stubGlobal('useChat', () => ({ preparer }))
  vi.stubGlobal('useEcran', () => ref({ titre: 'Roadmap' }))
  ouvert.value = true
  chemin.value = '/roadmap'
  preparer.mockClear()
})

describe('aide « ? »', () => {
  it('chaque rubrique du menu a son mode d\'emploi, différent du texte par défaut', () => {
    const sans = RUBRIQUES.filter((r) => !clesAide().includes(r.cle)).map((r) => r.cle)
    expect(sans).toEqual([])
    for (const r of RUBRIQUES) expect(texteAide(r.cle)).not.toBe(texteAide('inconnue'))
  })

  it('l\'étape Arbitrage de l\'exercice budgétaire garde son propre mode d\'emploi', () => {
    expect(cleAide('/budget', 'arbitrage')).toBe('arbitrage')
    expect(cleAide('/budget', 'enveloppes')).toBe('budget')
    expect(cleAide('/fiches/INI-001', undefined)).toBeUndefined()
  })

  it('une page sans rubrique reçoit le texte par défaut', () => {
    expect(texteAide(undefined)).toContain('pas encore de mode d')
  })

  it('le panneau montre le mode d\'emploi de la page, puis l\'onglet Assistant prépare une question sans l\'envoyer', async () => {
    const w = mount(PanneauAide, { global, attachTo: document.body })
    expect(w.text()).toContain('feuille de route')
    const onglets = w.findAll('[role="tab"]')
    expect(onglets.map((o) => o.text())).toEqual(expect.arrayContaining(['Mode d\'emploi', 'Assistant']))
    await onglets.find((o) => o.text() === 'Assistant')?.trigger('click')
    await w.find('button.poser').trigger('click')
    expect(preparer).toHaveBeenCalledWith('Comment faire sur la page « Roadmap » : ')
    expect(ouvert.value).toBe(false)
    w.unmount()
  })

  it('Échap ferme le panneau ; il se ferme aussi au changement de page', async () => {
    const w = mount(PanneauAide, { global, attachTo: document.body })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(ouvert.value).toBe(false)
    ouvert.value = true
    chemin.value = '/budget'
    await nextTick()
    expect(ouvert.value).toBe(false)
    w.unmount()
  })
})
