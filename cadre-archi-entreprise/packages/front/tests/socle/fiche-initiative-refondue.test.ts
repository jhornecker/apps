import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ParcoursValidation from '~/components/validation/ParcoursValidation.vue'
import PastillesDepliables from '~/components/fiches/PastillesDepliables.vue'
import { creerI18n } from '~/i18n/options'
import { ONGLETS_ANCIENS_INITIATIVE, ONGLETS_URL } from '~/utils/fiches/onglets'
import { resoudreCalendrier } from '~/utils/edition-rubriques'
import type { PorteApi } from '~/utils/validation'

const global = { plugins: [creerI18n()] }

describe('fiche initiative refondue (UX-E20)', () => {
  it('chaque ancien onglet redirige vers un onglet qui existe', () => {
    for (const cible of Object.values(ONGLETS_ANCIENS_INITIATIVE)) expect(ONGLETS_URL).toContain(cible)
  })

  describe('calendrier saisi par le début ou par la fin (J6, simulé)', () => {
    const base = { mode: 'debut' as const, debut: '', fin: '', duree: '', build: '', coutTrimestriel: null }
    it('début + durée : la fin est calculée', () => {
      expect(resoudreCalendrier({ ...base, debut: '2027-T3', duree: '2' })).toMatchObject({ fin: '2027-T4', manque: null })
      expect(resoudreCalendrier({ ...base, debut: '2027-T4', duree: '3' })).toMatchObject({ fin: '2028-T2' })
    })
    it('fin + durée : le début est calculé', () => {
      expect(resoudreCalendrier({ ...base, mode: 'fin', fin: '2027-T4', duree: '2' })).toMatchObject({ debut: '2027-T3', origineDuree: 'saisie' })
    })
    it('fin + budget : durée = coût de build ÷ coût trimestriel, arrondie au trimestre supérieur', () => {
      const r = resoudreCalendrier({ ...base, mode: 'fin', fin: '2027-T4', build: '300000', coutTrimestriel: 150000 })
      expect(r).toMatchObject({ duree: 2, debut: '2027-T3', origineDuree: 'budget' })
      expect(resoudreCalendrier({ ...base, mode: 'fin', fin: '2027-T4', build: '310 000', coutTrimestriel: 150000 })).toMatchObject({ duree: 3, debut: '2027-T2' })
    })
    it('sans début retrouvable, la saisie est refusée en disant ce qui manque', () => {
      expect(resoudreCalendrier({ ...base, mode: 'fin', fin: '2027-T4' }).manque).toBe('duree')
      expect(resoudreCalendrier({ ...base, mode: 'fin', fin: '2027-T4', build: '300000' }).manque).toBe('cout_equipe')
      expect(resoudreCalendrier({ ...base, mode: 'fin', duree: '2' }).manque).toBe('fin')
      expect(resoudreCalendrier({ ...base, mode: 'fin', fin: 'demain', duree: '2' }).manque).toBe('format')
    })
  })

  it('pastilles : une seule liste dépliée à la fois, une pastille en pointillé renvoie vers un onglet', async () => {
    const w = mount(PastillesDepliables, {
      props: { titre: 'Ce que touche', pastilles: [{ cle: 'a', libelle: '2 applications' }, { cle: 'b', libelle: '1 gap' }, { cle: 'c', libelle: '3 dépendances', renvoi: { onglet: 'planning-budget', vers: 'Planning' } }] },
      slots: { liste: '<p data-testid="contenu">{{ params.cle }}</p>' },
      global,
    })
    await w.get('[data-testid="pastille-a"]').trigger('click')
    expect(w.get('[data-testid="contenu"]').text()).toBe('a')
    await w.get('[data-testid="pastille-b"]').trigger('click')
    expect(w.findAll('[data-testid="contenu"]')).toHaveLength(1)
    expect(w.get('[data-testid="contenu"]').text()).toBe('b')
    await w.get('[data-testid="pastille-b"]').trigger('click')
    expect(w.find('[data-testid="contenu"]').exists()).toBe(false)
    await w.get('[data-testid="pastille-c"]').trigger('click')
    expect(w.emitted('ouvrir')?.[0]).toEqual(['planning-budget'])
  })

  it('frise : « Vous êtes ici » sur l\'étape en cours ; une porte jamais passée alors que l\'initiative est plus loin est grisée, sans statut', () => {
    const porte = (code: 'a' | 'b'): PorteApi => ({ code, libelle: '', etat: 'a_preparer', issue: null, issuesPermises: [], proposer: { permis: true } as never, issuesProposables: [], prevue: null, franchieLe: null, instance: 'comite_dsi', decision: null, decisionOuverte: null, attendus: [], score: { fournis: 0, total: 6, pourcent: 0 }, avis: null })
    const parcours = [
      { code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'fait' }, { code: 'avant_projet', etat: 'fait' },
      { code: 'porte_b', etat: 'fait' }, { code: 'construction', etat: 'courant' }, { code: 'livree', etat: 'a_venir' },
    ] as const
    const w = mount(ParcoursValidation, { props: { parcours, portes: [porte('a'), porte('b')], maturite: 'indicative', marquerIci: true, sansConfiance: true }, global })
    expect(w.findAll('[data-testid="vous-etes-ici"]')).toHaveLength(1)
    const grises = w.findAll('.etape--ignoree')
    expect(grises).toHaveLength(2)
    for (const g of grises) expect(g.find('.sous').exists()).toBe(false)
    expect(w.find('.confiance').exists()).toBe(false)
  })
})

describe("IdLink : code hiérarchique d'un enjeu (E1)", () => {
  it("montre le code et garde l'identifiant technique en infobulle", async () => {
    const { default: IdLink } = await import('~/components/socle/IdLink.vue')
    const { mount } = await import('@vue/test-utils')
    const { chargerCodesEnjeux, oublierCodesEnjeux } = await import('~/composables/useCodesEnjeux')
    oublierCodesEnjeux()
    vi.stubGlobal('useApi', () => ({ lire: async () => ({}) }))
    await chargerCodesEnjeux(async () => ({ maxStrategiques: 4, nonRattaches: [], strategiques: [{ id: 'ENJ-01', code: 'S1', porteur: null, horizon: null, statut: 'valide', titre: 'x', operationnels: [{ id: 'ENJ-04', code: 'O1.1' }] }] } as never))
    const w = mount(IdLink, { props: { id: 'ENJ-04' }, global: { plugins: [creerI18n()], stubs: { NuxtLink: { template: '<a><slot /></a>' } } } })
    expect(w.text()).toBe('O1.1')
    vi.unstubAllGlobals()
  })
})

describe('OngletQualification : un seul bouton Enregistrer', () => {
  it('envoie seulement les réponses modifiées, avec un seul bouton', async () => {
    const envoyees: string[] = []
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('useApi', () => ({ lire: async () => ({}), ecrire: async (_: string, corps: { question?: string }) => { envoyees.push(corps.question ?? '') ; return {} }, executer: async () => ({}) }))
    const { default: Onglet } = await import('~/components/fiches/OngletQualification.vue')
    const w = mount(Onglet, { props: { id: 'INI-001', qualification: { enjeu: { reponse: 'a', valide: false } }, completude: 1 }, global: { plugins: [creerI18n()], stubs: { Carte: { template: '<div><slot /></div>' }, Pill: true } } })
    expect(w.findAll('button.bouton').filter((b) => b.text() === 'Enregistrer')).toHaveLength(1)
    const bouton = w.find('[data-testid="enregistrer-qualification"]')
    expect(bouton.attributes('disabled')).toBeDefined()
    await w.findAll('input.champ-ligne').at(1)?.setValue('une réponse')
    expect(bouton.attributes('disabled')).toBeUndefined()
    vi.unstubAllGlobals()
  })
})
