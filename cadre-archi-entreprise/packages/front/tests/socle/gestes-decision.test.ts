import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import ActionsFiche from '~/components/fiches/ActionsFiche.vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import { creerI18n } from '~/i18n/options'
import { avecGestesDecision, configDecision, type GestesDecisionApi } from '~/utils/decision'
import type { ObjetApi } from '~/utils/fiches/types'

// UX-E08-F02, RG-VPB-06 : l'écran de décision reçoit du serveur les gestes de chaque issue ; accepter une porte B franchie sans valeur
// déclarée est annoncé désactivé (`valeur_non_declaree`), les autres issues restent permises. Aucune règle dans le front.
const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const global = { plugins: [creerI18n()], components: socle, stubs: { IdLink: true } }
const PERMIS = { permis: true, raison: null }
const GESTES: GestesDecisionApi = { issues: [
  { issue: 'accepte', geste: { permis: false, raison: 'valeur_non_declaree' } },
  { issue: 'refuse', geste: PERMIS }, { issue: 'reporte', geste: PERMIS }, { issue: 'complement_demande', geste: PERMIS },
] }
const lire = vi.fn(async () => GESTES)
const ecrire = vi.fn(async () => ({}))

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
  lire.mockClear(); ecrire.mockClear()
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  vi.stubGlobal('useSession', () => ({ etat: ref({ roles: ['decideur'] }) }))
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => ['architecture']) }))
})
afterEach(() => { vi.unstubAllGlobals() })

describe('formulaire de décision : gestes annoncés par le serveur', () => {
  it('accepter refusé : bouton désactivé avec la raison, rien n\'est envoyé ; refuser : envoi normal', async () => {
    const w = mount(FormulaireCommande, { props: { action: avecGestesDecision(configDecision('REV-2027-01'), GESTES), idObjet: 'DEC-002' }, global, attachTo: document.body })
    await w.find('#f-issue').setValue('accepte')
    await w.find('#f-motif').setValue('Go')
    const bouton = w.find('button[data-raison]')
    expect(bouton.attributes('data-raison')).toBe('valeur_non_declaree')
    expect(bouton.attributes('aria-disabled')).toBe('true')
    expect(w.text()).toContain('notez les quatre axes de valeur pour franchir la porte B')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('#f-issue').setValue('refuse')
    expect(w.find('button[data-raison]').exists()).toBe(false)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/deciderAdr', 'POST', { id: 'DEC-002', revue: 'REV-2027-01', issue: 'refuse', motif: 'Go' })
    w.unmount()
  })
  it('« Décider » depuis la fiche d\'une décision lit les gestes du serveur avant d\'ouvrir le formulaire', async () => {
    const objet = { id: 'DEC-002', type: 'decision', titre: 'Porte B', statut: 'soumise' } as ObjetApi
    const w = mount(ActionsFiche, { props: { objet }, global: { ...global, stubs: { ...global.stubs, FormulaireCommande: { props: ['action'], template: '<div class="formulaire">{{ JSON.stringify(action.gestes) }}</div>' } } } })
    await w.get('[data-testid="autres-actions"]').trigger('click')
    const decider = w.findAll('button').find((b) => b.text() === 'Décider')
    await decider?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('objets/DEC-002/decision/gestes')
    expect(w.find('.formulaire').text()).toContain('valeur_non_declaree')
  })
})

describe('en-tête d\'une décision selon son état (PNG dec-025-etats)', () => {
  const monter = (statut: string, typeDecision = 'adr', nbOptions?: number) => mount(ActionsFiche, { props: { objet: { id: 'ADR-002', type: 'decision', typeDecision, titre: 't', statut } as ObjetApi, modifiable: ['titre'], ...(nbOptions === undefined ? {} : { nbOptions }) }, global })
  it('E28 : brouillon sans deux options, « Proposer » est grisé avec sa raison et « Rendre la décision » a disparu', () => {
    const w = monter('brouillon', 'adr', 1)
    expect(w.get('[data-testid="proposer-decision"]').attributes('disabled')).toBeDefined()
    expect(w.get('[data-testid="proposer-raison"]').text()).toContain('au moins deux options')
    expect(w.findAll('button').some((b) => b.text() === 'Rendre la décision')).toBe(false)
  })
  it('brouillon : « Proposer » plein dès deux options, pas de « Rendre la décision », un clic propose', async () => {
    const w = monter('brouillon', 'adr', 2)
    expect(w.find('[data-testid="proposer-decision"]').attributes('disabled')).toBeUndefined()
    expect(w.find('[data-testid="rendre-grise"]').exists()).toBe(false)
    await w.get('[data-testid="proposer-decision"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/soumettreDecision', 'POST', { id: 'ADR-002' })
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('proposée : plus de « Proposer », « Rendre la décision » actif, « Modifier » reste', () => {
    const w = monter('soumise')
    expect(w.find('[data-testid="proposer-decision"]').exists()).toBe(false)
    expect(w.find('[data-testid="rendre-grise"]').exists()).toBe(false)
    expect(w.findAll('button').some((b) => b.text() === 'Rendre la décision')).toBe(true)
    expect(w.findAll('button').some((b) => b.text() === 'Modifier')).toBe(true)
  })
  it('rendue : ni Proposer, ni Rendre, ni Modifier', () => {
    const w = monter('acceptee')
    const textes = w.findAll('button').map((b) => b.text())
    expect(textes).not.toContain('Rendre la décision')
    expect(textes).not.toContain('Modifier')
    expect(w.find('[data-testid="proposer-decision"]').exists()).toBe(false)
  })
})
