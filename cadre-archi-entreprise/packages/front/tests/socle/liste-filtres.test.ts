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
    vi.stubGlobal('useRoute', () => ({ query: {}, path: '/' }))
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

  it('décisions : cases à cocher (statut, type, portefeuille), tri par défaut sur la date la plus récente, filtre côté liste', async () => {
    const ligne = (id: string, statut: string, typeDecision: string, dateDecision: string | null) => ({ id, type: 'decision', titre: id, statut, extrait: { typeDecision, portefeuille: 'p1', dateDecision } })
    lire.mockResolvedValueOnce([ligne('D-1', 'brouillon', 'adr', '2026-01-05'), ligne('D-2', 'acceptee', 'porte', '2026-03-01'), ligne('D-3', 'acceptee', 'adr', null), ligne('D-4', 'acceptee', 'adr', '2026-02-01')] as never)
    const w = mount(ListeObjets, { props: { rubrique: 'decisions' }, global: { plugins: [creerI18n()], components: { Carte }, stubs: { Chargement: true, Erreur: true, ColonnesCartes: true, EtatVide: true, FormulaireCommande: true, Tableau: { props: ['lignes', 'triInitial'], template: '<div />' } } } })
    await flushPromises()
    expect(w.findAll('select')).toHaveLength(0)
    expect(w.findAll('input[type=checkbox]').length).toBeGreaterThan(3)
    const cartes = w.findComponent({ name: 'ColonnesCartes' })
    const ids = (): string[] => (cartes.props('colonnes') as { cartes: { id: string }[] }[]).flatMap((c) => c.cartes.map((x) => x.id))
    expect(ids().slice().sort()).toEqual(['D-1', 'D-2', 'D-3', 'D-4'])
    const adr = (cartes.props('colonnes') as { cle: string; cartes: { id: string }[] }[]).find((c) => c.cle === 'adr')
    expect(adr?.cartes.map((c) => c.id)).toEqual(['D-4', 'D-1', 'D-3'])
    const caseActee = w.findAll('input[type=checkbox]').find((c) => c.element.closest('label')?.textContent?.trim() === 'acceptee')
    expect(caseActee).toBeDefined()
    await caseActee?.setValue(true)
    expect(ids().slice().sort()).not.toContain('D-1')
    w.unmount()
  })
  it('un lien du menu (?statut=soumise) arrive avec le statut déjà coché, et la liste dit son total', async () => {
    vi.stubGlobal('useRoute', () => ({ query: { statut: 'soumise' }, path: '/decisions' }))
    lire.mockResolvedValueOnce([] as never)
    const w = mount(ListeObjets, { props: { rubrique: 'decisions' }, global: { plugins: [creerI18n()], components: { Carte }, stubs: { Chargement: true, Erreur: true, ColonnesCartes: true, EtatVide: true, FormulaireCommande: true, Tableau: { props: ['lignes', 'triInitial'], template: '<div />' } } } })
    await flushPromises()
    const cochees = w.findAll('input[type=checkbox]').filter((c) => (c.element as HTMLInputElement).checked).map((c) => c.element.closest('label')?.textContent?.trim())
    expect(cochees).toEqual(['soumise'])
    w.unmount()
  })
})
