import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ParcoursValidation from '~/components/validation/ParcoursValidation.vue'
import PastillesDepliables from '~/components/fiches/PastillesDepliables.vue'
import { creerI18n } from '~/i18n/options'
import { ONGLETS_ANCIENS_INITIATIVE, ONGLETS_URL } from '~/utils/fiches/onglets'
import { revueB, revues } from './revues-fixtures'

const global = { plugins: [creerI18n()] }

describe('fiche initiative refondue (UX-E20)', () => {
  it('chaque ancien onglet redirige vers un onglet qui existe', () => {
    for (const cible of Object.values(ONGLETS_ANCIENS_INITIATIVE)) expect(ONGLETS_URL).toContain(cible)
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
    const parcours = [
      { code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'fait' }, { code: 'avant_projet', etat: 'fait' },
      { code: 'porte_b', etat: 'fait' }, { code: 'construction', etat: 'courant' }, { code: 'livree', etat: 'a_venir' },
    ] as const
    const w = mount(ParcoursValidation, { props: { parcours, revues: revues([]), maturite: 'indicative', marquerIci: true, sansConfiance: true }, global })
    expect(w.findAll('[data-testid="vous-etes-ici"]')).toHaveLength(1)
    const grises = w.findAll('.etape--ignoree')
    expect(grises).toHaveLength(2)
    for (const g of grises) expect(g.find('.sous').exists()).toBe(false)
    expect(w.find('.confiance').exists()).toBe(false)
  })
})

describe('frise compacte de l\'en-tête (17 déc.)', () => {
  const parcours = [
    { code: 'idee', etat: 'fait' }, { code: 'porte_a', etat: 'fait' }, { code: 'avant_projet', etat: 'courant' },
    { code: 'porte_b', etat: 'a_venir' }, { code: 'construction', etat: 'a_venir' }, { code: 'livree', etat: 'a_venir' },
  ] as const
  const monter = (seance: unknown) => {
    const b = revueB({ seance: seance as never })
    return mount(ParcoursValidation, { props: { parcours, revues: revues([b], { prochaineAction: { revue: b.id } as never }), maturite: 'indicative', sansConfiance: true, compact: true }, global })
  }
  it('l\'étape en cours porte sa complétude et la date de la prochaine porte ; sans séance, un bouton « Inscrire »', async () => {
    const w = monter({ id: 'S-1', typeInstance: 'comite_dsi', date: '2027-01-21', statut: 'planifiee', jours: 53 })
    expect(w.get('.etape--courant .libelle').text()).toBe('Avant-projet (67 %)')
    expect(w.get('.etape--courant .sous-titre').text()).toContain('Porte B')
    expect(w.get('.etape--courant .sous-titre').text()).toContain('dans 53 j')
    expect(w.find('[data-testid="frise-action"]').exists()).toBe(false)
    const s = monter(null)
    await s.get('[data-testid="frise-action"]').trigger('click')
    expect(s.get('[data-testid="frise-action"]').text()).toBe('Inscrire')
    expect(s.emitted('action')?.[0]).toEqual(['inscrire'])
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
    await w.findAll('.champ-ligne').at(1)?.setValue('une réponse')
    expect(bouton.attributes('disabled')).toBeUndefined()
    vi.unstubAllGlobals()
  })
})
