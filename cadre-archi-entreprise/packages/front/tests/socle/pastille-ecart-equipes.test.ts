import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import { creerI18n } from '~/i18n/options'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

const i18n = creerI18n()
const ligne = (o: Partial<LigneEcartEquipesApi>): LigneEcartEquipesApi => ({ portefeuille: 'digital', libelle: 'Digital', coutTrimestre: null, equipesSansCout: 0, etpStaffes: 0, coutAnnuel: null, capaciteAnnuelle: null, ecartAnnuel: null, statutAnnuel: 'aucune_equipe', capaciteTrimestre: null, ecart: null, statut: 'aucune_equipe', ...o })
/** Texte visible de la pastille (le détail lu par les lecteurs d'écran, en `sr-only`, est vérifié à part). */
const visible = (m: ReturnType<typeof mount>): string => (m.find('.ecart-equipes').exists() ? m.find('.ecart-equipes').text().replace(m.find('.sr-only').text(), '') : m.text()).replace(/\s/g, ' ').trim()
const texte = (l: LigneEcartEquipesApi | undefined): string => visible(mount(PastilleEcartEquipes, { props: { ligne: l, trimestre: '2027-T2' }, global: { plugins: [i18n] } }))

describe('pastille « équipes » (Roadmap, Budget) : le serveur calcule, le front écrit', () => {
  it('vague 0 : sans équipe ou sans lecture, rien ne s\'affiche', () => {
    expect(texte(undefined)).toBe('')
    expect(texte(ligne({}))).toBe('')
  })
  it('vague 1 : coût manquant ou capacité non fixée, la pastille le dit sans écart', () => {
    expect(texte(ligne({ statut: 'cout_non_renseigne', equipesSansCout: 1 }))).toBe('coût des équipes non renseigné')
    expect(texte(ligne({ statut: 'capacite_non_fixee', coutTrimestre: 75_000 }))).toContain('enveloppe non fixée')
  })
  it('vague 2 : disponible ou dépassement, en k€ et pour le trimestre', () => {
    expect(texte(ligne({ statut: 'disponible', coutTrimestre: 75_000, capaciteTrimestre: 100_000, ecart: 25_000 }))).toBe('T2 2027 : 25 k€ disponibles')
    expect(texte(ligne({ statut: 'depassement', coutTrimestre: 125_000, capaciteTrimestre: 100_000, ecart: -25_000 }))).toBe('T2 2027 : dépassement de 25 k€')
  })
  it('Roadmap : la pastille courte donne la capacité complète du portefeuille (annuel), comme la fenêtre Équipes', async () => {
    const l = ligne({ statut: 'disponible', statutAnnuel: 'disponible', coutTrimestre: 161_250, capaciteTrimestre: 175_000, ecart: 13_750, capaciteAnnuelle: 700_000, coutAnnuel: 645_000, ecartAnnuel: 55_000 })
    const m = mount(PastilleEcartEquipes, { props: { ligne: l, trimestre: '2027-T2', court: true, annuel: true }, global: { plugins: [i18n] } })
    expect(visible(m)).toBe('55 k€ dispo sur 2027')
    // TECH-E02-F07 : le détail n'est plus dans un `title` (invisible au clavier) mais lu par les lecteurs d'écran et montré dans l'infobulle au focus.
    expect(m.find('.sr-only').text().replace(/\s/g, ' ')).toContain('Enveloppe 700 k€ · coût des équipes 645 k€ · 55 k€ disponibles sur 2027')
    expect(m.find('[title]').exists()).toBe(false)
    await m.find('.infobulle').trigger('focusin')
    expect(m.find('[role="tooltip"]').text().replace(/\s/g, ' ')).toContain('Enveloppe 700 k€ · coût des équipes 645 k€ · 55 k€ disponibles sur 2027')
    const d = mount(PastilleEcartEquipes, { props: { ligne: { ...l, statutAnnuel: 'depassement', ecartAnnuel: -25_000 }, trimestre: '2027-T2', court: true, annuel: true }, global: { plugins: [i18n] } })
    expect(visible(d)).toBe('dépassé de 25 k€ sur 2027')
  })
})
