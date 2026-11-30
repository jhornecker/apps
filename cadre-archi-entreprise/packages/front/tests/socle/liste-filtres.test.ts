import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import ListeObjets from '~/components/socle/ListeObjets.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'

describe('ListeObjets : filtres', () => {
  const lire = vi.fn(async () => [])
  beforeEach(() => {
    vi.stubGlobal('useApi', () => ({ lire }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: ref({ origines: [], portefeuilles: [], erreur: null, source: 'defaut' }), charger: async () => undefined, libelle: (c: string) => c }))
    vi.stubGlobal('useFormat', () => ({ date: String, echeance: String, nombre: String }))
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
    vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['architecte'] }) }))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('onMounted', onMounted)
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('chaque filtre à choix démarre sur « Toutes les … » (sélectionné), et le statut sur « Tous les statuts »', async () => {
    const w = mount(ListeObjets, { props: { rubrique: 'regles' }, global: { plugins: [creerI18n()], components: { Carte }, stubs: { Chargement: true, Erreur: true, Tableau: true, EtatVide: true, FormulaireCommande: true } } })
    await flushPromises()
    const selects = w.findAll('select')
    expect(selects.length).toBeGreaterThanOrEqual(2)
    for (const s of selects) {
      const el = s.element as HTMLSelectElement
      expect(el.selectedIndex, 'option vide sélectionnée').toBe(0)
      expect(el.value).toBe('')
    }
    expect(w.text()).toContain('Toutes les familles')
    w.unmount()
  })
})
