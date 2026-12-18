import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import CarteQuestion from '~/components/chat/CarteQuestion.vue'
import CarteSynthese from '~/components/chat/CarteSynthese.vue'
import FichiersChat from '~/components/chat/FichiersChat.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import HistoriqueChat from '~/components/chat/HistoriqueChat.vue'
import MessageChat from '~/components/chat/MessageChat.vue'
import PanneauChat from '~/components/chat/PanneauChat.vue'
import SaisieChat from '~/components/chat/SaisieChat.vue'
import Chargement from '~/components/socle/Chargement.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Markdown from '~/components/socle/Markdown.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import TexteAvecIds from '~/components/socle/TexteAvecIds.vue'
import { creerClientApi } from '~/composables/useApi'
import { creerI18n } from '~/i18n/options'
import { apercu as apercuCollecte, appliquee as collecteAppliquee } from './collecte-fixtures'
import {
  CLE_STOCKAGE_CHAT, creerAnalyseurSse, ecrireEtatPanneau, estRaccourciOuverture, lireEtatPanneau, lireEvenement, touchePourEnvoyer,
  type ContextePageApi, type ConversationVueApi, type PropositionVueApi,
} from '~/utils/chat'
import { conflit, partielle, prioriteEnAttente, prioriteExecutee } from './modification-fixtures'
import { creationContexte, creationEchecPartiel, creationExecutee } from './saisie-l2-fixtures'
import { cleErreurChat, codeDeReponse, creerSessionChat } from '~/utils/chat-session'
import { enOutils, type OutilsTransportChat } from './outils-chat'

const ID = 'CNV-0123456789ab'
const conversation = (messages: ConversationVueApi['messages'] = [], extra: Partial<ConversationVueApi> = {}): ConversationVueApi => ({
  id: ID, titre: 'Mes ADR', creeLe: '2026-11-30T10:00:00.000Z', modifieLe: '2026-11-30T10:00:00.000Z', enCours: false, messages, fichiers: [], propositions: [], correspondances: [], questions: [], ...extra,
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
  it('UX-E13 : lit l\'événement resultat, refuse celui qui n\'a pas de proposition', () => {
    expect(lireEvenement({ type: 'resultat', proposition: 'PRO-2' })).toEqual({ type: 'resultat', proposition: 'PRO-2' })
    expect(lireEvenement({ type: 'resultat' })).toBeUndefined()
    expect(lireEvenement({ type: 'resultat', proposition: 2 })).toBeUndefined()
    expect(creerAnalyseurSse()(evt({ type: 'resultat', proposition: 'PRO-2' }))).toEqual([{ type: 'resultat', proposition: 'PRO-2' }])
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
    expect(await codeDeReponse(new Response('pas du json', { status: 500 }))).toBe('erreur_interne')
    expect(await codeDeReponse(new Response('pas du json', { status: 502 }))).toBe('api_indisponible')
    expect(cleErreurChat('assistant_erreur_http_401')).toBe('chat.erreur.assistant_erreur')
    expect(cleErreurChat('plafond_atteint')).toBe('chat.erreur.plafond_atteint')
    expect(cleErreurChat('<script>')).toBe('chat.erreur.inconnue')
  })
})

const outilsDeTest = (surcharge: Partial<OutilsTransportChat> & { conv?: ConversationVueApi; resume?: unknown[] } = {}) => {
  // Un onglet qui garde déjà sa conversation (l'état du panneau est propre à l'onglet, jamais repris d'un autre).
  const stockage = new Map<string, string>([[CLE_STOCKAGE_CHAT, JSON.stringify({ ouvert: false, conversation: ID })]])
  const appels: string[] = []
  let courante = surcharge.conv ?? conversation()
  const outils: OutilsTransportChat = {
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
      expect(corps).toEqual({ conversation: ID, texte: 'Quelles ADR ?', contexte: { page: 'autre' } })
      d.definir(conversation([
        { role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: 'Quelles ADR ?', fichiers: [], tableauMasque: false },
        { role: 'assistant', date: '2026-11-30T10:00:01.000Z', texte: 'ADR-004 attend.', outils: ['adr_en_attente'], blocs: [], coupee: false },
      ]))
      const e1 = evt({ type: 'debut', conversation: ID }) + evt({ type: 'outil', nom: 'adr_en_attente', statut: 'en_cours' })
      return flux([e1.slice(0, 40), e1.slice(40), evt({ type: 'outil', nom: 'adr_en_attente', statut: 'ok' }), evt({ type: 'texte', fragment: 'ADR-004 attend.' }), evt({ type: 'fin', degrade: false })])
    }
    const s = creerSessionChat(enOutils(d.outils))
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

  it('repondre envoie `texte` et `reponse` avec le message ; l\'événement correspondance devient un bloc du fil', async () => {
    const d = outilsDeTest()
    let corps: unknown
    d.outils.flux = async (_chemin, c) => {
      corps = c
      return flux([evt({ type: 'correspondance', correspondance: 'COR-2' }), evt({ type: 'fin', degrade: false })])
    }
    const s = creerSessionChat(enOutils(d.outils))
    await s.initialiser()
    await s.ouvrir()
    const p = s.repondre('COR-1', { genre: 'existante', code: 'socle' }, 'Socle technique')
    await nextTick()
    await p
    expect(corps).toEqual({ conversation: ID, texte: 'Socle technique', contexte: { page: 'autre' }, reponse: { correspondance: 'COR-1', choix: { genre: 'existante', code: 'socle' } } })
    expect(cleErreurChat('correspondance_invalide')).toBe('chat.erreur.correspondance_invalide')
  })

  it('une réponse d\'erreur avant le flux (409, 400…) est signalée sans message fantôme', async () => {
    const d = outilsDeTest()
    d.outils.flux = async () => new Response(JSON.stringify({ erreur: { code: 'etat_incompatible', id: ID, statut: 'tour_en_cours' } }), { status: 409 })
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    await s.envoyer('Bonjour')
    expect(s.erreur.value).toBe('tour_en_cours')
    expect(s.messages.value).toEqual([])
    expect(s.enCours.value).toBe(false)
  })

  it('un flux coupé ouvre la reprise : le serveur a mené le tour, la session le relit', async () => {
    const d = outilsDeTest()
    d.outils.flux = async () => { throw new TypeError('network error') }
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    d.definir(conversation([{ role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: 'x', fichiers: [], tableauMasque: false }, { role: 'assistant', date: '2026-11-30T10:00:05.000Z', texte: 'Fait.', outils: [], blocs: [], coupee: false }]))
    await s.envoyer('x')
    expect(s.erreur.value).toBe('connexion_perdue')
    expect(s.messages.value.at(-1)).toMatchObject({ role: 'assistant', texte: 'Fait.' })
    expect(s.enCours.value).toBe(false)
  })

  it('la reprise attend tant que le serveur travaille encore', async () => {
    const d = outilsDeTest({ conv: conversation([], { enCours: true }) })
    let pauses = 0
    d.outils.pause = async () => { pauses++; if (pauses === 2) d.definir(conversation([])) }
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    await s.reprendre()
    expect(pauses).toBe(2)
    expect(s.courante.value?.enCours).toBe(false)
  })

  it('signale le mode dégradé et un erreur de tour du flux', async () => {
    const d = outilsDeTest()
    d.outils.flux = async () => flux([evt({ type: 'debut', conversation: ID }), evt({ type: 'fin', degrade: true })])
    const s = creerSessionChat(enOutils(d.outils))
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
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    expect(JSON.parse(d.stockage.get(CLE_STOCKAGE_CHAT) ?? '{}')).toEqual({ ouvert: true, conversation: ID, sujet: 'autre' })
    s.fermer()
    expect(JSON.parse(d.stockage.get(CLE_STOCKAGE_CHAT) ?? '{}')).toMatchObject({ ouvert: false })
    d.stockage.set(CLE_STOCKAGE_CHAT, JSON.stringify({ ouvert: true, conversation: ID }))
    const autre = creerSessionChat(enOutils(d.outils))
    await autre.initialiser()
    expect(autre.ouvert.value).toBe(true)
    expect(autre.courante.value?.id).toBe(ID)
  })

  it('sans assistant actif, n\'envoie rien', async () => {
    const d = outilsDeTest()
    d.outils.lire = (async (c: string) => (c === 'chat/etat' ? { ...ETAT_ACTIF, actif: false } : c === 'chat/conversations' ? [] : conversation())) as never
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    await s.envoyer('Bonjour')
    expect(s.actif.value).toBe(false)
    expect(s.enCours.value).toBe(false)
  })

  it('UX-E13-L3 : preparer ouvre le panneau, place le texte dans la saisie, demande le focus et n\'envoie rien', async () => {
    const d = outilsDeTest()
    const s = creerSessionChat(enOutils(d.outils))
    expect(s.ouvert.value).toBe(false)
    await s.preparer('Remplis la valeur d\'après la qualification.')
    expect(s.ouvert.value).toBe(true)
    expect(s.brouillon.value).toBe('Remplis la valeur d\'après la qualification.')
    expect(s.preparee.value).toBe(true)
    expect(s.demandeFocus.value).toBe(1)
    expect(s.enCours.value).toBe(false)
    expect(d.appels.filter((a) => a.includes('chat/messages'))).toEqual([])
  })

  it('crée, choisit et supprime des conversations', async () => {
    const d = outilsDeTest({ resume: [] })
    const s = creerSessionChat(enOutils(d.outils))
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
const global = () => ({ plugins: [creerI18n()], components: { Markdown, TexteAvecIds, IdLink, EtatVide, Chargement, MessageChat, SaisieChat, HistoriqueChat, CarteQuestion, CarteSynthese, FichiersChat, ZoneDepot }, stubs })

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
    expect(w.text()).toContain('Consulté : Décision d\'architecture en attente, fiche')
  })
  it('affiche le texte de l\'utilisateur tel quel (jamais interprété) avec ses ID cliquables', () => {
    const w = mount(MessageChat, { props: { message: { role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: '**gras** <b>x</b> INI-009', fichiers: [], tableauMasque: false } }, global: global() })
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
  it('a un libellé, ne tronque pas au-delà de la limite (dépôt comme fichier, UX-E13-L5) et pose l\'aide', () => {
    const w = monter()
    expect(w.find('label[for="chat-saisie"]').text()).toBe('Votre message à l\'assistant')
    expect(w.find('textarea').attributes('maxlength')).toBeUndefined()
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
    session = creerSessionChat(enOutils(d.outils))
    vi.stubGlobal('useChat', () => session)
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.includes('architecte') }))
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
    expect(w.find('section#panneau-chat[aria-label]').exists()).toBe(true)
    expect(w.find('.barre').attributes('aria-expanded')).toBe('true')
    const log = w.find('[role=log]')
    expect(log.attributes('aria-live')).toBe('polite')
    expect(w.text()).toContain('Comment puis-je vous aider ?')
    expect(w.findAll('.suggestions button').map((b) => b.text())).toEqual(['Quelles décisions d\'architecture attendent d\'être tranchées ?', 'Quelles initiatives sont en instruction ?', 'À quoi sert le classement TIME ?'])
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
      d.definir(conversation([{ role: 'utilisateur', date: '2026-11-30T10:00:00.000Z', texte: 'Quelles décisions d\'architecture attendent d\'être tranchées ?', fichiers: [], tableauMasque: false }, { role: 'assistant', date: '2026-11-30T10:00:02.000Z', texte: 'Voir **ADR-004**.', outils: ['adr_en_attente'], blocs: [], coupee: false }]))
      return flux([evt({ type: 'texte', fragment: 'Voir **ADR-004**.' }), evt({ type: 'fin', degrade: false })])
    }
    const w = await monter()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    await w.find('.suggestions button').trigger('click')
    await flushPromises()
    expect(w.findAll('article.message')).toHaveLength(2)
    expect(w.find('a[href="/fiches/ADR-004"]').exists()).toBe(true)
    expect(w.text()).toContain('Consulté : Décision d\'architecture en attente')
    w.unmount()
  })

  it('sans assistant : le panneau l\'explique, la saisie est désactivée, rien ne plante', async () => {
    d.outils.lire = (async (c: string) => (c === 'chat/etat' ? { ...ETAT_ACTIF, actif: false } : c === 'chat/conversations' ? [] : conversation())) as never
    session = creerSessionChat(enOutils(d.outils))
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

const PROPOSITION = (extra: Record<string, unknown> = {}) => ({
  id: 'PRO-1', creeLe: '2026-11-30T10:00:00.000Z', expireLe: '2026-11-30T10:30:00.000Z', statut: 'en_attente' as const, fondeeSurDonnees: false, resultat: [], erreur: null, raisonAnnulation: null, jeton: 'a'.repeat(48), modifiable: true, collecte: null, modification: null, creation: null, masse: null, commande: null, prealables: [],
  synthese: [{
    cle: 'o1', type: 'gap', titre: 'Pas de <b>réversibilité</b>',
    champs: [
      { nom: 'titre', valeur: 'Pas de <b>réversibilité</b>', genre: 'texte' as const, obligatoire: true },
      { nom: 'priorite', valeur: 'haute', genre: 'choix' as const, choix: ['basse', 'moyenne', 'haute'], obligatoire: true },
      { nom: 'etatActuel', valeur: 'Aucune clause', genre: 'texte_long' as const, obligatoire: true },
      { nom: 'corps', valeur: '', genre: 'texte_long' as const, obligatoire: false },
    ],
    liens: [{ type: 'enjeu', cible: 'ENJ-02', titre: 'Distribution et partenaires' }, { type: 'enjeu', cible: '#o2', titre: 'Nouvel enjeu' }],
    defauts: [{ nom: 'statut', valeur: 'ouvert' }, { nom: 'etiquette', valeur: 'chat-ia' }, { nom: 'createur', valeur: 'a.durand' }, { nom: 'identifiant', valeur: 'alloué à la création' }],
    avertissements: [{ code: 'titre_existant', detail: 'G-03' }],
  }],
  ...extra,
})

describe('CarteQuestion', () => {
  const bloc = { type: 'question' as const, question: 'Quelle <i>priorité</i> ?', choix: ['haute', 'moyenne'] }
  it('affiche la question échappée et des choix cliquables qui émettent leur valeur', async () => {
    const w = mount(CarteQuestion, { props: { bloc, repondue: false, desactive: false }, global: global() })
    expect(w.text()).toContain('Quelle <i>priorité</i> ?')
    expect(w.find('i').exists()).toBe(false)
    const boutons = w.findAll('button')
    expect(boutons.map((b) => b.text())).toEqual(['haute', 'moyenne'])
    await boutons[1]?.trigger('click')
    expect(w.emitted('choisir')).toEqual([['moyenne']])
    expect(w.text()).toContain('Répondre autrement')
  })
  it('une question déjà répondue ou un tour en cours désactive les choix', () => {
    for (const p of [{ repondue: true, desactive: false }, { repondue: false, desactive: true }]) {
      const w = mount(CarteQuestion, { props: { bloc, ...p }, global: global() })
      expect(w.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    }
  })
})

describe('FichiersChat', () => {
  it('liste les fichiers et propose ZoneDepot (pptx, docx, pdf, md, xlsx, csv, txt), jamais l\'input natif seul', async () => {
    const w = mount(FichiersChat, { props: { fichiers: [{ id: 'F1', nom: 'etude<b>.pdf', format: 'pdf', taille: 1000, caracteres: 1200, deposeLe: '2026-11-30T10:00:00.000Z', retireLe: null }], occupe: false, max: 3 }, global: global() })
    expect(w.text()).toContain('etude<b>.pdf')
    expect(w.find('b').exists()).toBe(false)
    expect(w.find('label.depot').exists()).toBe(false)
    await w.find('button.bascule').trigger('click')
    expect(w.find('label.depot').exists()).toBe(true)
    expect(w.find('input[type=file]').attributes('accept')).toBe('.pptx,.docx,.pdf,.md,.xlsx,.csv,.txt')
    expect(w.find('input[type=file]').attributes('multiple')).toBeDefined()
  })
  it('émet les fichiers déposés et les refus de type', async () => {
    const w = mount(FichiersChat, { props: { fichiers: [], occupe: false, max: 3 }, global: global() })
    await w.find('button.bascule').trigger('click')
    const zone = w.findComponent(ZoneDepot)
    const f = new File(['x'], 'a.md')
    zone.vm.$emit('fichiers', [f])
    zone.vm.$emit('refus', ['b.exe'])
    expect(w.emitted('deposer')).toEqual([[[f]]])
    expect(w.emitted('refus')).toEqual([[['b.exe']]])
  })
})

describe('FichiersChat : retrait d\'un fichier (§ 22)', () => {
  const FICHIERS = [
    { id: 'F1', nom: 'parc.xlsx', format: 'xlsx', taille: 1000, caracteres: 1200, deposeLe: '2026-11-30T10:00:00.000Z', retireLe: null },
    { id: 'F2', nom: 'ancien.pdf', format: 'pdf', taille: 1000, caracteres: 0, deposeLe: '2026-11-30T10:00:00.000Z', retireLe: '2026-11-30T11:00:00.000Z' },
  ]
  const monter = () => {
    const g = global()
    return mount(FichiersChat, { props: { fichiers: FICHIERS, occupe: false, max: 3 }, global: { ...g, components: { ...g.components, Dialogue } }, attachTo: document.body })
  }
  it('un fichier retiré dit « fichier retiré » et n\'offre plus de geste ; un fichier actif offre « Retirer »', () => {
    const w = monter()
    const lignes = w.findAll('ul.liste li')
    expect(lignes[0]?.find('button.retirer').exists()).toBe(true)
    expect(lignes[1]?.text()).toContain('fichier retiré')
    expect(lignes[1]?.find('button').exists()).toBe(false)
    w.unmount()
  })
  it('« Retirer » demande confirmation : garder n\'émet rien, confirmer émet le rang', async () => {
    const w = monter()
    await w.find('button.retirer').trigger('click')
    expect(document.body.textContent).toContain('Retirer ce fichier ?')
    await Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Garder le fichier'))?.click()
    await flushPromises()
    expect(w.emitted('retirer')).toBeUndefined()
    await w.find('button.retirer').trigger('click')
    await Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Retirer le fichier'))?.click()
    await flushPromises()
    expect(w.emitted('retirer')).toEqual([['F1']])
    w.unmount()
  })
})

describe('CarteSynthese', () => {
  const monter = (p: ReturnType<typeof PROPOSITION>, occupe = false) => mount(CarteSynthese, { props: { proposition: p, occupe }, global: global() })
  // UX-E11 : collecte d'un classeur déposé (données générées par le serveur) : rendu existant, sans « Modifier ».
  it('collecte : comptes, issue et identifiant par ligne, erreurs par colonne ; Confirmer et Annuler seulement', () => {
    const w = mount(CarteSynthese, { props: { proposition: apercuCollecte, occupe: false }, global: global() })
    expect(w.text()).toContain('Classeur : 3 à créer, 0 à mettre à jour, 0 inchangé(s), 2 en erreur.')
    // Le refus se propage : le lot cite l'initiative en erreur.
    expect(w.text()).toContain('Colonne initiative : objet cité introuvable')
    expect(w.text()).toContain('Portefeuille')
    expect(w.text()).toContain('Issue')
    expect(w.text()).toContain('En erreur')
    expect(w.text()).toContain('généré par le code à l\'application')
    expect(w.text()).toContain('Colonne taille : code inconnu.')
    expect(w.findAll('footer button').map((b) => b.text())).toEqual(['Appliquer le classeur', 'Annuler'])
  })
  it('collecte appliquée : les erreurs restent visibles et les IDs créés sont des liens', () => {
    const w = mount(CarteSynthese, { props: { proposition: collecteAppliquee, occupe: false }, global: global() })
    expect(w.text()).toContain('Colonne taille : code inconnu.')
    expect(w.find('a[href="/fiches/APP-102"]').exists()).toBe(true)
    expect(w.find('footer').exists()).toBe(false)
    expect(w.text()).toContain('Classeur appliqué : 3 créé(s)')
  })
  it('collecte interrompue : message clair, relancer le même fichier est sans risque', () => {
    const w = mount(CarteSynthese, { props: { proposition: { ...collecteAppliquee, statut: 'echec', erreur: { code: 'collecte_interrompue' } }, occupe: false }, global: global() })
    expect(w.text()).toContain('relancer le même fichier est sans risque')
  })
  it('montre tous les champs, les liens avec leur titre, les défauts et les avertissements, en échappant le texte', () => {
    const w = monter(PROPOSITION())
    expect(w.text()).toContain('Synthèse avant création')
    expect(w.text()).toContain('En attente de confirmation')
    expect(w.text()).toContain('Écart')
    expect(w.text()).toContain('Pas de <b>réversibilité</b>')
    expect(w.find('b').exists()).toBe(false)
    expect(w.text()).toMatch(/Priorit/i)
    expect(w.text()).toContain('haute')
    expect(w.text()).toContain('non renseigné')
    expect(w.find('a[href="/fiches/ENJ-02"]').exists()).toBe(true)
    expect(w.text()).toContain('Distribution et partenaires')
    expect(w.text()).toContain('Nouvel enjeu')
    for (const m of ['Statut initial', 'ouvert', 'Étiquette', 'chat-ia', 'Créateur', 'a.durand', 'alloué à la création']) expect(w.text()).toContain(m)
    expect(w.text()).toContain('Un objet de même titre existe déjà : G-03')
  })
  it('Confirmer et Annuler sont proposés tant que la proposition est en attente ; aucun « Modifier » (UX-E13-L2)', async () => {
    const w = monter(PROPOSITION())
    expect(w.findAll('footer button').map((b) => b.text())).toEqual(['Confirmer la création', 'Annuler'])
    await w.find('button.principal').trigger('click')
    await w.findAll('footer button')[1]?.trigger('click')
    expect(w.emitted('confirmer')).toHaveLength(1)
    expect(w.emitted('annuler')).toHaveLength(1)
    expect(w.emitted('modifier')).toBeUndefined()
  })
  it('pendant la confirmation les boutons sont désactivés', () => {
    const w = monter(PROPOSITION(), true)
    expect(w.findAll('footer button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(w.text()).toContain('Création en cours')
  })
  it('sans formulaire : aucun champ de saisie, même pour une création d\'avant L2 modifiable', () => {
    const w = monter(PROPOSITION({ modifiable: true }))
    expect(w.find('input, select, textarea').exists()).toBe(false)
  })
  it('exécutée : ID créés cliquables, plus de boutons ; échec : alerte et ce qui existe ; expirée : sans boutons', () => {
    const faite = monter(PROPOSITION({ statut: 'executee', jeton: null, resultat: [{ cle: 'o1', id: 'G-04' }] }))
    expect(faite.text()).toContain('Créé')
    expect(faite.find('a[href="/fiches/G-04"]').exists()).toBe(true)
    expect(faite.find('footer').exists()).toBe(false)
    const echec = monter(PROPOSITION({ statut: 'echec', jeton: null, resultat: [{ cle: 'o1', id: 'ENJ-05' }], erreur: { code: 'adr_bloquant_non_tranche', cle: 'o2' } }))
    expect(echec.find('[role=alert]').text()).toContain('décision d\'architecture bloquante')
    expect(echec.text()).toContain('Objets créés')
    expect(echec.find('a[href="/fiches/ENJ-05"]').exists()).toBe(true)
    const vide = monter(PROPOSITION({ statut: 'echec', jeton: null, erreur: { code: 'inconnu' } }))
    expect(vide.text()).toContain('Rien n\'a été créé')
    const exp = monter(PROPOSITION({ statut: 'expiree', jeton: null }))
    expect(exp.text()).toContain('Expirée')
    expect(exp.find('footer').exists()).toBe(false)
  })
  it('signale une proposition fondée sur des données lues', () => {
    expect(monter(PROPOSITION({ fondeeSurDonnees: true })).find('[role=note]').text()).toContain('fondée sur des fichiers ou des données')
  })
})

describe('session : fichiers et propositions', () => {
  it('dépose les fichiers un par un en base64 et relit la conversation ; une erreur du serveur est traduite', async () => {
    const d = outilsDeTest()
    const envois: { chemin: string; corps: { nom: string; contenuBase64: string } }[] = []
    d.outils.ecrire = (async (chemin: string, _m: string, corps: never) => { if (chemin.includes('deposer')) envois.push({ chemin, corps }); return { id: ID } }) as never
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    await s.deposer([new File(['Bonjour'], 'a.md'), new File(['x'], 'b.md')])
    expect(envois.map((e) => e.corps.nom)).toEqual(['a.md', 'b.md'])
    expect(atob(envois[0]?.corps.contenuBase64 ?? '')).toBe('Bonjour')
    expect(s.deposant.value).toBe(false)
    d.outils.ecrire = (async () => { throw { data: { erreur: { code: 'import_refuse', raison: 'taille' } } } }) as never
    await s.deposer([new File(['x'], 'c.md')])
    expect(s.erreur.value).toBe('taille')
  })
  it('confirme avec le jeton de la proposition, relit, et traduit un refus (409, jeton)', async () => {
    const d = outilsDeTest()
    const appels: { chemin: string; corps: unknown }[] = []
    d.outils.ecrire = (async (chemin: string, _m: string, corps: unknown) => { appels.push({ chemin, corps }); return {} }) as never
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    expect(await s.confirmer('PRO-1', 'j'.repeat(48))).toBe(true)
    expect(appels.at(-1)).toEqual({ chemin: 'commandes/confirmerProposition', corps: { conversation: ID, proposition: 'PRO-1', jeton: 'j'.repeat(48) } })
    d.outils.ecrire = (async () => { throw { data: { erreur: { code: 'etat_incompatible', id: 'PRO-1', statut: 'executee' } } } }) as never
    expect(await s.confirmer('PRO-1', 'j')).toBe(false)
    expect(s.erreur.value).toBe('etat_incompatible')
    expect(s.occupees.value).toEqual([])
    expect(cleErreurChat(s.erreur.value ?? '')).toBe('chat.erreur.etat_incompatible')
  })
  it('refuse deux actions simultanées sur la même proposition', async () => {
    const d = outilsDeTest()
    let appels = 0
    let liberer: () => void = () => undefined
    d.outils.ecrire = (async () => { appels++; await new Promise<void>((ok) => { liberer = ok }); return {} }) as never
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    const a = s.confirmer('PRO-1', 'j')
    await nextTick()
    expect(await s.confirmer('PRO-1', 'j')).toBe(false)
    liberer()
    await a
    expect(appels).toBe(1)
  })
})

describe('PanneauChat : questions, synthèse, fichiers', () => {
  const T = '2026-11-30T10:00:00.000Z'
  const prete = (blocs: object[], propositions: object[] = [], suite: object[] = []) => conversation([
    { role: 'utilisateur', date: T, texte: 'Crée un gap', fichiers: [], tableauMasque: false },
    { role: 'assistant', date: T, texte: 'Voici.', outils: [], blocs: blocs as never, coupee: false },
    ...(suite as never[]),
  ], { propositions: propositions as never })
  beforeEach(() => vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.includes('architecte') })))
  afterEach(() => vi.unstubAllGlobals())
  const monter = async (d: ReturnType<typeof outilsDeTest>) => {
    const session = creerSessionChat(enOutils(d.outils))
    vi.stubGlobal('useChat', () => session)
    const w = mount(PanneauChat, { global: global(), attachTo: document.body })
    await flushPromises()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    return { w, session }
  }

  it('un clic sur un choix de la question l\'envoie comme message', async () => {
    const d = outilsDeTest({ conv: prete([{ type: 'question', question: 'Quelle priorité ?', choix: ['haute', 'basse'] }]) })
    const envoyes: unknown[] = []
    d.outils.flux = async (_c, corps) => { envoyes.push(corps); return flux([evt({ type: 'fin', degrade: false })]) }
    const { w } = await monter(d)
    expect(w.text()).toContain('Quelle priorité ?')
    await w.findAll('.choix button')[1]?.trigger('click')
    await flushPromises()
    expect(envoyes).toEqual([{ conversation: ID, texte: 'basse', contexte: { page: 'autre' } }])
    w.unmount()
  })

  it('affiche la synthèse sous le message et Confirmer appelle la commande avec le jeton, puis montre les ID créés', async () => {
    const d = outilsDeTest({ conv: prete([{ type: 'proposition', proposition: 'PRO-1' }], [PROPOSITION()]) })
    const appels: { chemin: string; corps: unknown }[] = []
    d.outils.ecrire = (async (chemin: string, _m: string, corps: unknown) => {
      appels.push({ chemin, corps })
      d.definir(prete([{ type: 'proposition', proposition: 'PRO-1' }], [PROPOSITION({ statut: 'executee', jeton: null, resultat: [{ cle: 'o1', id: 'G-04' }] })]))
      return {}
    }) as never
    const { w } = await monter(d)
    expect(w.find('section.synthese').exists()).toBe(true)
    await w.find('button.principal').trigger('click')
    await flushPromises()
    expect(appels).toEqual([{ chemin: 'commandes/confirmerProposition', corps: { conversation: ID, proposition: 'PRO-1', jeton: 'a'.repeat(48) } }])
    expect(w.find('section.synthese').text()).toContain('Créé')
    expect(w.find('section.synthese a[href="/fiches/G-04"]').exists()).toBe(true)
    expect(w.find('section.synthese footer').exists()).toBe(false)
    w.unmount()
  })

  it('la zone de dépôt est proposée à un architecte, pas à un lecteur', async () => {
    const d = outilsDeTest({ conv: conversation() })
    const { w } = await monter(d)
    expect(w.find('button.bascule').exists()).toBe(true)
    w.unmount()
    vi.stubGlobal('useSession', () => ({ aRole: () => false }))
    const { w: w2 } = await monter(outilsDeTest({ conv: conversation() }))
    expect(w2.find('button.bascule').exists()).toBe(false)
    w2.unmount()
  })
})

describe('UX-E13-L1 : contexte, « oui », résultat', () => {
  const T = '2026-12-08T10:00:00.000Z'
  const avecModification = (propositions: PropositionVueApi[], blocs: object[] = [{ type: 'proposition', proposition: 'PRO-1' }]) => conversation([
    { role: 'utilisateur', date: T, texte: 'la priorité est 1', fichiers: [], tableauMasque: false },
    { role: 'assistant', date: T, texte: 'Je passe INI-007 en P1. Je confirme ?', outils: [], blocs: blocs as never, coupee: false },
  ], { propositions })
  beforeEach(() => {
    vi.stubGlobal('useSession', () => ({ aRole: () => false }))
    vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => c, charger: async () => undefined }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('le contexte de la page part avec le message, tel que la page l\'a déclaré', async () => {
    const d = outilsDeTest()
    const envoyes: unknown[] = []
    d.outils.flux = async (_c, corps) => { envoyes.push(corps); return flux([evt({ type: 'fin', degrade: false })]) }
    let contexte: ContextePageApi = { page: 'fiche', objet: 'INI-007', onglet: 'synthese' }
    const s = creerSessionChat({ ...enOutils(d.outils), contexte: () => contexte })
    await s.ouvrir()
    await s.envoyer('la priorité est 1')
    contexte = { page: 'liste', type: 'initiative' }
    await s.envoyer('oui')
    expect(envoyes).toEqual([
      { conversation: ID, texte: 'la priorité est 1', contexte: { page: 'fiche', objet: 'INI-007', onglet: 'synthese' } },
      { conversation: ID, texte: 'oui', contexte: { page: 'liste', type: 'initiative' } },
    ])
  })

  it('un « oui » tapé part tel quel : le front ne le reconnaît pas, le serveur oui', async () => {
    const d = outilsDeTest({ conv: avecModification([prioriteEnAttente]) })
    const envoyes: { texte: string }[] = []
    d.outils.flux = async (_c, corps) => { envoyes.push(corps as { texte: string }); return flux([evt({ type: 'resultat', proposition: 'PRO-1' }), evt({ type: 'fin', degrade: false })]) }
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    await s.envoyer('oui')
    expect(envoyes.map((e) => e.texte)).toEqual(['oui'])
    expect(d.appels.filter((a) => a.startsWith('POST'))).toEqual([])
  })

  it('l\'événement resultat devient un bloc du fil pendant le tour', async () => {
    const d = outilsDeTest()
    const enc = new TextEncoder()
    let flux_: ReadableStreamDefaultController<Uint8Array> | undefined
    d.outils.flux = async () => new Response(new ReadableStream<Uint8Array>({ start(c) { flux_ = c } }), { status: 200 })
    const s = creerSessionChat(enOutils(d.outils))
    await s.ouvrir()
    const p = s.envoyer('oui')
    await flushPromises()
    flux_?.enqueue(enc.encode(evt({ type: 'resultat', proposition: 'PRO-2' })))
    await flushPromises()
    expect(s.messages.value.at(-1)).toMatchObject({ role: 'assistant', blocs: [{ type: 'resultat', proposition: 'PRO-2' }] })
    flux_?.enqueue(enc.encode(evt({ type: 'fin', degrade: false })))
    flux_?.close()
    await p
  })

  it('« Oui, enregistrer » appelle confirmerModification avec le jeton, puis signale l\'objet enregistré (une seule fois)', async () => {
    const d = outilsDeTest({ conv: avecModification([prioriteEnAttente]) })
    const signales: string[] = []
    const appels: { chemin: string; corps: unknown }[] = []
    d.outils.ecrire = (async (chemin: string, _m: string, corps: unknown) => {
      appels.push({ chemin, corps })
      d.definir(avecModification([prioriteExecutee], [{ type: 'proposition', proposition: 'PRO-2' }]))
      return {}
    }) as never
    const s = creerSessionChat({ ...enOutils(d.outils), signaler: (o) => signales.push(o) })
    vi.stubGlobal('useChat', () => s)
    const w = mount(PanneauChat, { global: global(), attachTo: document.body })
    await flushPromises()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    expect(w.find('section.modification').exists()).toBe(true)
    expect(w.find('section.synthese').exists()).toBe(false)
    await w.find('section.modification button.principal').trigger('click')
    await flushPromises()
    expect(appels).toEqual([{ chemin: 'commandes/confirmerModification', corps: { conversation: ID, proposition: 'PRO-1', jeton: prioriteEnAttente.jeton } }])
    expect(signales).toEqual(['INI-007'])
    expect(w.find('section.modification').text()).toContain('Enregistrée')
    await s.recharger()
    expect(signales).toEqual(['INI-007'])
    w.unmount()
  })

  it('une conversation déjà enregistrée qu\'on ouvre ne relit rien', async () => {
    const d = outilsDeTest({ conv: avecModification([prioriteExecutee]) })
    const signales: string[] = []
    const s = creerSessionChat({ ...enOutils(d.outils), signaler: (o) => signales.push(o) })
    await s.ouvrir()
    await s.recharger()
    expect(signales).toEqual([])
  })

  it('un enregistrement partiel signale l\'objet ; un échec sans étape appliquée, non', async () => {
    const d = outilsDeTest({ conv: avecModification([]) })
    const signales: string[] = []
    const s = creerSessionChat({ ...enOutils(d.outils), signaler: (o) => signales.push(o) })
    await s.ouvrir()
    d.definir(avecModification([conflit]))
    await s.recharger()
    expect(signales).toEqual([])
    d.definir(avecModification([partielle]))
    await s.recharger()
    expect(signales).toEqual(['INI-006'])
  })

  it('une création confirmée signale les objets créés (la liste ouverte se relit), une seule fois ; une création partielle aussi', async () => {
    const d = outilsDeTest({ conv: conversation([], { propositions: [creationContexte] }) })
    const signales: string[] = []
    const s = creerSessionChat({ ...enOutils(d.outils), signaler: (o) => signales.push(o) })
    await s.ouvrir()
    d.definir(conversation([], { propositions: [creationExecutee] }))
    await s.recharger()
    await s.recharger()
    expect(signales).toEqual(['INI-123'])
    d.definir(conversation([], { propositions: [creationEchecPartiel] }))
    await s.recharger()
    expect(signales).toEqual(['INI-123', 'INI-123'])
  })

  it('le fil choisit la carte : création → CarteCreation (sans mode d\'édition), modification → CarteModification', async () => {
    const blocs = [{ type: 'proposition' as const, proposition: 'PRO-1' }, { type: 'resultat' as const, proposition: 'PRO-5' }]
    const d = outilsDeTest({ conv: conversation([{ role: 'assistant', date: '2026-11-30T10:00:00.000Z', texte: 'Voici.', outils: [], blocs, coupee: false }], { propositions: [creationContexte, creationExecutee] }) })
    const s = creerSessionChat(enOutils(d.outils))
    vi.stubGlobal('useChat', () => s)
    const w = mount(PanneauChat, { global: global(), attachTo: document.body })
    await flushPromises()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    expect(w.find('section.creation').exists()).toBe(true)
    expect(w.find('section.synthese').exists()).toBe(false)
    expect(w.find('[data-testid=resultat-saisie]').text()).toContain('C\'est créé : INI-123')
    w.unmount()
  })

  it('« Corriger » rend le focus à la saisie sans rien appeler ; la carte du résultat suit dans le fil', async () => {
    const d = outilsDeTest({ conv: avecModification([prioriteEnAttente, prioriteExecutee], [{ type: 'proposition', proposition: 'PRO-1' }, { type: 'resultat', proposition: 'PRO-2' }]) })
    const s = creerSessionChat(enOutils(d.outils))
    vi.stubGlobal('useChat', () => s)
    const w = mount(PanneauChat, { global: global(), attachTo: document.body })
    await flushPromises()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    expect(w.find('[data-testid="resultat-saisie"]').text()).toContain('C\'est enregistré pour INI-007')
    const appelsAvant = d.appels.length
    const corriger = w.findAll('section.modification button').find((b) => b.text() === 'Corriger')
    await corriger?.trigger('click')
    expect(document.activeElement).toBe(w.find('textarea').element)
    expect(d.appels).toHaveLength(appelsAvant)
    w.unmount()
  })

  it('un message du bandeau : le panneau montre « Contexte utilisé » au-dessus du fil', async () => {
    const d = outilsDeTest()
    const s = creerSessionChat(enOutils(d.outils))
    vi.stubGlobal('useChat', () => s)
    const w = mount(PanneauChat, { global: global(), attachTo: document.body })
    await flushPromises()
    await w.find('button.barre').trigger('click')
    await flushPromises()
    expect(w.find('[data-testid="bandeau-contexte"]').text()).toContain('Aucun objet ouvert')
    expect(w.find('#panneau-chat').classes()).toContain('panneau')
    w.unmount()
  })
})

describe('état du panneau : propre à l\'onglet', () => {
  it('deux onglets ont chacun leur stockage : l\'ouverture de l\'un ne s\'applique pas à l\'autre', () => {
    const a = new Map<string, string>(); const b = new Map<string, string>()
    const st = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } })
    ecrireEtatPanneau(st(a), { ouvert: true, conversation: ID })
    expect(lireEtatPanneau(st(b))).toEqual({ ouvert: false, conversation: null })
  })
})
