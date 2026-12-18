import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import GestesDecisionUnique from '~/components/decision/GestesDecisionUnique.vue'
import InitialiserDecision from '~/components/decision/InitialiserDecision.vue'
import { creerI18n } from '~/i18n/options'
import { transportMemoire } from './transport-memoire'

// Gestes de la décision unique (UX-E36) : droits et revues proposées par le serveur ; le front n'envoie que les commandes.
const gestes = (extra: object = {}) => ({
  definirCriteres: { permis: true, raison: null, max: 12 }, rouvrir: { permis: false, raison: 'etat' as const }, rattacher: { permis: false, raison: 'type' as const, revues: [] }, ...extra,
})
beforeEach(() => vi.stubGlobal('useApi', () => transportMemoire()))
afterEach(() => vi.unstubAllGlobals())
const global = { plugins: [creerI18n()], stubs: { NuxtLink: { template: '<a><slot /></a>' } } }

describe('GestesDecisionUnique', () => {
  it('ne montre rien quand le serveur ne permet aucun geste', () => {
    const w = mount(GestesDecisionUnique, { props: { decision: 'ADR-001', gestes: gestes() }, global })
    expect(w.find('[data-testid="gestes-decision-unique"]').exists()).toBe(false)
  })
  it('« Rouvrir » exige un motif et envoie la commande', async () => {
    const t = transportMemoire({ 'commandes/rouvrirDecision': { id: 'ADR-009' } })
    vi.stubGlobal('useApi', () => t)
    const w = mount(GestesDecisionUnique, { props: { decision: 'ADR-001', gestes: gestes({ rouvrir: { permis: true, raison: null } }) }, global })
    await w.get('[data-testid="rouvrir-decision"]').trigger('click')
    expect(w.get('[data-testid="valider-rouvrir-decision"]').attributes('disabled')).toBeDefined()
    await w.get('[data-testid="motif-rouvrir-decision"]').setValue('Fait nouveau')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(t.appels.find((a) => a.chemin === 'commandes/rouvrirDecision')?.corps).toEqual({ decision: 'ADR-001', motif: 'Fait nouveau' })
    expect(w.get('[data-testid="message-gestes"]').text()).toContain('ADR-009')
    expect(w.emitted('change')).toBeTruthy()
  })
  it('« Rattacher » propose les revues servies et envoie l\'initiative de la revue choisie', async () => {
    const t = transportMemoire()
    vi.stubGlobal('useApi', () => t)
    const w = mount(GestesDecisionUnique, { props: { decision: 'DEC-050', gestes: gestes({ rattacher: { permis: true, raison: null, revues: [{ revue: 'INI-001-E2', type: 'b', initiative: 'INI-001' }] } }) }, global })
    await w.get('[data-testid="revue-a-rattacher"]').setValue('INI-001-E2')
    await w.get('[data-testid="rattacher-revue"]').trigger('click')
    await flushPromises()
    expect(t.appels.find((a) => a.chemin === 'commandes/rattacherDecisionRevue')?.corps).toEqual({ decision: 'DEC-050', id: 'INI-001', revue: 'INI-001-E2' })
  })
})

describe('InitialiserDecision (ADR, arbitrage)', () => {
  it('propose le dépôt et l\'assistant seulement quand le serveur permet de proposer ; la saisie à la main reste', () => {
    const base = { decision: 'ADR-001', options: [], criteres: [] }
    const sans = mount(InitialiserDecision, { props: { ...base, peutProposer: false }, global })
    expect(sans.find('[data-testid="ouvrir-depot-decision"]').exists()).toBe(false)
    expect(sans.find('[data-testid="saisir-a-la-main"]').exists()).toBe(true)
    const avec = mount(InitialiserDecision, { props: { ...base, peutProposer: true }, global })
    expect(avec.find('[data-testid="ouvrir-depot-decision"]').exists()).toBe(true)
    expect(avec.find('[data-testid="ouvrir-assistant-decision"]').exists()).toBe(true)
  })
})
