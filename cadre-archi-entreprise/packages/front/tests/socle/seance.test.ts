import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, watch } from 'vue'
import OngletSeance from '~/components/fiches/OngletSeance.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { configActionRevue, corpsRetraitAction } from '~/utils/revues'
import { ACTIONS, actionsVisibles, construireCorps, type ActionConfig } from '~/utils/actions'
import type { ObjetApi } from '~/utils/fiches/types'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink }, components: { Carte, EtatVide, IdLink, Pill } }

describe('inscrire un ADR depuis la revue', () => {
  const inscrire = ACTIONS.revue.find((a) => a.cle === 'inscrire_adr') as ActionConfig
  const revue = (statut: string) => ({ id: 'REV-2026-09', statut }) as ObjetApi

  it('recherche d\'ADR proposés ; la revue de la fiche est imposée, jamais saisie', () => {
    expect(inscrire.champs.find((c) => c.cle === 'id')).toMatchObject({ kind: 'reference', types: ['adr'], statuts: ['propose'], requis: true })
    expect(construireCorps(inscrire, { id: 'adr-002' }, 'REV-2026-09').corps).toEqual({ id: 'ADR-002', revue: 'REV-2026-09' })
  })
  it('proposée tant que la revue n\'est ni tenue ni close, et à l\'architecte seulement', () => {
    expect(actionsVisibles('revue', revue('planifiee'), ['architecte']).map((a) => a.cle)).toContain('inscrire_adr')
    expect(actionsVisibles('revue', revue('ordre_du_jour_valide'), ['architecte']).map((a) => a.cle)).toContain('inscrire_adr')
    expect(actionsVisibles('revue', revue('close'), ['architecte']).map((a) => a.cle)).not.toContain('inscrire_adr')
    expect(actionsVisibles('revue', revue('tenue'), ['architecte']).map((a) => a.cle)).not.toContain('inscrire_adr')
    expect(actionsVisibles('revue', revue('planifiee'), ['porteur', 'lecteur']).map((a) => a.cle)).not.toContain('inscrire_adr')
  })
})

describe('séance : ajouter un sujet par recherche', () => {
  beforeEach(() => {
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('useSession', () => ({ aRole: (r: string) => r === 'architecte' }))
    vi.stubGlobal('useApi', () => ({
      lire: async () => [{ id: 'ADR-002', type: 'adr', titre: 'Remplacer l\'ERP', statut: 'propose' }],
      ecrire: vi.fn(async () => ({ revue: {}, adrNonPrets: [] })),
    }))
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
  const fiche = { id: 'REV-2026-09', type: 'revue', statut: 'planifiee', titre: 'DA', brut: {}, sections: [], onglets: [] } as never

  it('un sujet retrouvé par sa recherche rejoint la liste, coché, avec la mention « ajouté à la main »', async () => {
    vi.useFakeTimers()
    const w = mount(OngletSeance, { props: { fiche }, global, attachTo: document.body })
    await w.find('#seance-ajout').setValue('adr-002')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    await w.find('[role="option"]').trigger('click')
    await flushPromises()
    const ligne = w.find('.propositions li')
    expect(ligne.exists()).toBe(true)
    expect(ligne.text()).toContain('ADR-002')
    expect(ligne.text()).toContain('Remplacer l\'ERP')
    expect(ligne.text()).toContain('ajouté à la main')
    expect((ligne.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(true)
    expect(w.text()).toContain('Valider l\'ordre du jour')
    w.unmount()
  })
})

describe('séance : refus nommé et actions de suivi', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('useSession', () => ({ aRole: (r: string) => r === 'architecte' }))
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire }))
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const fiche = (actions: unknown[], statut = 'close') => ({ id: 'REV-2026-09', type: 'revue', statut, titre: 'DA', brut: { actions }, sections: [], onglets: [] }) as never

  it('le formulaire d\'action : ajout vide, modification pré-remplie et désignée par son rang', () => {
    const ajout = configActionRevue('ajouter')
    expect(construireCorps(ajout, { 'action.libelle': 'Note', 'action.responsable': 'm.martin', 'action.echeance': '2027-01-15', 'action.statut': 'a_faire' }, 'REV-2026-09').corps).toEqual({
      revue: 'REV-2026-09', operation: 'ajouter', action: { libelle: 'Note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' },
    })
    const modif = configActionRevue('modifier', { libelle: 'Note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' }, 2)
    expect(modif.champs.map((c) => c.defaut)).toEqual(['Note', 'm.martin', '2027-01-15', 'a_faire'])
    expect(modif.constantes).toEqual({ operation: 'modifier', index: 2 })
    expect(corpsRetraitAction('REV-2026-09', 1)).toEqual({ revue: 'REV-2026-09', operation: 'retirer', index: 1 })
  })
  it('chaque action a ses boutons Modifier et Supprimer, même sur une revue close ; supprimer appelle la commande', async () => {
    const w = mount(OngletSeance, { props: { fiche: fiche([{ libelle: 'Note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' }]) }, global, attachTo: document.body })
    expect(w.find('.actions-suivi').text()).toContain('À faire')
    expect(w.find('[aria-label="Modifier l\'action Note"]').exists()).toBe(true)
    await w.find('[aria-label="Supprimer l\'action Note"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererActionRevue', 'POST', { revue: 'REV-2026-09', operation: 'retirer', index: 0 })
    expect(w.emitted('change')).toHaveLength(1)
    w.unmount()
  })
  it('un refus de la validation nomme l\'objet fautif', async () => {
    ecrire.mockRejectedValueOnce({ statusCode: 409, data: { erreur: { code: 'etat_incompatible', id: 'ADR-001', statut: 'accepte' } } })
    const w = mount(OngletSeance, { props: { fiche: fiche([], 'planifiee') }, global, attachTo: document.body })
    await w.findAll('button').find((b) => b.text().includes('Proposer'))?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('ADR-001')
    w.unmount()
  })
})
