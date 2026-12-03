import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref } from 'vue'
import Chargement from '~/components/socle/Chargement.vue'
import TableauPortefeuilles from '~/components/socle/TableauPortefeuilles.vue'
import { creerI18n } from '~/i18n/options'

describe('TableauPortefeuilles (cartes par portefeuille, glisser-déposer)', () => {
  const ecrire = vi.fn()
  const initiatives = [
    { id: 'INI-001', type: 'initiative', titre: 'Une', statut: 'en_instruction', extrait: { portefeuille: 'digital', origine: 'metier' } },
    { id: 'INI-002', type: 'initiative', titre: 'Deux', statut: 'brouillon', extrait: { portefeuille: null, origine: null } },
  ]
  beforeEach(() => {
    ecrire.mockReset().mockResolvedValue({})
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('onMounted', onMounted)
    vi.stubGlobal('useApi', () => ({ lire: async () => structuredClone(initiatives), ecrire }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: ref({ origines: ['metier'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }], erreur: null }), charger: async () => undefined }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = async () => {
    const w = mount(TableauPortefeuilles, { global: { plugins: [creerI18n()], components: { Chargement }, stubs: { IdLink: true, Pill: true, Erreur: true } } })
    await flushPromises()
    return w
  }

  it('une colonne « non affectées » et une par portefeuille, les cartes dans la bonne', async () => {
    const w = await monter()
    const colonnes = w.findAll('.colonne')
    expect(colonnes).toHaveLength(3)
    expect(colonnes[0]?.text()).toContain('Deux')
    expect(colonnes[1]?.text()).toContain('Une')
    expect(colonnes[2]?.findAll('.carte-ini')).toHaveLength(0)
  })
  it('déposer une carte dans une colonne rattache l\'initiative', async () => {
    const w = await monter()
    const donnees = { getData: () => 'INI-002', setData: vi.fn() }
    await w.findAll('.colonne')[2]?.trigger('drop', { dataTransfer: donnees })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherInitiative', 'POST', { id: 'INI-002', portefeuille: 'finance' })
    expect(w.findAll('.colonne')[2]?.text()).toContain('Deux')
  })
  it('déposer dans « non affectées » vide le portefeuille ; un refus annule le déplacement', async () => {
    const w = await monter()
    await w.findAll('.colonne')[0]?.trigger('drop', { dataTransfer: { getData: () => 'INI-001' } })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherInitiative', 'POST', { id: 'INI-001', portefeuille: null })
    ecrire.mockRejectedValueOnce(Object.assign(new Error('x'), { data: { code: 'non_autorise' } }))
    await w.findAll('.colonne')[1]?.trigger('drop', { dataTransfer: { getData: () => 'INI-002' } })
    await flushPromises()
    expect(w.findAll('.colonne')[0]?.text()).toContain('Deux')
  })
  it('le menu de la carte donne le même geste au clavier', async () => {
    const w = await monter()
    await w.findAll('.colonne')[1]?.find('select').setValue('finance')
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherInitiative', 'POST', { id: 'INI-001', portefeuille: 'finance' })
  })
})
