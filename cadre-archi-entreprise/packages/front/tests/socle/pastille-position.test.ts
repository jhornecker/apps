import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import Pill from '~/components/socle/Pill.vue'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'
import { creerI18n } from '~/i18n/options'
import { positionMenu } from '~/utils/position-menu'

const FENETRE = { width: 1100, height: 700 }
const MENU = { width: 180, height: 120 }

describe('positionMenu : position fixe d\'un menu de pastille', () => {
  it('sous le déclencheur quand il y a la place', () => {
    expect(positionMenu({ top: 100, bottom: 124, left: 300 }, MENU, FENETRE)).toEqual({ top: 130, left: 300, dessus: false })
  })
  it('au-dessus quand il n\'y a pas la place dessous (dernière ligne)', () => {
    const p = positionMenu({ top: 660, bottom: 684, left: 300 }, MENU, FENETRE)
    expect(p).toEqual({ top: 660 - 6 - 120, left: 300, dessus: true })
  })
  it('reste dessous quand il n\'y a la place ni dessus ni dessous', () => {
    expect(positionMenu({ top: 20, bottom: 44, left: 10 }, { width: 180, height: 900 }, FENETRE).dessus).toBe(false)
  })
  it('reste dans la fenêtre à droite et à gauche', () => {
    expect(positionMenu({ top: 100, bottom: 124, left: 1050 }, MENU, FENETRE).left).toBe(1100 - 180 - 6)
    expect(positionMenu({ top: 100, bottom: 124, left: -20 }, MENU, FENETRE).left).toBe(6)
  })
})

describe('PastilleEditable : menu en position fixe', () => {
  afterEach(() => { document.body.innerHTML = '' })
  const monter = () => mount(PastilleEditable, {
    attachTo: document.body,
    props: { options: [{ valeur: 'a', libelle: 'A' }, { valeur: 'b', libelle: 'B' }], etiquette: 'Changer', menu: 'Valeurs', libelle: 'A' },
    global: { plugins: [creerI18n()], components: { Pill } },
  })
  const rect = (r: Partial<DOMRect>): DOMRect => ({ x: 0, y: 0, width: 0, height: 0, top: 0, right: 0, bottom: 0, left: 0, toJSON: () => ({}), ...r })

  it('le menu est positionné sur le déclencheur (top, left posés), au-dessus en bas de fenêtre', async () => {
    const w = monter()
    const declencheur = w.get('button.declencheur').element
    declencheur.getBoundingClientRect = () => rect({ top: 660, bottom: 684, left: 300, width: 40, height: 24 })
    const proto = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = function () { return this.getAttribute('role') === 'menu' ? rect({ width: 180, height: 120 }) : proto.call(this) }
    try {
      await w.get('button.declencheur').trigger('click')
      await flushPromises()
      const menu = w.get('[role="menu"]').element as HTMLElement
      expect(menu.style.left).toBe('300px')
      expect(menu.style.top).toBe(`${660 - 6 - 120}px`)
      expect(menu.dataset['dessus']).toBe('true')
    } finally { HTMLElement.prototype.getBoundingClientRect = proto }
    w.unmount()
  })

  it('le défilement d\'un conteneur et le redimensionnement ferment le menu', async () => {
    const w = monter()
    await w.get('button.declencheur').trigger('click')
    await flushPromises()
    expect(w.find('[role="menu"]').exists()).toBe(true)
    document.body.dispatchEvent(new Event('scroll'))
    await flushPromises()
    expect(w.find('[role="menu"]').exists()).toBe(false)
    await w.get('button.declencheur').trigger('click')
    await flushPromises()
    window.dispatchEvent(new Event('resize'))
    await flushPromises()
    expect(w.find('[role="menu"]').exists()).toBe(false)
    w.unmount()
  })
})
