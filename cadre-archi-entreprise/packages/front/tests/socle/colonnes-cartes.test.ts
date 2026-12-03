import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import ColonnesCartes from '~/components/socle/ColonnesCartes.vue'

const i18n = createI18n({ legacy: false, locale: 'fr', messages: { fr: { liste: { colonne_vide: 'Aucun élément' } } } })

describe('ColonnesCartes', () => {
  it('affiche une colonne par groupe, vide comprise, et une carte par objet', () => {
    const w = mount(ColonnesCartes, {
      props: { colonnes: [
        { cle: 'a', libelle: 'Arbitrage', cartes: [{ id: 'DEC-001', titre: 'Choix', type: 'decision', statut: 'soumise', atteignables: [], reperes: [{ libelle: 'Décideur', valeur: 'Marie' }] }] },
        { cle: 'b', libelle: 'Dérogation', cartes: [] },
      ] },
      global: { plugins: [i18n], stubs: { IdLink: true, MenuStatut: true, NuxtLink: { template: '<a><slot /></a>' } } },
    })
    expect(w.findAll('section.colonne')).toHaveLength(2)
    expect(w.findAll('article.carte')).toHaveLength(1)
    expect(w.text()).toContain('Choix')
    expect(w.text()).toContain('Marie')
    expect(w.text()).toContain('Aucun élément')
  })
})
