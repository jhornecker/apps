import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import GrilleCampagneCellule from '~/components/budget/campagne/GrilleCampagneCellule.vue'
import { creerI18n } from '~/i18n/options'
import { ligneCampagne } from './grille-campagne-fixtures'

const i18n = creerI18n()
const monter = (ligne: ReturnType<typeof ligneCampagne>, edition = true) =>
  mount(GrilleCampagneCellule, { props: { colonne: 'choix', ligne, annuelle: true, court: '', portefeuilles: ['digital'], libelle: (c: string) => c, edition }, global: { plugins: [i18n] } })

describe('annuelle : pastille « retenue / non retenue » cliquable (mêmes droits que la case de la période)', () => {
  it('« non retenue » : un clic retient dans l\'annuelle (comme la case), sans planifier', async () => {
    const w = monter(ligneCampagne('INI-005', { modifiable: { choix: true, retention: true, priorite: true, planification: true, etalement: true } }))
    expect(w.get('[data-testid="retention-INI-005"]').text()).toBe('non retenue')
    await w.get('[data-testid="retention-INI-005"]').trigger('click')
    expect(w.emitted('choix')).toEqual([[true]])
    expect(w.emitted('retention')).toBeUndefined()
  })
  it('« planifiée T1 » : un clic demande à retirer la retenue', async () => {
    const w = monter(ligneCampagne('INI-002', { choix: { nature: 'retenue', coche: true, campagne: 'EXE-2027-T1' }, modifiable: { choix: false, retention: true, priorite: true, planification: true, etalement: true } }))
    expect(w.get('[data-testid="retention-INI-002"]').text()).toBe('planifiée T1')
    await w.get('[data-testid="retention-INI-002"]').trigger('click')
    expect(w.emitted('retention')).toEqual([[false]])
  })
  it('sans droit ou en lecture : la pastille est grisée et rien n\'est émis', async () => {
    const sansDroit = monter(ligneCampagne('INI-005'))
    expect(sansDroit.get('[data-testid="retention-INI-005"]').attributes('disabled')).toBeDefined()
    const lecture = monter(ligneCampagne('INI-005', { modifiable: { choix: true, retention: true, priorite: true, planification: true, etalement: true } }), false)
    expect(lecture.get('[data-testid="retention-INI-005"]').attributes('disabled')).toBeDefined()
  })
})
