import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { creerI18n } from '~/i18n/options'
import BandeauNouvelleConversation from '~/components/chat/BandeauNouvelleConversation.vue'
import { creerSessionChat } from '~/utils/chat-session'
import { ecrireEtatPanneau, lireEtatPanneau, type ContextePageApi, type ConversationVueApi, type MessageVueApi } from '~/utils/chat'
import { sujetDeContexte } from '~/utils/contexte-page'
import { enOutils, type OutilsTransportChat } from './outils-chat'

const A = 'CNV-aaaaaaaaaaaa'
const B = 'CNV-bbbbbbbbbbbb'
const ETAT = { actif: true, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } }
const msg: MessageVueApi = { role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: 'Bonjour', fichiers: [], tableauMasque: false }
const conv = (id: string, messages: readonly MessageVueApi[], extra: Partial<ConversationVueApi> = {}): ConversationVueApi => ({
  id, titre: `Titre ${id}`, creeLe: '2026-11-30T10:00:00.000Z', modifieLe: '2026-11-30T10:00:00.000Z', enCours: false, messages, fichiers: [], propositions: [], correspondances: [], questions: [], ...extra,
})

const monter = (convs: Record<string, ConversationVueApi>, depart: ContextePageApi, memo?: { ouvert: boolean; conversation: string | null; sujet?: string }, cheminDepart?: string) => {
  const page = ref<ContextePageApi>(depart)
  const chemin = ref<string | undefined>(cheminDepart)
  const stockage = new Map<string, string>()
  const outils: OutilsTransportChat = {
    lire: (async (chemin: string) => {
      if (chemin === 'chat/etat') return ETAT
      if (chemin === 'chat/conversations') return Object.values(convs).map((c) => ({ id: c.id, titre: c.titre, modifieLe: c.modifieLe, messages: c.messages.length }))
      const id = chemin.replace('chat/conversations/', '')
      if (convs[id] !== undefined) return convs[id]
      throw new Error('inattendu')
    }) as never,
    ecrire: (async () => ({ id: B })) as never,
    flux: async () => { throw new Error('non prévu') },
    stockage: { getItem: (k: string) => stockage.get(k) ?? null, setItem: (k: string, v: string) => { stockage.set(k, v) } } as Storage,
    pause: async () => undefined,
    contexte: () => page.value,
    ...(cheminDepart === undefined ? {} : { chemin: () => chemin.value ?? '/' }),
  }
  const premiere = Object.keys(convs)[0]
  const memoOnglet = memo ?? (premiere === undefined ? undefined : { ouvert: false, conversation: premiere }) // onglet qui garde déjà sa conversation
  if (memoOnglet !== undefined) ecrireEtatPanneau(outils.stockage, memoOnglet)
  return { session: creerSessionChat(enOutils(outils)), page, outils, chemin }
}
const FICHE_1: ContextePageApi = { page: 'fiche', objet: 'APP-001', onglet: 'synthese' }
const FICHE_2: ContextePageApi = { page: 'fiche', objet: 'APP-002' }

describe('sujetDeContexte', () => {
  it('fiche sans onglet, liste par type, campagne, autre', () => {
    expect(sujetDeContexte(FICHE_1)).toBe('fiche:APP-001')
    expect(sujetDeContexte({ page: 'fiche', objet: 'APP-001', onglet: 'historique' })).toBe('fiche:APP-001')
    expect(sujetDeContexte({ page: 'liste', type: 'initiative', statut: 'x' })).toBe('liste:initiative')
    expect(sujetDeContexte({ page: 'campagne', campagne: 'EXE-2027-T1' })).toBe('campagne:EXE-2027-T1')
    expect(sujetDeContexte({ page: 'autre' })).toBe('autre')
    expect(sujetDeContexte({ page: 'autre' }, '/roadmap')).toBe('autre:/roadmap')
    expect(sujetDeContexte(FICHE_1, '/fiches/APP-001')).toBe('fiche:APP-001')
  })
  it('l\'état mémorisé garde le sujet et tolère un ancien état sans sujet', () => {
    const m = new Map<string, string>()
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
    ecrireEtatPanneau(st, { ouvert: true, conversation: A, sujet: 'fiche:APP-001' })
    expect(lireEtatPanneau(st)).toEqual({ ouvert: true, conversation: A, sujet: 'fiche:APP-001' })
    m.set('cadre_chat', JSON.stringify({ ouvert: true, conversation: A }))
    expect(lireEtatPanneau(st).sujet).toBeUndefined()
  })
})

describe('session : nouvelle page, nouvelle conversation', () => {
  it('un nouvel onglet (stockage vide) ouvre un panneau vide : il ne reprend pas la conversation d\'un autre onglet', async () => {
    const { session, outils } = monter({ [A]: conv(A, [msg]) }, FICHE_1)
    ;(outils.stockage as unknown as { getItem: () => null }).getItem = () => null
    await session.ouvrir()
    expect(session.courante.value).toBeNull()
  })
  it('un autre objet met la conversation de côté (courante nulle, precedente gardée)', async () => {
    const { session, page } = monter({ [A]: conv(A, [msg]) }, FICHE_1)
    await session.ouvrir()
    expect(session.courante.value?.id).toBe(A)
    expect(session.sujet.value).toBe('fiche:APP-001')
    page.value = FICHE_2
    session.surChangementDePage()
    expect(session.courante.value).toBeNull()
    expect(session.precedente.value).toMatchObject({ id: A, titre: `Titre ${A}` })
  })

  it('une page sans objet (Roadmap puis Capacités) met la conversation de côté, comme ailleurs', async () => {
    const { session, chemin } = monter({ [A]: conv(A, [msg]) }, { page: 'autre' }, undefined, '/roadmap')
    await session.ouvrir()
    expect(session.sujet.value).toBe('autre:/roadmap')
    chemin.value = '/capacites'
    session.surChangementDePage()
    expect(session.courante.value).toBeNull()
    expect(session.precedente.value).toMatchObject({ id: A })
  })

  it('une fiche puis la Roadmap : la conversation de la fiche est mise de côté', async () => {
    const { session, page, chemin } = monter({ [A]: conv(A, [msg]) }, FICHE_1, undefined, '/fiches/APP-001')
    await session.ouvrir()
    page.value = { page: 'autre' }
    chemin.value = '/roadmap'
    session.surChangementDePage()
    expect(session.courante.value).toBeNull()
  })

  it('le même objet sur un autre onglet garde la conversation', async () => {
    const { session, page } = monter({ [A]: conv(A, [msg]) }, FICHE_1)
    await session.ouvrir()
    page.value = { page: 'fiche', objet: 'APP-001', onglet: 'historique' }
    session.surChangementDePage()
    expect(session.courante.value?.id).toBe(A)
    expect(session.precedente.value).toBeNull()
  })

  it('un tour en cours garde la conversation', async () => {
    const { session, page } = monter({ [A]: conv(A, [msg]) }, FICHE_1)
    await session.ouvrir()
    session.enCours.value = true
    page.value = FICHE_2
    session.surChangementDePage()
    expect(session.courante.value?.id).toBe(A)
  })

  it('une conversation sans message reste réutilisable', async () => {
    const { session, page } = monter({ [A]: conv(A, []) }, FICHE_1)
    await session.ouvrir()
    page.value = FICHE_2
    session.surChangementDePage()
    expect(session.courante.value?.id).toBe(A)
    expect(session.precedente.value).toBeNull()
    expect(session.sujet.value).toBe('fiche:APP-002')
  })

  it('ouvrir() avec un mémo d\'un autre sujet : panneau vide et annonce ; reprendre la rouvre', async () => {
    const { session } = monter({ [A]: conv(A, [msg]) }, FICHE_2, { ouvert: false, conversation: A, sujet: 'fiche:APP-001' })
    await session.ouvrir()
    expect(session.courante.value).toBeNull()
    expect(session.precedente.value?.id).toBe(A)
    await session.reprendrePrecedente()
    expect(session.courante.value?.id).toBe(A)
    expect(session.precedente.value).toBeNull()
  })

  it('initialiser() reprend la mémorisée si son sujet est celui de la page, sinon reste vide', async () => {
    const memeSujet = monter({ [A]: conv(A, [msg]) }, FICHE_1, { ouvert: true, conversation: A, sujet: 'fiche:APP-001' })
    await memeSujet.session.initialiser()
    expect(memeSujet.session.courante.value?.id).toBe(A)
    const autre = monter({ [A]: conv(A, [msg]) }, FICHE_2, { ouvert: true, conversation: A, sujet: 'fiche:APP-001' })
    await autre.session.initialiser()
    expect(autre.session.courante.value).toBeNull()
    expect(autre.session.precedente.value?.id).toBe(A)
  })

  it('un ancien état sans sujet reprend comme avant', async () => {
    const { session } = monter({ [A]: conv(A, [msg]) }, FICHE_2, { ouvert: true, conversation: A })
    await session.initialiser()
    expect(session.courante.value?.id).toBe(A)
  })
})

describe('BandeauNouvelleConversation', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('annonce, propose de reprendre, puis disparaît', async () => {
    const { session } = monter({ [A]: conv(A, [msg]) }, FICHE_2, { ouvert: false, conversation: A, sujet: 'fiche:APP-001' })
    await session.ouvrir()
    vi.stubGlobal('useChat', () => session)
    const w = mount(BandeauNouvelleConversation, { global: { plugins: [creerI18n()] } })
    expect(w.find('[data-testid="bandeau-nouvelle-conversation"]').exists()).toBe(true)
    expect(w.get('button').attributes('type')).toBe('button')
    await w.get('button').trigger('click')
    await flushPromises()
    expect(session.courante.value?.id).toBe(A)
    expect(w.find('[data-testid="bandeau-nouvelle-conversation"]').exists()).toBe(false)
  })
})
