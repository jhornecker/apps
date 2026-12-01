import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import { creerI18n } from '~/i18n/options'
import { texteInsight, type InsightApi } from '~/utils/planification'
import { decalerDansListe, deplacerElement, ECHELLE_WSJF, PRIORITES } from '~/utils/priorisation'

const i18n = creerI18n()

describe('PastillePriorite (L4-E05)', () => {
  it('P1, P2 et P3 : libellé court, couleur par variable de thème, jamais de couleur en dur', () => {
    for (const p of PRIORITES) {
      const w = mount(PastillePriorite, { props: { priorite: p }, global: { plugins: [i18n] } })
      expect(w.text()).toBe(p.toUpperCase())
      expect(w.classes()).toContain(`priorite--${p}`)
      expect(w.html()).not.toMatch(/#[0-9a-f]{3,6}/i)
    }
  })
  it('le rang d\'une P1 est dans l\'infobulle et le libellé d\'accessibilité, pas dans la pastille', () => {
    const w = mount(PastillePriorite, { props: { priorite: 'p1', rang: 2 }, global: { plugins: [i18n] } })
    expect(w.text()).toBe('P1')
    expect(w.attributes('title')).toBe('P1, rang 2')
    expect(w.attributes('aria-label')).toBe('P1, rang 2')
    expect(mount(PastillePriorite, { props: { priorite: 'p1' }, global: { plugins: [i18n] } }).attributes('title')).toBe('Priorité 1')
  })
})

describe('insights de planification (L4-E05)', () => {
  const phrase = (i: InsightApi) => texteInsight(i, { t: (c, p, n) => String(i18n.global.t(c, p ?? {}, n ?? 1)), trimestre: (t) => t })
  it('P1 toutes démarrées, P1 non placées', () => {
    expect(phrase({ code: 'p1_demarrees', ton: 'ok', params: { n: 4, trimestre: '2027-T4' } })).toBe('P1 toutes démarrées au plus tard au 2027-T4')
    expect(phrase({ code: 'p1_non_placees', ton: 'alerte', params: { n: 1, total: 3 } })).toBe('1 P1 sur 3 non placée')
    expect(phrase({ code: 'p1_non_placees', ton: 'alerte', params: { n: 2, total: 3 } })).toBe('2 P1 sur 3 non placées')
  })
})

describe('aides de classement (alternative clavier au glisser-déplacer)', () => {
  it('monter et descendre d\'un cran ; hors limites, la liste est rendue telle quelle', () => {
    expect(decalerDansListe(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(decalerDansListe(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b'])
    expect(decalerDansListe(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c'])
    expect(decalerDansListe(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c'])
    expect(decalerDansListe(['a', 'b', 'c'], 5, 1)).toEqual(['a', 'b', 'c'])
  })
  it('déplace à un index cible (glisser-déplacer), sans modifier la liste d\'origine', () => {
    const l = ['a', 'b', 'c', 'd']
    expect(deplacerElement(l, 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(deplacerElement(l, 3, 0)).toEqual(['d', 'a', 'b', 'c'])
    expect(deplacerElement(l, 1, 1)).toBe(l)
    expect(l).toEqual(['a', 'b', 'c', 'd'])
  })
  it('l\'échelle du WSJF est celle du serveur', () => {
    expect(ECHELLE_WSJF).toEqual([1, 2, 3, 5, 8])
  })
})
