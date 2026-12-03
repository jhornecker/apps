import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import Page from '~/pages/roadmap-brouillon.vue'

const BROUILLON = { nom: 'Codir', creePar: 'a.durand', creeLe: '2026-12-03T10:00:00Z', modifieLe: '2026-12-03T10:00:00Z', version: 3, curseur: 1, empreinteVigueur: 'h', ecarts: [{ initiative: 'INI-001', debut: '2028-T1', fin: null, annulee: false }], journal: [{ type: 'ecart', groupe: null, date: 'd', auteur: 'a' }], postits: [{ id: 'PI-001', initiative: null, texte: '<b>À voir</b>', x: 10, y: 10, auteur: 'a.durand', date: '2026-12-03T10:00:00Z' }] }
const VUE = { lignes: [{ initiative: 'INI-001', titre: 'Portail', portefeuille: 'digital', vigueur: { debut: '2027-T1', fin: '2027-T4' }, brouillon: { debut: '2028-T1', fin: '2028-T4' }, annulee: false, modifiee: true, notes: 0 }] }
const IMPACT = { nom: 'Codir', dependancesNonTenues: { vigueur: 1, brouillon: 4, ecart: 3 }, adherencesProposees: { vigueur: 2, brouillon: 2, ecart: 0 }, nouvelles: [{ id: 'a>b', a: 'INI-001', b: 'INI-002', niveau: 'rouge', aTitre: 'Portail', bTitre: 'Socle' }], resolues: [], caduques: [], adherencesNouvelles: [], adherencesResolues: [], annulees: [] }
const stubs = { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}</a>' }, Chargement: true, Erreur: true, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }

describe('page Roadmap en brouillon', () => {
  const lire = vi.fn()
  const ecrire = vi.fn()
  beforeEach(() => {
    lire.mockReset()
    ecrire.mockReset()
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('definirEcran', () => undefined)
    for (const [n, f] of Object.entries({ computed, onMounted, onBeforeUnmount, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const page = () => mount(Page, { global: { plugins: [creerI18n()], components: { Carte }, stubs } })

  it('sans brouillon : propose d\'en ouvrir un, et l\'envoie', async () => {
    lire.mockResolvedValue(null)
    ecrire.mockResolvedValue(BROUILLON)
    lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? null : c.endsWith('vue') ? VUE : IMPACT))
    const w = page()
    await flushPromises()
    expect(w.text()).toContain('Aucun brouillon en cours')
    await w.find('input[type="text"]').setValue('Codir')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerBrouillonRoadmap', 'POST', { nom: 'Codir' })
  })
  it('avec brouillon : barre d\'actions, lignes, impact avec écart, post-it en texte brut', async () => {
    lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? BROUILLON : c.endsWith('vue') ? VUE : IMPACT))
    const w = page()
    await flushPromises()
    expect(w.find('[role="toolbar"]').text()).toContain('Codir')
    expect(w.findAll('.ligne')).toHaveLength(1)
    expect(w.text()).toContain('4 dépendances non tenues (+3)')
    expect(w.find('.postit .texte-postit').text()).toBe('<b>À voir</b>')
    expect(w.find('.postit b').exists()).toBe(false)
  })
  it('un geste de la grille est envoyé au serveur ; Annuler appelle la commande, puis les lignes sont relues', async () => {
    lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? BROUILLON : c.endsWith('vue') ? VUE : IMPACT))
    ecrire.mockResolvedValue(BROUILLON)
    const w = page()
    await flushPromises()
    await w.find('.barre.active').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierEcartBrouillon', 'POST', { initiative: 'INI-001', debut: '2028-T2', fin: '2029-T1' })
    const annuler = w.findAll('[role="toolbar"] button').find((b) => b.text() === 'Annuler')
    await annuler?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/annulerGesteBrouillon', 'POST', {})
  })
  it('jeter demande une confirmation avant d\'écrire', async () => {
    lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? BROUILLON : c.endsWith('vue') ? VUE : IMPACT))
    ecrire.mockResolvedValue({})
    const w = page()
    await flushPromises()
    await w.findAll('[role="toolbar"] button').find((b) => b.text() === 'Jeter le brouillon')?.trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('[role="alertdialog"] button.danger').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/jeterBrouillonRoadmap', 'POST', {})
    expect(w.text()).toContain('Aucun brouillon en cours')
  })
})
