import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FenetrePortefeuille from '~/components/parametrage/FenetrePortefeuille.vue'
import { creerI18n } from '~/i18n/options'
import type { PortefeuilleApi } from '~/utils/parametrage'

const existant = { code: 'data', libelle: 'Données', proprietaire: 'Responsable fictif', instance: 'INS-01', plafondP1: 4 } as PortefeuilleApi

describe('FenetrePortefeuille (popin Portefeuilles)', () => {
  const ecrire = vi.fn()
  beforeEach(() => {
    ecrire.mockReset()
    ecrire.mockImplementation(async (_chemin: string, _methode: string, corps: PortefeuilleApi) => corps)
    vi.stubGlobal('useApi', () => ({ ecrire }))
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  })
  afterEach(() => { document.body.innerHTML = '' })

  const monter = (portefeuille?: PortefeuilleApi) =>
    mount(FenetrePortefeuille, { props: { portefeuille }, global: { plugins: [creerI18n()] }, attachTo: document.body })

  it('création : le code est saisissable, la commande créée est envoyée avec les champs normalisés', async () => {
    const w = monter()
    const code = w.get('#ptf-code')
    expect(code.attributes('readonly')).toBeUndefined()
    await code.setValue(' essai ')
    await w.get('#ptf-libelle').setValue('Essai')
    await w.get('#ptf-plafond').setValue('3')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerPortefeuille', 'POST', { code: 'essai', libelle: 'Essai', proprietaire: null, instance: null, plafondP1: 3 })
    expect(w.emitted('fait')?.[0]).toEqual([{ libelle: 'Essai', modifie: false }])
  })

  it('modification : le code est en lecture seule et la commande modifiée est envoyée', async () => {
    const w = monter(existant)
    const code = w.get('#ptf-code')
    expect(code.attributes('readonly')).toBeDefined()
    expect((code.element as HTMLInputElement).value).toBe('data')
    await w.get('#ptf-libelle').setValue('Données de référence')
    await w.get('#ptf-plafond').setValue('')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierPortefeuille', 'POST', { code: 'data', libelle: 'Données de référence', proprietaire: 'Responsable fictif', instance: 'INS-01', plafondP1: null })
    expect(w.emitted('fait')?.[0]).toEqual([{ libelle: 'Données de référence', modifie: true }])
  })

  it('un plafond invalide est refusé avec le libellé du champ, jamais son nom technique', async () => {
    const w = monter(existant)
    await w.get('#ptf-plafond').setValue('abc')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.text()).toContain('Plafond de P1')
    expect(w.text()).not.toContain('plafondP1')
  })
})
