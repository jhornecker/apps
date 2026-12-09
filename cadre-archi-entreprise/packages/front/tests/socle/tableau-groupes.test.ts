import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'

const COLONNES: readonly Colonne[] = [{ cle: 'a', libelle: 'A' }, { cle: 'b', libelle: 'B' }, { cle: 'c', libelle: 'C' }]
const LIGNES = [{ id: '2', a: 'z', b: 2, c: 'x' }, { id: '1', a: 'y', b: 1, c: 'w' }]
const monter = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) =>
  mount(Tableau, { props: { colonnes: COLONNES, lignes: LIGNES, cleLigne: 'id', ...props }, slots, global: { plugins: [creerI18n()] } })

describe('Tableau : groupes, tri externe, slot d\'en-tête', () => {
  it('`groupes` ajoute une ligne d\'en-tête dont les cellules couvrent le bon nombre de colonnes', () => {
    const w = monter({ groupes: [{ libelle: 'Identité', colonnes: 1 }, { libelle: 'Budget', colonnes: 2 }] })
    const groupes = w.findAll('thead tr.groupes th')
    expect(groupes.map((g) => [g.text(), g.attributes('colspan'), g.attributes('scope')])).toEqual([['Identité', '1', 'colgroup'], ['Budget', '2', 'colgroup']])
    expect(w.findAll('thead tr')).toHaveLength(2)
  })

  it('sans `groupes`, une seule ligne d\'en-tête (rendu inchangé)', () => {
    expect(monter().findAll('thead tr')).toHaveLength(1)
  })

  it('tri externe : l\'ordre reçu est conservé, la flèche suit la prop, le clic annonce `trier` sans trier', async () => {
    const w = monter({ triExterne: { cle: 'b', sens: 'desc' } })
    expect(w.findAll('tbody tr').map((r) => r.text().slice(0, 1))).toEqual(['z', 'y'])
    expect(w.findAll('thead th')[1]?.attributes('aria-sort')).toBe('descending')
    await w.findAll('button.tri')[1]?.trigger('click')
    expect(w.emitted('trier')).toEqual([[{ cle: 'b', sens: 'asc' }]])
    await w.findAll('button.tri')[0]?.trigger('click')
    expect(w.emitted('trier')?.[1]).toEqual([{ cle: 'a', sens: 'asc' }])
    expect(w.findAll('tbody tr').map((r) => r.text().slice(0, 1))).toEqual(['z', 'y'])
  })

  it('tri externe nul : aucun tri affiché, ordre reçu', () => {
    const w = monter({ triExterne: null })
    expect(w.findAll('thead th').map((t) => t.attributes('aria-sort'))).toEqual(['none', 'none', 'none'])
  })

  it('sans tri externe, le tableau trie lui-même (inchangé)', async () => {
    const w = monter()
    await w.findAll('button.tri')[1]?.trigger('click')
    expect(w.findAll('tbody tr').map((r) => r.text().slice(0, 1))).toEqual(['y', 'z'])
    expect(w.emitted('trier')).toBeUndefined()
  })

  it('le slot `entete-<cle>` remplace le contenu de l\'en-tête', () => {
    const w = monter({}, { 'entete-b': '<input type="checkbox" class="tout">' })
    expect(w.findAll('thead th')[1]?.find('input.tout').exists()).toBe(true)
    expect(w.findAll('thead th')[1]?.find('button.tri').exists()).toBe(false)
    expect(w.findAll('thead th')[0]?.find('button.tri').exists()).toBe(true)
  })
})
