import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Dialogue, { type VarianteDialogue } from '~/components/socle/Dialogue.vue'
import { creerI18n } from '~/i18n/options'

const monter = (variante: VarianteDialogue) =>
  mount(Dialogue, { props: { titre: 'Titre', variante }, slots: { default: '<p>Contenu</p>' }, global: { plugins: [creerI18n()] }, attachTo: document.body })

describe('Dialogue', () => {
  const show = vi.fn()
  const showModal = vi.fn()
  beforeEach(() => {
    show.mockReset()
    showModal.mockReset()
    HTMLDialogElement.prototype.showModal = function () { showModal(); this.setAttribute('open', '') }
    HTMLDialogElement.prototype.show = function () { show(); this.setAttribute('open', '') }
  })
  afterEach(() => { document.body.innerHTML = '' })

  describe('popup : fermeture au clic sur le fond', () => {
    const cliquer = (w: ReturnType<typeof monter>, x: number, y: number): void => {
      const d = w.get('dialog').element
      d.getBoundingClientRect = () => ({ left: 100, top: 100, right: 500, bottom: 400, width: 400, height: 300, x: 100, y: 100, toJSON: () => ({}) })
      d.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }))
    }

    it('un clic dans la marge intérieure de la fenêtre ne la ferme pas', () => {
      const w = monter('popup')
      cliquer(w, 105, 105)
      expect(w.emitted('ferme')).toBeUndefined()
    })

    it('un clic sur le fond, hors de la fenêtre, la ferme', () => {
      const w = monter('popup')
      cliquer(w, 20, 20)
      expect(w.emitted('ferme')).toHaveLength(1)
    })

    it('un clic sur le contenu ne la ferme pas', async () => {
      const w = monter('popup')
      await w.get('p').trigger('click')
      expect(w.emitted('ferme')).toBeUndefined()
    })

    it.each(['sections', 'simple', 'tiroir'] as const)('la variante %s ne se ferme pas au clic sur le fond', (v) => {
      const w = monter(v)
      cliquer(w, 20, 20)
      expect(w.emitted('ferme')).toBeUndefined()
    })
  })

  describe('modalité', () => {
    it('le tiroir s’ouvre non modal : Échap ne ferme pas et ne perd pas la saisie', () => {
      monter('tiroir')
      expect(show).toHaveBeenCalledOnce()
      expect(showModal).not.toHaveBeenCalled()
    })

    it.each(['sections', 'simple', 'popup'] as const)('la variante %s s’ouvre modale', (v) => {
      monter(v)
      expect(showModal).toHaveBeenCalledOnce()
      expect(show).not.toHaveBeenCalled()
    })
  })

  describe('tiroir avec voile (fiche commune, UX-E04-F07)', () => {
    const avecVoile = () => mount(Dialogue, { props: { titre: 'Fiche', variante: 'tiroir', voile: true, croix: true }, slots: { default: '<p>Contenu</p>' }, global: { plugins: [creerI18n()] }, attachTo: document.body })
    it('s\'ouvre modal (voile, focus piégé) au lieu de non modal', () => {
      avecVoile()
      expect(showModal).toHaveBeenCalledOnce()
      expect(show).not.toHaveBeenCalled()
    })
    it('se ferme par la croix, par Échap et par un clic hors du panneau, mais pas dans son contenu', async () => {
      const w = avecVoile()
      await w.get('button.fermer').trigger('click')
      expect(w.emitted('ferme')).toHaveLength(1)
      await w.get('dialog').trigger('cancel')
      expect(w.emitted('ferme')).toHaveLength(2)
      const d = w.get('dialog').element
      d.getBoundingClientRect = () => ({ left: 100, top: 0, right: 500, bottom: 400, width: 400, height: 400, x: 100, y: 0, toJSON: () => ({}) })
      await w.get('p').trigger('click')
      expect(w.emitted('ferme')).toHaveLength(2)
      d.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 20, clientY: 20 }))
      expect(w.emitted('ferme')).toHaveLength(3)
    })
    it('le titre nomme le panneau sans s\'afficher', () => {
      const w = avecVoile()
      expect(w.get('dialog').attributes('aria-labelledby')).toBeDefined()
      expect(w.get('h2').classes()).toContain('visuellement-cache')
    })
  })
})
