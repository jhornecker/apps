import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'

describe('ListeGeree (composant commun des listes)', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    vi.stubGlobal('useApi', () => ({ lire: async () => [{ id: 'ADR-002', type: 'decision', titre: 'Choix', statut: 'soumise' }] }))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const global = { plugins: [creerI18n()], components: { Carte, EtatVide, Tableau }, stubs: { IdLink: true, Pill: true } }
  const colonnes = [{ cle: 'id', libelle: 'ID' }, { cle: 'titre', libelle: 'Titre' }]
  const lignes = [{ id: 'A-1', titre: 'Un' }]

  it('le « + » n\'existe que si l\'ajout est permis', () => {
    const lecture = mount(ListeGeree, { props: { titre: 'Liste', colonnes, lignes, cleLigne: 'id' }, global })
    expect(lecture.find('.carte-action').exists()).toBe(false)
    const ecriture = mount(ListeGeree, { props: { titre: 'Liste', colonnes, lignes, cleLigne: 'id', ajout: { libelle: 'Ajouter un élément' } }, global })
    expect(ecriture.find('[aria-label="Ajouter un élément"]').exists()).toBe(true)
  })
  it('avec une recherche : le « + » ouvre l\'écran commun, un choix est annoncé et referme (sauf multiple)', async () => {
    const w = mount(ListeGeree, { props: { titre: 'Liste', colonnes, lignes, cleLigne: 'id', ajout: { libelle: 'Ajouter', recherche: { titre: 'Chercher un ADR', types: ['decision'] } } }, global, attachTo: document.body })
    await w.find('[aria-label="Ajouter"]').trigger('click')
    await flushPromises()
    expect(document.querySelector('dialog h2')?.textContent).toBe('Chercher un ADR')
    ;(document.querySelector('.resultats button') as HTMLButtonElement).click()
    await flushPromises()
    expect(w.emitted('choisi')?.[0]).toEqual([{ id: 'ADR-002', type: 'decision', titre: 'Choix', statut: 'soumise' }])
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false)
    w.unmount()
  })
  it('sans recherche : le « + » annonce `ajouter` (saisie libre)', async () => {
    const w = mount(ListeGeree, { props: { titre: 'Liste', colonnes, lignes, cleLigne: 'id', ajout: { libelle: 'Ajouter' } }, global })
    await w.find('[aria-label="Ajouter"]').trigger('click')
    expect(w.emitted('ajouter')).toHaveLength(1)
  })
  it('gestes par ligne dans une colonne dédiée, état vide sinon', () => {
    const w = mount(ListeGeree, { props: { titre: 'Liste', colonnes, lignes, cleLigne: 'id', vide: { titre: 'Rien' } }, global, slots: { gestes: '<button class="geste">Supprimer</button>' } })
    expect(w.find('td .geste').exists()).toBe(true)
    const vide = mount(ListeGeree, { props: { titre: 'Liste', colonnes, lignes: [], cleLigne: 'id', vide: { titre: 'Rien du tout' } }, global })
    expect(vide.text()).toContain('Rien du tout')
  })
})
