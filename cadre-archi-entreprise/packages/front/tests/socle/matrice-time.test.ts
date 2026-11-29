import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import MatriceTime from '~/components/applications/MatriceTime.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { creerI18n } from '~/i18n/options'
import Page from '~/pages/applications.vue'
import { positionDansQuadrant, QUADRANTS, type MatriceApi } from '~/utils/time'

const p = (id: string, titre: string, adequationFonctionnelle: number | null, santeTechnique: number | null, ecart = false) => ({ id, titre, adequationFonctionnelle, santeTechnique, ecart })
const MATRICE: MatriceApi = {
  total: 5,
  quadrants: {
    migrate: [p('APP-007', 'Rentes', 4, 2)],
    invest: [p('APP-003', 'Gestion Vie', 5, 4), p('APP-011', 'Tarificateur', 4, 5, true)],
    eliminate: [p('APP-020', 'GED historique', 2, 1)],
    tolerate: [],
  },
  nonClassees: [p('APP-099', 'Extranet', null, null)],
}
const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, Chargement: { template: '<div class="chargement" />' }, Erreur: { emits: ['reessayer'], template: '<button class="erreur" @click="$emit(\'reessayer\')" />' } }
const global = () => ({ plugins: [creerI18n()], components: { Carte, EtatVide }, stubs })

describe('positionDansQuadrant', () => {
  it('reste à l’intérieur du quadrant : les notes faibles à gauche/en bas, bonnes à droite/en haut', () => {
    const faible = positionDansQuadrant('eliminate', { adequationFonctionnelle: 1, santeTechnique: 1 }, 0)
    const bonne = positionDansQuadrant('invest', { adequationFonctionnelle: 5, santeTechnique: 5 }, 0)
    expect(faible.x).toBeLessThan(bonne.x)
    expect(faible.y).toBeGreaterThan(bonne.y)
    for (const q of QUADRANTS) for (const n of [null, 1, 3, 5]) {
      const { x, y } = positionDansQuadrant(q, { adequationFonctionnelle: n, santeTechnique: n }, 3)
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100)
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(100)
    }
  })
  it('ramène une note hors quadrant dans le quadrant, centre une note absente, écarte les voisins', () => {
    const hors = positionDansQuadrant('eliminate', { adequationFonctionnelle: 5, santeTechnique: 5 }, 0)
    const dedans = positionDansQuadrant('eliminate', { adequationFonctionnelle: 2, santeTechnique: 2 }, 0)
    expect(hors).toEqual(dedans)
    expect(positionDansQuadrant('invest', { adequationFonctionnelle: null, santeTechnique: null }, 1.5 + 1.5).x).toBe(50)
    const a = positionDansQuadrant('invest', { adequationFonctionnelle: 4, santeTechnique: 4 }, 0)
    const b = positionDansQuadrant('invest', { adequationFonctionnelle: 4, santeTechnique: 4 }, 1)
    expect(a.y).not.toBe(b.y)
  })
})

describe('MatriceTime', () => {
  beforeEach(() => { vi.stubGlobal('ref', ref); vi.stubGlobal('computed', computed) })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = (lire: () => Promise<unknown>) => {
    vi.stubGlobal('useApi', () => ({ lire }))
    return mount(MatriceTime, { global: global() })
  }

  it('affiche quatre quadrants avec titre et description, et chaque application dans son quadrant, en lien vers sa fiche', async () => {
    const lire = vi.fn(async () => MATRICE)
    const w = monter(lire)
    expect(w.find('.chargement').exists()).toBe(true)
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('matrice-time')
    const q = (c: string) => w.find(`[data-quadrant="${c}"]`)
    expect(w.findAll('section.quadrant')).toHaveLength(4)
    expect(q('migrate').text()).toContain('bonne adéquation, technique faible')
    expect(q('migrate').text()).toContain('Rentes')
    expect(q('invest').findAll('a.point-lien').map((a) => a.attributes('href'))).toEqual(['/fiches/APP-003', '/fiches/APP-011'])
    expect(q('eliminate').text()).toContain('GED historique')
    expect(q('tolerate').findAll('a.point-lien')).toHaveLength(0)
    expect(q('tolerate').text()).toContain('Tolerate')
  })
  it('liste les non classées sous le 2x2 et signale l’écart sans couleur en dur', async () => {
    const w = monter(async () => MATRICE)
    await flushPromises()
    expect(w.find('.non-classees').text()).toContain('Extranet')
    expect(w.find('a.point-lien--ecart').attributes('aria-label')).toContain('un autre quadrant')
    expect(w.text()).toContain('Un point plein signale')
    expect(w.html()).not.toMatch(/#[0-9a-f]{3,6}\b/i)
    expect(w.html()).not.toContain('v-html')
  })
  it('la matrice est en lecture seule : ni bouton ni glisser-déposer', async () => {
    const w = monter(async () => MATRICE)
    await flushPromises()
    expect(w.findAll('button')).toHaveLength(0)
    expect(w.findAll('[draggable="true"]')).toHaveLength(0)
  })
  it('état vide explicite sans application', async () => {
    const w = monter(async () => ({ total: 0, quadrants: { migrate: [], invest: [], eliminate: [], tolerate: [] }, nonClassees: [] }))
    await flushPromises()
    expect(w.text()).toContain('Aucune application à placer')
    expect(w.find('section.quadrant').exists()).toBe(false)
  })
  it('erreur de l’API : écran d’erreur, puis nouvel essai', async () => {
    const lire = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(MATRICE)
    const w = monter(lire)
    await flushPromises()
    expect(w.find('.erreur').exists()).toBe(true)
    await w.find('.erreur').trigger('click')
    await flushPromises()
    expect(w.find('section.quadrant').exists()).toBe(true)
  })
})

describe('page Applications', () => {
  beforeEach(() => { vi.stubGlobal('ref', ref); vi.stubGlobal('computed', computed); vi.stubGlobal('useApi', () => ({ lire: async () => MATRICE })) })
  afterEach(() => { vi.unstubAllGlobals() })
  it('réunit le 2x2 et la liste, avec la mention de l’ADR', async () => {
    const w = mount(Page, { global: { ...global(), stubs: { ...stubs, ListeObjets: { template: '<div class="liste-apps" />' } } } })
    await flushPromises()
    expect(w.find('[data-quadrant="invest"]').exists()).toBe(true)
    expect(w.find('.liste-apps').exists()).toBe(true)
    expect(w.text()).toContain('Un changement de classement TIME passe par un ADR.')
  })
})
