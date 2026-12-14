import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import AvisDesignAuthority from '~/components/fiches/AvisDesignAuthority.vue'
import ConformiteInitiative from '~/components/fiches/ConformiteInitiative.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import type { FicheVue } from '~/utils/fiches/types'
import { PERMIS, REFUSE, revueA, revueB, revues } from './revues-fixtures'

const i18n = creerI18n()
const stubs = { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, Pill: true }
const SEANCE = (id: string, date: string) => ({ id, typeInstance: 'design_authority', date, statut: 'planifiee', jours: 10 })
/** Revue B dont seul l'avis préalable change d'un cas à l'autre ; le serveur annonce le geste « demander l'avis ». */
const avis = (a: Partial<ReturnType<typeof revueB>['avisPrealable']>, demander = PERMIS) =>
  revues([revueB({ avisPrealable: { seance: null, etat: 'a_demander', position: null, decision: null, ...a }, gestes: { ...revueB().gestes, demanderAvis: demander } })])

describe('avis de la Design Authority', () => {
  const lire = vi.fn()
  const ecrire = vi.fn(async () => ({}))
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear()
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
    vi.stubGlobal('useFormat', () => ({ date: (iso: string) => { const [a, m, j] = iso.split('-'); return `${j}/${m}/${a}` } }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = () => mount(AvisDesignAuthority, { props: { id: 'INI-001' }, global: { plugins: [i18n], components: { Carte }, stubs } })

  it('avis demandé : état, décision et séance, sans lien pour redemander', async () => {
    lire.mockResolvedValue(avis({ etat: 'demande', decision: 'DEC-024', seance: SEANCE('REV-1', '2099-01-21') }, REFUSE('avis_deja_demande')))
    const w = monter()
    await flushPromises()
    expect(w.text()).toContain('Demandé · DEC-024 · séance du 21/01/2099')
    expect(w.find('button').exists()).toBe(false)
  })
  it('avis non demandé : lien de demande, qui appelle le serveur sur la revue B', async () => {
    lire.mockResolvedValue(avis({}))
    const w = monter()
    await flushPromises()
    expect(w.text()).toContain('Non demandé')
    await w.find('button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/demanderAvisArchitectureRevue', 'POST', { id: 'INI-001', revue: 'REV-B1' })
  })
  it('séance passée : « aucune séance planifiée »', async () => {
    lire.mockResolvedValue(avis({ seance: SEANCE('REV-0', '2020-12-02') }))
    const w = monter()
    await flushPromises()
    expect(w.text()).toContain('aucune séance planifiée')
    expect(w.text()).not.toContain('02/12/2020')
  })
  it('lecteur : pas de lien de demande ; avis rendu : libellé du serveur', async () => {
    lire.mockResolvedValue(avis({ etat: 'favorable', decision: 'DEC-030' }, REFUSE('role')))
    const w = monter()
    await flushPromises()
    expect(w.text()).toContain('Favorable · DEC-030')
    expect(w.find('button').exists()).toBe(false)
  })
  it('initiative sans revue B : rien n\'est affiché', async () => {
    lire.mockResolvedValue(revues([revueA()]))
    const w = monter()
    await flushPromises()
    expect(w.find('[data-testid="avis-da"]').exists()).toBe(false)
  })
})

describe('conformité', () => {
  const ligne = (id: string, statut: string) => ({ id, titre: `Titre ${id}`, type: 'regle', statut, champs: [] })
  const fiche = {
    sections: [
      { cle: 'sortant_evaluee_sur', sens: 'sortant', colonnes: [], lignes: [ligne('RG-1', 'active'), ligne('RG-2', 'active'), ligne('RG-3', 'active')] },
      { cle: 'entrant_concerne_nc', sens: 'entrant', colonnes: [], lignes: [ligne('NC-1', 'ouverte'), ligne('NC-2', 'levee')] },
      { cle: 'sortant_touche', sens: 'sortant', colonnes: [], lignes: [ligne('APP-1', 'actif'), ligne('APP-2', 'actif')] },
    ],
  } as unknown as FicheVue
  beforeEach(() => { vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() })); for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f) })
  afterEach(() => { vi.unstubAllGlobals() })
  it('trois pastilles : règles, non-conformités ouvertes seulement, applications ; un clic déplie la liste', async () => {
    const w = mount(ConformiteInitiative, { props: { id: 'INI-001', fiche }, global: { plugins: [i18n], components: { Carte }, stubs } })
    const pastilles = w.findAll('.pastille').map((p) => p.text())
    expect(pastilles[0]).toContain('3 règles évaluées')
    expect(pastilles[1]).toContain('1 non-conformité ouverte')
    expect(pastilles[2]).toContain('2 applications touchées')
    await w.findAll('.pastille')[1]?.trigger('click')
    expect(w.text()).toContain('NC-1')
    expect(w.text()).not.toContain('NC-2')
  })
})
