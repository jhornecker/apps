import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import { creerI18n } from '~/i18n/options'
import { CREATIONS } from '~/utils/actions'

// La fenêtre « Créer une application » demande tout ce que le back exige : identifiant, titre, statut, nature, hébergement, criticité.
afterEach(() => vi.unstubAllGlobals())
const monter = (ecrire = vi.fn(async () => ({ id: 'APP-900' }))) => {
  vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire }))
  return { ecrire, w: mount(FormulaireCommande, { props: { action: CREATIONS['application'] as never }, global: { plugins: [creerI18n()] }, attachTo: document.body }) }
}

describe('création d\'une application', () => {
  it('propose les quatre listes du domaine, sans valeur présélectionnée, et libellés lisibles', () => {
    const { w } = monter()
    const libelles = w.findAll('label').map((l) => l.text())
    for (const l of ['Statut *', 'Nature *', 'Hébergement *', 'Criticité *']) expect(libelles).toContain(l)
    expect((w.find('#f-statut').element as HTMLSelectElement).value).toBe('')
    expect(w.findAll('#f-statut option').map((o) => o.attributes('value'))).toEqual(['', 'actuelle', 'cible', 'a_decommissionner', 'decommissionnee'])
    expect(w.findAll('#f-nature option').map((o) => o.attributes('value'))).toEqual(['', 'developpement', 'progiciel', 'saas'])
    expect(w.findAll('#f-hebergement option').map((o) => o.attributes('value'))).toEqual(['', 'on_premise', 'cloud', 'saas'])
    expect(w.findAll('#f-criticite option').map((o) => o.attributes('value'))).toEqual(['', 'basse', 'moyenne', 'haute'])
    w.unmount()
  })

  it('un champ manquant est refusé côté front, sans appel', async () => {
    const { w, ecrire } = monter()
    await w.find('#f-id').setValue('app-900')
    await w.find('#f-titre').setValue('Nouvelle appli')
    await w.find('#f-statut').setValue('actuelle')
    await w.find('#f-nature').setValue('saas')
    await w.find('#f-criticite').setValue('haute')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.text()).toContain('Ce champ est obligatoire.')
    w.unmount()
  })

  it('création complète : le corps porte les quatre valeurs', async () => {
    const { w, ecrire } = monter()
    await w.find('#f-id').setValue('app-900')
    await w.find('#f-titre').setValue('Nouvelle appli')
    await w.find('#f-statut').setValue('actuelle')
    await w.find('#f-nature').setValue('saas')
    await w.find('#f-hebergement').setValue('cloud')
    await w.find('#f-criticite').setValue('haute')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/mettreAJourApplication', 'POST', { id: 'APP-900', titre: 'Nouvelle appli', statut: 'actuelle', nature: 'saas', hebergement: 'cloud', criticite: 'haute' })
    expect(w.emitted('fait')).toHaveLength(1)
    w.unmount()
  })
})
