import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import NomPersonne from '~/components/socle/NomPersonne.vue'
import { creerI18n } from '~/i18n/options'
import { nomAffiche } from '~/utils/personnes'

// Annuaire partout (LLD annuaire-partout, A3) : le nom complet quand l'API le rend, sinon l'identifiant ; jamais d'erreur. Données fictives.
const global = { plugins: [creerI18n()] }
const noms = { 'a.durand': { nom: 'Camille Durand', direction: 'Architecture' } }

describe('NomPersonne', () => {
  it('montre le nom de l\'annuaire et l\'avatar à initiales du nom', () => {
    const w = mount(NomPersonne, { props: { id: 'a.durand', noms }, global })
    expect(w.text()).toContain('Camille Durand')
    expect(w.text()).not.toContain('a.durand')
    expect(w.find('.avatar').text()).toBe('CD')
  })
  it('un identifiant absent de noms (ou sans noms) se montre tel quel', () => {
    expect(mount(NomPersonne, { props: { id: 'x.inconnu', noms }, global }).text()).toContain('x.inconnu')
    expect(mount(NomPersonne, { props: { id: 'x.inconnu' }, global }).find('.avatar').text()).toBe('XI')
  })
  it('sans avatar : le nom seul', () => {
    const w = mount(NomPersonne, { props: { id: 'a.durand', noms, sansAvatar: true }, global })
    expect(w.text()).toBe('Camille Durand')
    expect(w.find('.avatar').exists()).toBe(false)
  })
  it('nomAffiche : repli sur l\'identifiant, vide si rien', () => {
    expect(nomAffiche(noms, 'a.durand')).toBe('Camille Durand')
    expect(nomAffiche(undefined, 'a.durand')).toBe('a.durand')
    expect(nomAffiche(noms, null)).toBe('')
  })
})
