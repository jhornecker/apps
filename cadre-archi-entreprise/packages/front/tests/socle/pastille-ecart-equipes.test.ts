import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import { creerI18n } from '~/i18n/options'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

const i18n = creerI18n()
const ligne = (o: Partial<LigneEcartEquipesApi>): LigneEcartEquipesApi => ({ portefeuille: 'digital', libelle: 'Digital', coutTrimestre: null, equipesSansCout: 0, etpStaffes: 0, coutAnnuel: null, capaciteAnnuelle: null, ecartAnnuel: null, statutAnnuel: 'aucune_equipe', capaciteTrimestre: null, ecart: null, statut: 'aucune_equipe', ...o })
const texte = (l: LigneEcartEquipesApi | undefined): string => mount(PastilleEcartEquipes, { props: { ligne: l, trimestre: '2027-T2' }, global: { plugins: [i18n] } }).text().replace(/\s/g, ' ')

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
  it('Roadmap : la pastille courte donne la capacité complète du portefeuille (annuel), comme la fenêtre Équipes', () => {
    const l = ligne({ statut: 'disponible', statutAnnuel: 'disponible', coutTrimestre: 161_250, capaciteTrimestre: 175_000, ecart: 13_750, capaciteAnnuelle: 700_000, coutAnnuel: 645_000, ecartAnnuel: 55_000 })
    const m = mount(PastilleEcartEquipes, { props: { ligne: l, trimestre: '2027-T2', court: true, annuel: true }, global: { plugins: [i18n] } })
    expect(m.text().replace(/\s/g, ' ')).toBe('55 k€ dispo')
    expect((m.find('span').attributes('title') ?? '').replace(/\s/g, ' ')).toContain('Enveloppe 700 k€ · staffing 645 k€ · 55 k€ disponibles')
    const d = mount(PastilleEcartEquipes, { props: { ligne: { ...l, statutAnnuel: 'depassement', ecartAnnuel: -25_000 }, trimestre: '2027-T2', court: true, annuel: true }, global: { plugins: [i18n] } })
    expect(d.text().replace(/\s/g, ' ')).toBe('dépassé de 25 k€')
  })
})
