import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BarreCalendrier from '~/components/fiches/planning-budget/BarreCalendrier.vue'
import TableauCout from '~/components/fiches/planning-budget/TableauCout.vue'
import { creerI18n } from '~/i18n/options'
import { montantsIni012 } from './budget-fixtures'

const i18n = creerI18n('fr')
const monter = (composant: object, props: object) => mount(composant, { props, global: { plugins: [i18n] } })
const texte = (w: { text: () => string }): string => w.text().replaceAll(/\s+/g, ' ').trim()

describe('onglet Planning et budget : tableau du coût', () => {
  const lecture = montantsIni012()
  it('cinq lignes, chiffres du serveur : capex, opex, build, accompagnement, run', () => {
    const w = monter(TableauCout, { complements: lecture.complements, run: { annuel: 250_000, debut: 'livraison', nature: 'licences' }, annee: 2027, peutModifier: true })
    const t = texte(w)
    for (const libelle of ['Investissement (capex)', 'Fonctionnement (opex)', 'Coût de build', 'dont accompagnement (15 % de l\'externe)', 'Coût de run, dès la livraison']) expect(t).toContain(libelle)
    expect(t).toContain('250 k€ par an')
    expect(t).toContain('✎ Modifier les montants')
    expect(w.findAll('tbody tr')).toHaveLength(5)
  })
  it('sans droit de chiffrer, pas de bouton « ✎ Modifier les montants »', () => {
    const w = monter(TableauCout, { complements: lecture.complements, run: null, annee: 2027, peutModifier: false })
    expect(texte(w)).not.toContain('✎ Modifier les montants')
  })
})

describe('onglet Planning et budget : barre du calendrier', () => {
  it('début + durée : la fin est calculée (T3 2027 + 4 trimestres → T2 2028)', () => {
    const w = monter(BarreCalendrier, { demarrage: '2027-T3', duree: 4, annee: 2027, modifiable: true })
    expect(texte(w.get('[data-testid="fin-calculee"]'))).toBe('T2 2028')
  })
  it('sans droit : pas de choix début / fin', () => {
    const w = monter(BarreCalendrier, { demarrage: '2027-T3', duree: 4, annee: 2027, modifiable: false })
    expect(w.findAll('button.mode')).toHaveLength(0)
  })
})
