import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, watch } from 'vue'
import OngletSeance from '~/components/fiches/OngletSeance.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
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
    expect(ligne.text()).toContain('ajouté à la main')
    expect((ligne.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(true)
    expect(w.text()).toContain('Valider l\'ordre du jour')
    w.unmount()
  })
})
