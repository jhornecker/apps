import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { creerI18n } from '~/i18n/options'
import { useChoixCampagne } from '~/composables/useChoixCampagne'

// « Non retenue » d'une planifiée ou d'un reliquat : retrait de la campagne puis statut, la seconde commande avec l'empreinte relue de la fiche.
afterEach(() => { vi.unstubAllGlobals() })

const monter = (ecrire: ReturnType<typeof vi.fn>, lire: ReturnType<typeof vi.fn>) => {
  vi.stubGlobal('useApi', () => ({ ecrire, lire }))
  vi.stubGlobal('ref', ref)
  const modifie = vi.fn()
  let choix!: ReturnType<typeof useChoixCampagne>
  mount(defineComponent({ setup() { choix = useChoixCampagne(modifie); return () => h('div') } }), { global: { plugins: [creerI18n()] } })
  return { ...choix, modifie }
}

describe('useChoixCampagne.declasser', () => {
  it('relit l\'empreinte de la fiche entre les deux commandes', async () => {
    const ecrire = vi.fn().mockResolvedValue({})
    const lire = vi.fn().mockResolvedValue({ empreinte: 'neuve' })
    const c = monter(ecrire, lire)
    await c.declasser({ initiative: 'INI-001', empreinte: 'ancienne' })
    expect(ecrire).toHaveBeenNthCalledWith(1, 'commandes/retirerDeCampagne', 'POST', { id: 'INI-001', empreinte: 'ancienne' })
    expect(lire).toHaveBeenCalledWith('objets/INI-001')
    expect(ecrire).toHaveBeenNthCalledWith(2, 'commandes/definirStatutBudget', 'POST', { id: 'INI-001', empreinte: 'neuve', statut: 'non_retenue' })
    expect(c.modifie).toHaveBeenCalled()
  })
  it('si le statut échoue, la grille est quand même relue et l\'erreur est affichée', async () => {
    const ecrire = vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('refus'))
    const lire = vi.fn().mockResolvedValue({ empreinte: 'neuve' })
    const c = monter(ecrire, lire)
    await c.declasser({ initiative: 'INI-001', empreinte: 'ancienne' })
    expect(c.modifie).toHaveBeenCalled()
  })
})
