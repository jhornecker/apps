import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import { creerI18n } from '~/i18n/options'
import { ECHELLE_TAILLE, ECHELLE_VALEUR, echelleNote, PRIORITES } from '~/utils/priorisation'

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
  it('l\'infobulle et le libellé d\'accessibilité portent la priorité en toutes lettres', () => {
    const w = mount(PastillePriorite, { props: { priorite: 'p1' }, global: { plugins: [i18n] } })
    expect(w.attributes('title')).toBe('Priorité 1')
    expect(w.attributes('aria-label')).toBe('Priorité 1')
  })
})

describe('échelles des notes WSJF', () => {
  it('les échelles sont celles du serveur : 1 à 5 pour le coût du retard, 1, 2, 3, 5, 8 pour la taille (UX-E08-F01)', () => {
    expect(ECHELLE_VALEUR).toEqual([1, 2, 3, 4, 5])
    expect(ECHELLE_TAILLE).toEqual([1, 2, 3, 5, 8])
    expect(['valeurMetier', 'urgence', 'reductionRisque'].map((c) => echelleNote(c as 'urgence'))).toEqual([ECHELLE_VALEUR, ECHELLE_VALEUR, ECHELLE_VALEUR])
    expect(echelleNote('taille')).toBe(ECHELLE_TAILLE)
  })
})
