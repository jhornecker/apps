import { mount } from '@vue/test-utils'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BarreCalendrier from '~/components/fiches/planning-budget/BarreCalendrier.vue'
import TableauCout from '~/components/fiches/planning-budget/TableauCout.vue'
import { creerI18n } from '~/i18n/options'
import { montantsIni012 } from './budget-fixtures'

const i18n = creerI18n()
const monter = (composant: object, props: object) => mount(composant, { props, global: { plugins: [i18n] } })
const texte = (w: { text: () => string }): string => w.text().replaceAll(/\s+/g, ' ').trim()

describe('onglet Planning et budget : tableau du coût', () => {
  const lecture = montantsIni012()
  it('cinq lignes, chiffres du serveur : capex, opex, build, accompagnement, run', () => {
    const w = monter(TableauCout, { complements: lecture.complements, run: { annuel: 250_000, debut: 'livraison', nature: 'licences' }, runExercice: 125_000, annee: 2027, peutModifier: true })
    const t = texte(w)
    for (const libelle of ['Investissement (capex)', 'Fonctionnement (opex)', 'Coût de build', 'dont accompagnement (15 % de l\'externe)', 'Coût de run, dès la livraison']) expect(t).toContain(libelle)
    // Unité dans le titre de la carte (« Coût, en k€ »), colonnes sans unité répétée : le run se lit « 250 k€ par an », sa nature dans le libellé, le run de l'exercice sous « Dont 2027 ».
    expect(t).toContain('Coût, en k€')
    expect(t).toContain('Dont 2027')
    expect(t).toContain('Report')
    expect(t).toContain('Coût de run, dès la livraison · ')
    expect(t).toContain('250 k€ par an')
    expect(t).toContain('125')
    expect(t).toContain('✎ Modifier les montants')
    expect(w.findAll('tbody tr')).toHaveLength(5)
  })
  it('sans droit de chiffrer, pas de bouton « ✎ Modifier les montants »', () => {
    const w = monter(TableauCout, { complements: lecture.complements, run: null, annee: 2027, peutModifier: false })
    expect(texte(w)).not.toContain('✎ Modifier les montants')
  })
})

describe('onglet Planning et budget : barre du calendrier', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  const calendrier = { debut: '2027-T3', duree: 4, fin: '2028-T2', provisoire: false, lotsFinissentLe: null }
  const props = { id: 'INI-012', calendrier, annee: 2027, modifiable: true }
  it('début + durée : la fin est celle que le serveur a calculée (T3 2027 + 4 trimestres → T2 2028)', () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() }))
    const w = monter(BarreCalendrier, props)
    expect(texte(w.get('[data-testid="fin-calculee"]'))).toBe('T2 2028')
  })
  it('la durée se choisit dans une liste : le choix est annoncé tout de suite, sans autre clic, avec le début actuel', async () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() }))
    const w = monter(BarreCalendrier, props)
    const pastille = w.get('[data-testid="duree-choix"]')
    expect(pastille.get('button').attributes('aria-label')).toBe('Changer la durée : 4 trimestres')
    await pastille.get('button').trigger('click')
    const choix = w.findAll('[role="menuitem"]').find((m) => m.html().includes('6 trimestres'))
    expect(choix).toBeDefined()
    await choix?.trigger('click')
    expect(w.emitted('changer')?.at(-1)).toEqual([{ mode: 'debut', debut: '2027-T3', duree: 6 }])
  })
  it('E27 : « Dater par : le début | la fin » vient juste après le titre, avant les champs', () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() }))
    const w = monter(BarreCalendrier, props)
    const t = texte(w.get('[data-testid="barre-calendrier"]'))
    expect(t).toMatch(/^CalendrierDater parle débutla finDébut/)
    expect(w.findAll('[data-testid="dater-par"] button').map((b) => texte(b))).toEqual(['le début', 'la fin'])
  })
  it('sans droit : pas de choix début / fin', () => {
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire: vi.fn() }))
    const w = monter(BarreCalendrier, { ...props, modifiable: false })
    expect(w.findAll('button.mode')).toHaveLength(0)
  })
  it('« Je connais la fin » : le début vient de l\'aperçu du serveur, puis la saisie est annoncée pour definirCalendrier', async () => {
    const lire = vi.fn(async () => ({ calendrier: { ...calendrier, debut: '2027-T1', duree: 4, fin: '2027-T4' }, origineDuree: 'saisie' }))
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    const w = mount(BarreCalendrier, { props, global: { plugins: [i18n] } })
    await w.findAll('button.mode')[1]?.trigger('click')
    await (w.vm as unknown as { choisirFin: (v: string) => void }).choisirFin('2027-T4')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('initiatives/INI-012/calendrier/apercu?mode=fin&fin=2027-T4&duree=4')
    expect(texte(w.get('[data-testid="debut-calcule"]'))).toBe('T1 2027')
    expect(w.emitted('changer')?.[0]).toEqual([{ mode: 'fin', fin: '2027-T4', duree: 4 }])
  })
  it('refus du serveur : son message est affiché, rien n\'est annoncé', async () => {
    const lire = vi.fn(async () => { throw { statusCode: 422, data: { erreur: { code: 'calendrier_incomplet', manque: 'duree' } } } })
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    const w = mount(BarreCalendrier, { props: { ...props, calendrier: { ...calendrier, debut: null, fin: null } }, global: { plugins: [i18n] } })
    await w.findAll('button.mode')[1]?.trigger('click')
    await (w.vm as unknown as { choisirFin: (v: string) => void }).choisirFin('2027-T4')
    await flushPromises()
    expect(w.get('[data-testid="refus-calendrier"]').text()).toContain('sans équipe, Cadre ne peut pas la déduire du budget')
    expect(w.emitted('changer')).toBeUndefined()
  })
})
