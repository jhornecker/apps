import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import GrilleCampagneCellule from '~/components/budget/campagne/GrilleCampagneCellule.vue'
import { creerI18n } from '~/i18n/options'
import { ligneCampagne } from './grille-campagne-fixtures'

const i18n = creerI18n()
const DROITS = { choix: true, retention: true, priorite: true, planification: true, etalement: true }
const monter = (ligne: ReturnType<typeof ligneCampagne>, edition = true) =>
  mount(GrilleCampagneCellule, { props: { colonne: 'choix', ligne, annuelle: true, court: '', portefeuilles: ['digital'], libelle: (c: string) => c, edition, campagnesPeriode: [{ campagne: 'EXE-2027-T1' }, { campagne: 'EXE-2027-T2' }] }, global: { plugins: [i18n] } })
const options = (w: ReturnType<typeof monter>): string[] => w.findAll('[role="menuitemradio"]').map((o) => o.text())

describe('annuelle : la pastille ouvre la liste des statuts possibles', () => {
  it('« non retenue » : le menu propose non retenue, retenue et chaque campagne de période ouverte', async () => {
    const w = monter(ligneCampagne('INI-005', { modifiable: DROITS }))
    expect(w.get('[data-testid="retention-INI-005"]').text()).toContain('non retenue')
    expect(w.find('[role="menu"]').exists()).toBe(false)
    await w.get('[data-testid="retention-INI-005"]').trigger('click')
    expect(options(w)).toEqual(['non retenue', 'retenue', 'Planifiée T1', 'Planifiée T2'])
    expect(w.get('[data-testid="statut-INI-005-non_retenue"]').attributes('aria-checked')).toBe('true')
  })
  it('choisir « retenue » ou une campagne annonce le geste et ferme le menu ; l\'état courant n\'émet rien', async () => {
    const w = monter(ligneCampagne('INI-005', { modifiable: DROITS }))
    await w.get('[data-testid="retention-INI-005"]').trigger('click')
    await w.get('[data-testid="statut-INI-005-non_retenue"]').trigger('click')
    expect(w.emitted('statut')).toBeUndefined()
    await w.get('[data-testid="retention-INI-005"]').trigger('click')
    await w.get('[data-testid="statut-INI-005-retenue"]').trigger('click')
    expect(w.emitted('statut')?.[0]).toEqual([{ statut: 'retenue' }])
    expect(w.find('[role="menu"]').exists()).toBe(false)
    await w.get('[data-testid="retention-INI-005"]').trigger('click')
    await w.get('[data-testid="statut-INI-005-planifiee-EXE-2027-T2"]').trigger('click')
    expect(w.emitted('statut')?.[1]).toEqual([{ statut: 'planifiee', campagne: 'EXE-2027-T2' }])
  })
  it('« planifiée T1 » : le menu ne propose que de repasser en non retenue', async () => {
    const w = monter(ligneCampagne('INI-002', { choix: { nature: 'retenue', coche: true, campagne: 'EXE-2027-T1' }, modifiable: { ...DROITS, choix: false } }))
    expect(w.get('[data-testid="retention-INI-002"]').text()).toContain('planifiée T1')
    await w.get('[data-testid="retention-INI-002"]').trigger('click')
    expect(options(w)).toEqual(['planifiée T1', 'non retenue'])
    await w.get('[data-testid="statut-INI-002-non_retenue"]').trigger('click')
    expect(w.emitted('statut')?.[0]).toEqual([{ statut: 'non_retenue' }])
  })
  it('reliquat : l\'initiative arrive en reliquat, le menu permet de la passer en non retenue', async () => {
    const w = monter(ligneCampagne('INI-004', { reliquat: true, choix: { nature: 'retenue', coche: true, campagne: 'EXE-2027-T1' }, modifiable: DROITS }))
    expect(w.get('[data-testid="retention-INI-004"]').text()).toContain('reliquat')
    await w.get('[data-testid="retention-INI-004"]').trigger('click')
    expect(options(w)).toEqual(['reliquat', 'non retenue'])
  })
  it('une campagne de période prévue est proposée grisée : « à ouvrir », sans geste émis', async () => {
    const w = mount(GrilleCampagneCellule, { props: { colonne: 'choix', ligne: ligneCampagne('INI-005', { modifiable: DROITS }), annuelle: true, court: '', portefeuilles: ['digital'], libelle: (c: string) => c, edition: true, campagnesPeriode: [{ campagne: 'EXE-2027-T2', ouverte: false }] }, global: { plugins: [i18n] } })
    await w.get('[data-testid="retention-INI-005"]').trigger('click')
    expect(options(w)).toEqual(['non retenue', 'retenue', 'Planifiée T2 · campagne à ouvrir'])
    const prevue = w.get('[data-testid="statut-INI-005-planifiee-EXE-2027-T2"]')
    expect(prevue.attributes('disabled')).toBeDefined()
    await prevue.trigger('click')
    expect(w.emitted('statut')).toBeUndefined()
  })
  it('une campagne dont le portefeuille de l\'initiative est exclu est grisée avec la raison', async () => {
    const w = mount(GrilleCampagneCellule, { props: { colonne: 'choix', ligne: ligneCampagne('INI-005', { modifiable: DROITS }), annuelle: true, court: '', portefeuilles: ['digital'], libelle: (c: string) => c, edition: true, campagnesPeriode: [{ campagne: 'EXE-2027-T2', ouverte: true, portefeuilles: ['finance'] }] }, global: { plugins: [i18n] } })
    await w.get('[data-testid="retention-INI-005"]').trigger('click')
    expect(options(w)).toContain('Planifiée T2 · portefeuille hors de cette campagne')
    expect(w.get('[data-testid="statut-INI-005-planifiee-EXE-2027-T2"]').attributes('disabled')).toBeDefined()
  })
  it('sans droit ou en lecture : la pastille est grisée et le menu ne s\'ouvre pas', async () => {
    const sansDroit = monter(ligneCampagne('INI-005'))
    expect(sansDroit.get('[data-testid="retention-INI-005"]').attributes('disabled')).toBeDefined()
    const lecture = monter(ligneCampagne('INI-005', { modifiable: DROITS }), false)
    expect(lecture.get('[data-testid="retention-INI-005"]').attributes('disabled')).toBeDefined()
    await lecture.get('[data-testid="retention-INI-005"]').trigger('click')
    expect(lecture.find('[role="menu"]').exists()).toBe(false)
  })
  it('clavier : flèches, Début/Fin parcourent les choix disponibles, Échap rend le focus à la pastille', async () => {
    const w = mount(GrilleCampagneCellule, { attachTo: document.body, props: { colonne: 'choix', ligne: ligneCampagne('INI-005', { modifiable: DROITS }), annuelle: true, court: '', portefeuilles: ['digital'], libelle: (c: string) => c, edition: true, campagnesPeriode: [{ campagne: 'EXE-2027-T1' }, { campagne: 'EXE-2027-T2', ouverte: false }] }, global: { plugins: [i18n] } })
    const declencheur = w.get('[data-testid="retention-INI-005"]')
    expect(declencheur.attributes('title')).toBeUndefined()
    expect(declencheur.attributes('aria-label')).toContain('non retenue')
    await declencheur.trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    const focus = (): string | undefined => (document.activeElement as HTMLElement | null)?.dataset.testid
    expect(focus()).toBe('statut-INI-005-non_retenue')
    const menu = w.get('[role="menu"]')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focus()).toBe('statut-INI-005-retenue')
    await menu.trigger('keydown', { key: 'End' })
    expect(focus()).toBe('statut-INI-005-planifiee-EXE-2027-T1')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focus()).toBe('statut-INI-005-non_retenue')
    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(focus()).toBe('statut-INI-005-planifiee-EXE-2027-T1')
    await menu.trigger('keydown', { key: 'Home' })
    expect(focus()).toBe('statut-INI-005-non_retenue')
    await menu.trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="menu"]').exists()).toBe(false)
    expect(focus()).toBe('retention-INI-005')
    w.unmount()
  })
})
