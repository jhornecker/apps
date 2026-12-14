import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BarreTemps from '../../app/components/socle/BarreTemps.vue'

describe('BarreTemps', () => {
  it('porte la teinte du portefeuille et la classe de son état', () => {
    const w = mount(BarreTemps, { props: { etat: 'retenue', teinte: 2, texte: 'INI-001', montant: '450 k€', detail: 'détail' } })
    expect(w.classes()).toEqual(expect.arrayContaining(['retenue', 'teinte-2']))
    expect(w.text()).toContain('450 k€')
    expect(w.attributes('title')).toBe('détail')
  })
  it('affiche la pastille d’alerte seulement sur demande', () => {
    expect(mount(BarreTemps, { props: { etat: 'planifiee', teinte: 0, texte: 'x' } }).find('.pastille-alerte').exists()).toBe(false)
    expect(mount(BarreTemps, { props: { etat: 'planifiee', teinte: 0, texte: 'x', alerte: true } }).find('.pastille-alerte').exists()).toBe(true)
  })
})
