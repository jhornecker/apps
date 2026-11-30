import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import HistoriqueChat from '~/components/chat/HistoriqueChat.vue'
import MessageChat from '~/components/chat/MessageChat.vue'
import PanneauChat from '~/components/chat/PanneauChat.vue'
import SaisieChat from '~/components/chat/SaisieChat.vue'
import Chargement from '~/components/socle/Chargement.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Markdown from '~/components/socle/Markdown.vue'
import TexteAvecIds from '~/components/socle/TexteAvecIds.vue'
import { creerClientApi } from '~/composables/useApi'
import { creerI18n } from '~/i18n/options'
import {
  CLE_STOCKAGE_CHAT, creerAnalyseurSse, ecrireEtatPanneau, estRaccourciOuverture, lireEtatPanneau, lireEvenement, touchePourEnvoyer,
  type ConversationVueApi,
} from '~/utils/chat'
import { cleErreurChat, codeDeReponse, creerSessionChat, type OutilsChat } from '~/utils/chat-session'

const ID = 'CNV-0123456789ab'
const conversation = (messages: ConversationVueApi['messages'] = [], extra: Partial<ConversationVueApi> = {}): ConversationVueApi => ({
  id: ID, titre: 'Mes ADR', creeLe: '2026-11-30T10:00:00.000Z', modifieLe: '2026-11-30T10:00:00.000Z', enCours: false, messages, fichiers: [], propositions: [], ...extra,
})
const ETAT_ACTIF = { actif: true, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } }

/** Flux SSE fabriqué : les morceaux sont rendus un par un, comme le réseau les livrerait. */
const flux = (morceaux: string[], statut = 200): Response => {
  const enc = new TextEncoder()
  const corps = new ReadableStream<Uint8Array>({ start(c) { for (const m of morceaux) c.enqueue(enc.encode(m)); c.close() } })
  return new Response(corps, { status: statut, headers: { 'content-type': 'text/event-stream' } })
}
const evt = (e: object): string => `event: x\ndata: ${JSON.stringify(e)}\n\n`

describe('analyse du flux SSE', () => {
  it('reconstitue les événements même coupés en plein milieu, ignore les ping et les blocs illisibles', () => {
    const lire = creerAnalyseurSse()
    const e = evt({ type: 'texte', fragment: 'Bon' })
    expect(lire(e.slice(0, 15))).toEqual([])
    expect(lire(`${e.slice(15)}: ping\n\nevent: x\ndata: {pas json\n\n`)).toEqual([{ type: 'texte', fragment: 'Bon' }])
    expect(lire(`${evt({ type: 'fin', degrade: true })}${evt({ type: 'inconnu' })}`)).toEqual([{ type: 'fin', degrade: true }])
  })
  it('accepte les fins de ligne CRLF', () => {
    expect(creerAnalyseurSse()('event: x\r\ndata: {"type":"erreur","code":"plafond_atteint"}\r\n\r\n')).toEqual([{ type: 'erreur', code: 'plafond_atteint' }])
  })
  it('ne retient que des événements de forme valide', () => {
    expect(lireEvenement({ type: 'outil', nom: 'flash', statut: 'ok' })).toEqual({ type: 'outil', nom: 'flash', statut: 'ok' })
    expect(lireEvenement({ type: 'outil', nom: 'flash', statut: 'pirate' })).toBeUndefined()
    expect(lireEvenement({ type: 'texte', fragment: 3 })).toBeUndefined()
    expect(lireEvenement(null)).toBeUndefined()
    expect(lireEvenement({ type: 'question', question: 'Priorité ?', choix: ['haute', 3, 'basse'] })).toEqual({ type: 'question', question: 'Priorité ?', choix: ['haute', 'basse'] })
  })
})

describe('état mémorisé du panneau', () => {
  it('relit l\'état écrit, avec repli si le stockage manque, lève ou contient n\'importe quoi', () => {
    const mem = new Map<string, string>()
    const stockage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) } }
    expect(lireEtatPanneau(stockage)).toEqual({ ouvert: false, conversation: null })
    ecrireEtatPanneau(stockage, { ouvert: true, conversation: ID })
    expect(lireEtatPanneau(stockage)).toEqual({ ouvert: true, conversation: ID })
    mem.set(CLE_STOCKAGE_CHAT, JSON.stringify({ ouvert: 'oui', conversation: '../../x' }))
    expect(lireEtatPanneau(stockage)).toEqual({ ouvert: false, conversation: null })
    mem.set(CLE_STOCKAGE_CHAT, '{pas json')
    expect(lireEtatPanneau(stockage)).toEqual({ ouvert: false, conversation: null })
    const casse = { getItem: () => { throw new Error('bloqué') }, setItem: () => { throw new Error('bloqué') } }
    expect(lireEtatPanneau(casse)).toEqual({ ouvert: false, conversation: null })
    expect(() => ecrireEtatPanneau(casse, { ouvert: true, conversation: null })).not.toThrow()
    expect(lireEtatPanneau(undefined)).toEqual({ ouvert: false, conversation: null })
  })
  it('Entrée envoie, Maj+Entrée non, ni pendant une composition ; Ctrl ou Cmd+J ouvre', () => {
    expect(touchePourEnvoyer({ key: 'Enter', shiftKey: false })).toBe(true)
    expect(touchePourEnvoyer({ key: 'Enter', shiftKey: true })).toBe(false)
    expect(touchePourEnvoyer({ key: 'Enter', shiftKey: false, isComposing: true })).toBe(false)
    expect(touchePourEnvoyer({ key: 'a', shiftKey: false })).toBe(false)
    expect(estRaccourciOuverture({ key: 'j', ctrlKey: true, metaKey: false })).toBe(true)
    expect(estRaccourciOuverture({ key: 'J', ctrlKey: false, metaKey: true })).toBe(true)
    expect(estRaccourciOuverture({ key: 'j', ctrlKey: false, metaKey: false })).toBe(false)
  })
})

describe('client API : flux', () => {
  it('ajoute le jeton CSRF au POST en flux et rend la réponse telle quelle', async () => {
    const appels: { url: string; init: { headers: Record<string, string>; body: string } }[] = []
    const api = creerClientApi((async () => ({ connecte: true, csrf: 'C1' })) as never, async (url, init) => { appels.push({ url, init }); return new Response('x') })
    const r = await api.flux('chat/messages', { texte: 'a' })
    expect(await r.text()).toBe('x')
    expect(appels[0]?.url).toBe('/api/chat/messages')
    expect(appels[0]?.init.headers['x-csrf-token']).toBe('C1')
    expect(appels[0]?.init.headers['accept']).toBe('text/event-stream')
    expect(JSON.parse(appels[0]?.init.body ?? '{}')).toEqual({ texte: 'a' })
  })
})

describe('codes d\'erreur', () => {
  it('traduit les réponses d\'erreur de l\'API et les codes du flux', async () => {
    const r = (corps: unknown, status = 400) => new Response(JSON.stringify(corps), { status })
    expect(await codeDeReponse(r({ erreur: { code: 'etat_incompatible', id: 'x', statut: 'tour_en_cours' } }, 409))).toBe('tour_en_cours')
    expect(await codeDeReponse(r({ erreur: { code: 'validation', chemin: 'texte', detail: 'trop_long' } }))).toBe('trop_long')
    expect(await codeDeReponse(r({ erreur: 'trop_de_requetes' }, 429))).toBe('trop_de_requetes')
    expect(await codeDeReponse(r({ erreur: { code: 'non_autorise' } }, 403))).toBe('non_autorise')
    expect(await codeDeReponse(new Response('pas du json', { status: 502 }))).toBe('erreur_interne')
    expect(cleErreurChat('assistant_erreur_http_401')).toBe('chat.erreur.assistant_erreur')
    expect(cleErreurChat('plafond_atteint')).toBe('chat.erreur.plafond_atteint')
    expect(cleErreurChat('<script>')).toBe('chat.erreur.inconnue')
  })
})

const outilsDeTest = (surcharge: Partial<OutilsChat> & { conv?: ConversationVueApi; resume?: unknown[] } = {}) => {
  const stockage = new Map<string, string>()
  const appels: string[] = []
  let courante = surcharge.conv ?? conversation()
  const outils: OutilsChat = {
    lire: (async (chemin: string) => {
      appels.push(`GET ${chemin}`)
      if (chemin === 'chat/etat') return ETAT_ACTIF
      if (chemin === 'chat/conversations') return surcharge.resume ?? [{ id: ID, titre: courante.titre, modifieLe: courante.modifieLe, messages: courante.messages.length }]
      if (chemin.startsWith('chat/conversations/')) return courante
      throw new Error('inattendu')
    }) as never,
    ecrire: (async (chemin: string) => { appels.push(`POST ${chemin}`); return { id: ID } }) as never,
    flux: async () => { throw new Error('non prévu') },
    stockage: { getItem: (k: string) => stockage.get(k) ?? null, setItem: (k: string, v: string) => { stockage.set(k, v) } } as Storage,
    pause: async () => undefined,
    ...surcharge,
  }
  return { outils, appels, stockage, definir: (c: ConversationVueApi) => { courante = c } }
}

describe('session du chat', () => {
  it('envoie un message, montre le flux au fil de l\'eau, puis relit la conversation du serveur', async () => {
    const d = outilsDeTest()
    const vus: string[] = []
    d.outils.flux = async (chemin, corps) => {
      expect(chemin).toBe('chat/messages')
      expect(corps).toEqual({ conversation: ID, texte: 'Quelles ADR ?' })
      d.definir(conversation([
        { role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: 'Quelles ADR ?', fichiers: [] },
        { role: 'assistant', date: '2026-11-30T10:00:01.000Z', texte: 'ADR-004 attend.', outils: ['adr_en_attente'], blocs: [], coupee: false },
      ]))
      const e1 = evt({ type: 'debut', conversation: ID }) + evt({ type: 'outil', nom: 'adr_en_attente', statut: 'en_cours' })
      return flux([e1.slice(0, 40), e1.slice(40), evt({ type: 'outil', nom: 'adr_en_attente', statut: 'ok' }), evt({ type: 'texte', fragment: 'ADR-004 attend.' }), evt({ type: 'fin', degrade: false })])
    }
    const s = creerSessionChat(d.outils)
    await s.initialiser()
    await s.ouvrir()
    expect(s.actif.value).toBe(true)
    expect(s.courante.value?.id).toBe(ID)
    const p = s.envoyer('Quelles ADR ?')
    await nextTick()
    expect(s.enCours.value).toBe(true)
    expect(s.messages.value.at(-1)).toMatchObject({ role: 'utilisateur', texte: 'Quelles ADR ?' })
    vus.push(s.messages.value.map((m) => m.role).join())
    await p
    expect(s.enCours.value).toBe(false)
    expect(s.erreur.value).toBeNull()
    expect(s.messages.value.map((m) => m.role)).toEqual(['utilisateur', 'assistant'])
    expect(s.messages.value[1]).toMatchObject({ texte: 'ADR-004 attend.', outils: ['adr_en_attente'] })
    // La conversation est relue après le tour (le serveur est la source de vérité).
    expect(d.appels.filter((a) => a === `GET chat/conversations/${ID}`).length).toBeGreaterThanOrEqual(2)
  })

  it('une réponse d\'erreur avant le flux (409, 400…) est signalée sans message fantôme', async () => {
    const d = outilsDeTest()
    d.outils.flux = async () => new Response(JSON.stringify({ erreur: { code: 'etat_incompatible', id: ID, statut: 'tour_en_cours' } }), { status: 409 })
    const s = creerSessionChat(d.outils)
    await s.ouvrir()
    await s.envoyer('Bonjour')
    expect(s.erreur.value).toBe('tour_en_cours')
    expect(s.messages.value).toEqual([])
    expect(s.enCours.value).toBe(false)
  })

  it('un flux coupé ouvre la reprise : le serveur a mené le tour, la session le relit', async () => {
    const d = outilsDeTest()
    d.outils.flux = async () => { throw new TypeError('network error') }
    const s = creerSessionChat(d.outils)
    await s.ouvrir()
    d.definir(conversation([{ role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: 'x', fichiers: [] }, { role: 'assistant', date: '2026-11-30T10:00:05.000Z', texte: 'Fait.', outils: [], blocs: [], coupee: false }]))
    await s.envoyer('x')
    expect(s.erreur.value).toBe('connexion_perdue')
    expect(s.messages.value.at(-1)).toMatchObject({ role: 'assistant', texte: 'Fait.' })
    expect(s.enCours.value).toBe(false)
  })

  it('la reprise attend tant que le serveur travaille encore', async () => {
    const d = outilsDeTest({ conv: conversation([], { enCours: true }) })
    let pauses = 0
    d.outils.pause = async () => { pauses++; if (pauses === 2) d.definir(conversation([])) }
    const s = creerSessionChat(d.outils)
    await s.ouvrir()
    await s.reprendre()
    expect(pauses).toBe(2)
    expect(s.courante.value?.enCours).toBe(false)
  })

  it('signale le mode dégradé et un erreur de tour du flux', async () => {
    const d = outilsDeTest()
    d.outils.flux = async () => flux([evt({ type: 'debut', conversation: ID }), evt({ type: 'fin', degrade: true })])
    const s = creerSessionChat(d.outils)
    await s.ouvrir()
    await s.envoyer('Bonjour')
    expect(s.degrade.value).toBe(true)
    d.outils.flux = async () => flux([evt({ type: 'erreur', code: 'plafond_atteint' }), evt({ type: 'fin', degrade: false })])
    await s.envoyer('Encore')
    expect(s.erreur.value).toBe('plafond_atteint')
    expect(s.degrade.value).toBe(false)
  })

  it('mémorise ouvert/réduit et la conversation, et les restaure', async () => {
    const d = outilsDeTest()
    const s = creerSessionChat(d.outils)
    await s.ouvrir()
    expect(JSON.parse(d.stockage.get(CLE_STOCKAGE_CHAT) ?? '{}')).toEqual({ ouvert: true, conversation: ID })
    s.fermer()
    expect(JSON.parse(d.stockage.get(CLE_STOCKAGE_CHAT) ?? '{}')).toMatchObject({ ouvert: false })
    d.stockage.set(CLE_STOCKAGE_CHAT, JSON.stringify({ ouvert: true, conversation: ID }))
    const autre = creerSessionChat(d.outils)
    await autre.initialiser()
    expect(autre.ouvert.value).toBe(true)
    expect(autre.courante.value?.id).toBe(ID)
  })

  it('sans assistant actif, n\'envoie rien', async () => {
    const d = outilsDeTest()
    d.outils.lire = (async (c: string) => (c === 'chat/etat' ? { ...ETAT_ACTIF, actif: false } : c === 'chat/conversations' ? [] : conversation())) as never
    const s = creerSessionChat(d.outils)
    await s.ouvrir()
    await s.envoyer('Bonjour')
    expect(s.actif.value).toBe(false)
    expect(s.enCours.value).toBe(false)
  })

  it('crée, choisit et supprime des conversations', async () => {
    const d = outilsDeTest({ resume: [] })
    const s = creerSessionChat(d.outils)
    await s.ouvrir()
    await s.nouvelle()
    expect(d.appels).toContain('POST commandes/creerConversation')
    expect(s.courante.value?.id).toBe(ID)
    await s.supprimer(ID)
    expect(d.appels).toContain('POST commandes/supprimerConversation')
    expect(s.courante.value).toBeNull()
  })
})

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], components: { Markdown, TexteAvecIds, IdLink, EtatVide, Chargement, MessageChat, SaisieChat, HistoriqueChat }, stubs })

describe('MessageChat', () => {
  it('rend le markdown de l\'assistant assaini, avec ses ID en liens, et échappe le HTML', () => {
    const w = mount(MessageChat, {
      props: { message: { role: 'assistant', date: '2026-11-30T10:00:00.000Z', texte: 'L\'ADR-004 attend. <img src=x onerror=alert(1)> <script>alert(2)</script> [x](javascript:alert(3))', outils: ['adr_en_attente', 'lire_fiche'], blocs: [], coupee: false } },
      global: global(),
    })
    expect(w.find('a[href="/fiches/ADR-004"]').exists()).toBe(true)
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('script').exists()).toBe(false)
    expect(w.html()).not.toMatch(/href="javascript:/i)
    expect(w.text()).toContain('Consulté : ADR en attente, fiche')
  })
  it('affiche le texte de l\'utilisateur tel quel (jamais interprété) avec ses ID cliquables', () => {
    const w = mount(MessageChat, { props: { message: { role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: '**gras** <b>x</b> INI-009', fichiers: [] } }, global: global() })
    expect(w.text()).toContain('**gras** <b>x</b>')
    expect(w.find('b').exists()).toBe(false)
    expect(w.find('a[href="/fiches/INI-009"]').exists()).toBe(true)
  })
  it('signale une réponse coupée', () => {
    const w = mount(MessageChat, { props: { message: { role: 'assistant', date: '2026-11-30T10:00:00.000Z', texte: 'Début', outils: [], blocs: [], coupee: true } }, global: global() })
    expect(w.text()).toContain('Réponse coupée')
  })
})

describe('SaisieChat', () => {
  const monter = (props: Partial<{ modelValue: string; desactive: boolean; occupe: boolean }> = {}) =>
    mount(SaisieChat, { props: { modelValue: 'Bonjour', desactive: false, occupe: false, max: 4000, ...props }, global: global() })
  it('Entrée envoie, Maj+Entrée non', async () => {
    const w = monter()
    await w.find('textarea').trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(w.emitted('envoyer')).toBeUndefined()
    await w.find('textarea').trigger('keydown', { key: 'Enter' })
    expect(w.emitted('envoyer')).toHaveLength(1)
  })
  it('n\'envoie pas un texte vide, ni pendant un tour, ni sans assistant ; le bouton est désactivé', async () => {
    for (const p of [{ modelValue: '  ' }, { occupe: true }, { desactive: true }]) {
      const w = monter(p)
      await w.find('textarea').trigger('keydown', { key: 'Enter' })
      expect(w.emitted('envoyer')).toBeUndefined()
      expect(w.find('button[type=submit]').attributes('disabled')).toBeDefined()
    }
  })
  it('a un libellé, plafonne la longueur et pose l\'aide', () => {
    const w = monter()
    expect(w.find('label[for="chat-saisie"]').text()).toBe('Votre message à l\'assistant')
    expect(w.find('textarea').attributes('maxlength')).toBe('4000')
    expect(w.find('textarea').attributes('aria-describedby')).toBe('chat-saisie-aide')
    expect(w.text()).toContain('Maj+Entrée')
  })
})

describe('HistoriqueChat', () => {
  it('liste les conversations, ouvre et supprime, état vide soigné', async () => {
    const w = mount(HistoriqueChat, { props: { conversations: [{ id: ID, titre: 'Mes ADR <b>x</b>', modifieLe: '2026-11-30T10:00:00.000Z', messages: 4 }], courante: ID }, global: global() })
    expect(w.text()).toContain('Mes ADR <b>x</b>')
    expect(w.find('b').exists()).toBe(false)
    expect(w.text()).toContain('4 messages')
    expect(w.find('.ouvrir').attributes('aria-current')).toBe('true')
    await w.find('.ouvrir').trigger('click')
    await w.find('.suppr').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([[ID]])
    expect(w.emitted('supprimer')).toEqual([[ID]])
    expect(mount(HistoriqueChat, { props: { conversations: [], courante: null }, global: global() }).text()).toContain('Aucune conversation')
  })
})

describe('PanneauChat', () => {
  let d: ReturnType<typeof outilsDeTest>
  let session: ReturnType<typeof creerSessionChat>
  beforeEach(() => {
    d = outilsDeTest({ resume: [], conv: conversation() })
    session = creerSessionChat(d.outils)
    vi.stubGlobal('useChat', () => session)
  })
  afterEach(() => vi.unstubAllGlobals())
  const monter = async () => {
    const w = mount(PanneauChat, { global: global(), attachTo: document.body })
    await flushPromises()
    return w
  }

  it('est réduit par défaut : une barre accessible, sans panneau', async () => {
    const w = await monter()
    const barre = w.find('button.barre')
    expect(barre.attributes('aria-expanded')).toBe('false')
    expect(barre.attributes('aria-controls')).toBe('panneau-chat')
    expect(barre.attributes('aria-label')).toBe('Ouvrir l\'assistant')
    expect(w.find('#panneau-chat').exists()).toBe(false)
    expect(w.text()).toContain('Posez une question à l\'assistant')
    w.unmount()
  })

  it('s\'ouvre au clic et au raccourci Ctrl+J, avec region, log annoncé et état vide avec suggestions', async () => {
    const w = await monter()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    expect(w.find('#panneau-chat').attributes('role')).toBe('region')
    expect(w.find('.barre').attributes('aria-expanded')).toBe('true')
    const log = w.find('[role=log]')
    expect(log.attributes('aria-live')).toBe('polite')
    expect(w.text()).toContain('Comment puis-je vous aider ?')
    expect(w.findAll('.suggestions button').map((b) => b.text())).toEqual(['Quelles ADR attendent une décision ?', 'Quelles initiatives sont en instruction ?', 'À quoi sert le classement TIME ?'])
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', ctrlKey: true }))
    await flushPromises()
    expect(w.find('#panneau-chat').exists()).toBe(false)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'J', metaKey: true }))
    await flushPromises()
    expect(w.find('#panneau-chat').exists()).toBe(true)
    w.unmount()
  })

  it('Échap réduit le panneau et rend le focus à la barre', async () => {
    const w = await monter()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    await w.find('textarea').trigger('keydown', { key: 'Escape', bubbles: true })
    await flushPromises()
    expect(w.find('#panneau-chat').exists()).toBe(false)
    expect(document.activeElement).toBe(w.find('button.barre').element)
    w.unmount()
  })

  it('une suggestion envoie un message ; le fil montre le message de l\'utilisateur puis la réponse', async () => {
    d.outils.flux = async () => {
      d.definir(conversation([{ role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: 'Quelles ADR attendent une décision ?', fichiers: [] }, { role: 'assistant', date: '2026-11-30T10:00:02.000Z', texte: 'Voir **ADR-004**.', outils: ['adr_en_attente'], blocs: [], coupee: false }]))
      return flux([evt({ type: 'texte', fragment: 'Voir **ADR-004**.' }), evt({ type: 'fin', degrade: false })])
    }
    const w = await monter()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    await w.find('.suggestions button').trigger('click')
    await flushPromises()
    expect(w.findAll('article.message')).toHaveLength(2)
    expect(w.find('a[href="/fiches/ADR-004"]').exists()).toBe(true)
    expect(w.text()).toContain('Consulté : ADR en attente')
    w.unmount()
  })

  it('sans assistant : le panneau l\'explique, la saisie est désactivée, rien ne plante', async () => {
    d.outils.lire = (async (c: string) => (c === 'chat/etat' ? { ...ETAT_ACTIF, actif: false } : c === 'chat/conversations' ? [] : conversation())) as never
    session = creerSessionChat(d.outils)
    const w = await monter()
    expect(w.find('.pastille-degrade').exists()).toBe(true)
    await w.find('button.barre').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('L\'assistant n\'est pas disponible')
    expect(w.text()).toContain('CADRE_ASSISTANT_*')
    expect(w.find('textarea').attributes('disabled')).toBeDefined()
    expect(w.find('.suggestions').exists()).toBe(false)
    w.unmount()
  })

  it('affiche les erreurs en alerte, avec un texte traduit (jamais un détail technique)', async () => {
    d.outils.flux = async () => flux([evt({ type: 'erreur', code: 'assistant_erreur_http_401' }), evt({ type: 'fin', degrade: false })])
    const w = await monter()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    await w.find('.suggestions button').trigger('click')
    await flushPromises()
    expect(w.find('[role=alert]').text()).toContain('Le fournisseur d\'IA a refusé la demande')
    expect(w.find('[role=alert]').text()).not.toContain('401')
    w.unmount()
  })

  it('bascule vers l\'historique et revient', async () => {
    const w = await monter()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    const [historique] = w.findAll('.action')
    await historique?.trigger('click')
    expect(w.text()).toContain('Aucune conversation')
    expect(w.find('[role=log]').exists()).toBe(false)
    await historique?.trigger('click')
    expect(w.find('[role=log]').exists()).toBe(true)
    w.unmount()
  })
})
