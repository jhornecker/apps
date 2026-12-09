import { flushPromises, shallowMount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import FilCapacite from '~/components/fiches/FilCapacite.vue'
import { creerI18n } from '~/i18n/options'
import Page from '~/pages/fiches/[id].vue'

// Fil d'une fiche de capacité : visible seulement pour une capacité située dans l'arbre (ancêtres ou orpheline), jamais pour une zone ni un autre type ;
// la barre haute (fil de l'écran) ne porte pas les ancêtres.
const definirEcran = vi.fn()
const resume = (id: string, titre: string, niveau: string) => ({ id, titre, niveau, statut: 'active' })
const reponse = (objet: Record<string, unknown>, hierarchie: unknown) => ({ objet, sortants: [], entrants: [], modifiable: [], liensGerables: [], statutsAtteignables: [], hierarchie, empreinte: 'e' })

const monter = async (id: string, fiche: unknown) => {
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('onMounted', onMounted)
  vi.stubGlobal('definirEcran', definirEcran)
  vi.stubGlobal('navigateTo', vi.fn())
  vi.stubGlobal('useRoute', () => ({ params: { id }, query: {} }))
  vi.stubGlobal('useApi', () => ({ lire: async () => fiche, ecrire: async () => ({}) }))
  vi.stubGlobal('useOngletUrl', () => ref('synthese'))
  vi.stubGlobal('useExtensions', () => ({ active: () => false, charger: async () => undefined }))
  vi.stubGlobal('useContextePage', () => undefined)
  vi.stubGlobal('surSaisieEnregistree', () => undefined)
  const w = shallowMount(Page, {
    global: { plugins: [creerI18n()], stubs: { FilCapacite: false, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
  })
  await flushPromises()
  return w
}
beforeEach(() => definirEcran.mockClear())
afterEach(() => vi.unstubAllGlobals())

describe('fiche : fil d’Ariane de la capacité', () => {
  it('une capacité rattachée affiche son fil : ancêtres en liens puis elle-même', async () => {
    const hierarchie = { ancetres: [resume('CAP-01', 'Zone', 'zone'), resume('CAP-02', 'Quartier', 'quartier')], enfants: [], orpheline: false }
    const w = await monter('CAP-03', reponse({ id: 'CAP-03', type: 'capacite', titre: 'Îlot', statut: 'active', niveau: 'ilot', parent: 'CAP-02' }, hierarchie))
    expect(w.findComponent(FilCapacite).exists()).toBe(true)
    expect(w.findComponent(FilCapacite).findAll('a').map((a) => a.attributes('href'))).toEqual(['/fiches/CAP-01', '/fiches/CAP-02'])
  })
  it('une orpheline affiche son fil (lien vers le bloc des orphelines) d’après le statut du serveur', async () => {
    const w = await monter('CAP-47', reponse({ id: 'CAP-47', type: 'capacite', titre: 'Quartier', statut: 'active', niveau: 'quartier', parent: null }, { ancetres: [], enfants: [], orpheline: true }))
    expect(w.findComponent(FilCapacite).findAll('a').map((a) => a.attributes('href'))).toEqual(['/capacites#orphelines'])
  })
  it('une zone (sans ancêtre, non orpheline) n’affiche pas de fil', async () => {
    const w = await monter('CAP-01', reponse({ id: 'CAP-01', type: 'capacite', titre: 'Zone', statut: 'active', niveau: 'zone', parent: null }, { ancetres: [], enfants: [resume('CAP-02', 'Quartier', 'quartier')], orpheline: false }))
    expect(w.findComponent(FilCapacite).exists()).toBe(false)
  })
  it('un autre type de fiche n’affiche jamais le fil des capacités', async () => {
    const w = await monter('G-03', reponse({ id: 'G-03', type: 'gap', titre: 'Écart', statut: 'ouvert' }, null))
    expect(w.findComponent(FilCapacite).exists()).toBe(false)
  })
  it('le fil de la barre haute ne contient pas les ancêtres : la rubrique puis l’ID de la capacité', async () => {
    const hierarchie = { ancetres: [resume('CAP-01', 'Zone', 'zone')], enfants: [], orpheline: false }
    await monter('CAP-02', reponse({ id: 'CAP-02', type: 'capacite', titre: 'Quartier', statut: 'active', niveau: 'quartier', parent: 'CAP-01' }, hierarchie))
    const [[ecran]] = definirEcran.mock.calls.slice(-1) as [[{ fil: { libelle: string }[] }]]
    expect(ecran.fil.map((e) => e.libelle)).toEqual(['Capacités métier', 'CAP-02'])
    expect(JSON.stringify(ecran.fil)).not.toContain('Zone')
  })
})
