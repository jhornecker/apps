import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CeQueToucheApplication from '~/components/fiches/CeQueToucheApplication.vue'
import { creerI18n } from '~/i18n/options'
import type { FicheVue } from '~/utils/fiches/types'

// « Ce que touche l'application » (UX-E19, écart 11) : six pastilles à la place de l'arbre « Environnement » et du bloc « Autres objets liés ».
vi.mock('~/api/notation', () => ({ useApiNotation: () => ({ lireOngletNotation: async () => ({ technologies: [{ id: 'TEC-003' }] }) }) }))
vi.mock('~/api/objets', () => ({ useApiObjets: () => ({}) }))

const global = { plugins: [creerI18n()] }
const section = (cle: string, lignes: { id: string; titre: string }[]) => ({ cle, colonnes: [], lignes: lignes.map((l) => ({ ...l, type: undefined, statut: null, champs: [] })), gerable: undefined })
const fiche = { id: 'APP-010', empreinte: 'e', sections: [
  section('sortant_sert_capacite', [{ id: 'CAP-41', titre: 'Archivage' }]),
  section('entrant_touche_initiative', []), section('entrant_porte_sur_gap', []), section('entrant_modifie_decision', []), section('entrant_concerne_nc', []),
] } as unknown as FicheVue

describe('ce que touche l\'application', () => {
  beforeEach(() => {
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('useFormatChamp', () => () => '')
  })
  it('une pastille à zéro est grisée et ne s\'ouvre pas ; les technologies renvoient vers l\'adéquation technique', async () => {
    const w = mount(CeQueToucheApplication, { props: { fiche }, global })
    await flushPromises()
    expect(w.get('[data-testid="pastille-sortant_sert_capacite"]').classes()).not.toContain('vide')
    expect(w.get('[data-testid="pastille-entrant_touche_initiative"]').classes()).toContain('vide')
    await w.get('[data-testid="pastille-technologies"]').trigger('click')
    expect(w.emitted('ouvrir')?.[0]).toEqual(['adequation-technique'])
  })

})
