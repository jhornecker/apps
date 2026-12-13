import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import GroupeCases from '~/components/socle/GroupeCases.vue'

describe('GroupeCases (TECH-E02-F10)', () => {
  it('une légende, une case par choix dans l’ordre donné, cochées selon le modèle ; cocher et décocher annoncent la nouvelle liste', async () => {
    const w = mount(GroupeCases, { props: { legende: 'Priorités', choix: [{ valeur: 'p1', libelle: 'P1' }, { valeur: 'p2', libelle: 'P2' }], modelValue: ['p2'] } })
    expect(w.get('legend').text()).toBe('Priorités')
    const cases = w.findAll('input[type="checkbox"]')
    expect(w.findAll('label').map((l) => l.text())).toEqual(['P1', 'P2'])
    expect(cases.map((c) => (c.element as HTMLInputElement).checked)).toEqual([false, true])
    await cases[0]?.trigger('change')
    await cases[1]?.trigger('change')
    expect(w.emitted('update:modelValue')).toEqual([[['p2', 'p1']], [[]]])
  })
})
