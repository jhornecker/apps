import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CeQueToucheApplication from '~/components/fiches/CeQueToucheApplication.vue'
import { creerI18n } from '~/i18n/options'
import type { FicheVue } from '~/utils/fiches/types'

// « Ce que touche l'application » (UX-E19, écart 11) : six pastilles à la place de l'arbre « Environnement » et du bloc « Autres objets liés ».
vi.mock('~/api/notation', () => ({ useApiNotation: () => ({ lireOngletNotation: async () => ({ technologies: [{ id: 'TEC-003' }] }) }) }))
const { listerReferences } = vi.hoisted(() => ({ listerReferences: vi.fn(async () => [{ id: 'CAP-07', titre: 'Facturation', type: 'capacite' }]) }))
vi.mock('~/api/objets', () => ({ useApiObjets: () => ({ listerReferences, lireFiche: async () => ({ hierarchie: { ancetres: [] }, entrants: [] }) }) }))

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

  it('« Rattacher une capacité » propose des capacités : la recherche respecte la limite du serveur (20 au plus)', async () => {
    const gerable = { lien: 'couverture', cibles: ['capacite'] }
    const f = { ...fiche, sections: (fiche as unknown as { sections: { cle: string }[] }).sections.map((x) => (x.cle === 'sortant_sert_capacite' ? { ...x, gerable } : x)) } as unknown as FicheVue
    const w = mount(CeQueToucheApplication, { props: { fiche: f }, global })
    await flushPromises()
    // Les capacités servies sont dépliées d'emblée quand on peut en rattacher : le geste se voit sans chercher.
    expect(w.get('[data-testid="pastille-sortant_sert_capacite"]').attributes('aria-expanded')).toBe('true')
    await w.get('.rattacher button').trigger('click')
    await flushPromises()
    expect(listerReferences).toHaveBeenCalledWith(expect.objectContaining({ types: ['capacite'], limite: 20 }))
    expect(w.text()).toContain('Facturation')
  })
})
