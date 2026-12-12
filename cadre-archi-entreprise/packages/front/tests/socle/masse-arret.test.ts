import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import BilanMasse from '~/components/chat/BilanMasse.vue'
import CarteMasse from '~/components/chat/CarteMasse.vue'
import FilChat from '~/components/chat/FilChat.vue'
import PanneauChat from '~/components/chat/PanneauChat.vue'
import ResultatSaisie from '~/components/chat/ResultatSaisie.vue'
import { creerI18n } from '~/i18n/options'
import { lireEvenement, type ConversationVueApi, type PropositionVueApi } from '~/utils/chat'
import { cleErreurChat, codeDeErreurFetch, codeDeReponse, creerSessionChat } from '~/utils/chat-session'
import { enOutils, type OutilsTransportChat } from './outils-chat'
import { cleEtatMasse, estArretee, estInterrompue, phaseMasse, texteResultatMasse } from '~/utils/masse'
import * as f from './masse-fixtures'

// UX-E13-L4, corrections de l'audit : message « trop de lignes » avec ses nombres, non appliquées servies, délai dépassé dit comme tel, « Arrêter »,
// état « Arrêtée », « Reprendre » servi (`gestes.reprendre`) y compris pour une application orpheline. Données : fixtures générées par le serveur.

const ID = 'CNV-0123456789ab'
const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const modules = import.meta.glob(['~/components/socle/*.vue', '~/components/chat/*.vue'], { eager: true }) as Record<string, { default: object }>
const components = Object.fromEntries(Object.entries(modules).map(([chemin, m]) => [chemin.replace(/^.*\//, '').replace(/\.vue$/, ''), m.default]))
const global = () => ({ plugins: [creerI18n()], components, stubs })
const texte = (w: { text: () => string }): string => w.text().replace(/[\s\u00a0\u202f]+/g, ' ').trim()
const bouton = (w: Pick<VueWrapper, 'findAll'>, libelle: string) => w.findAll('button').find((b) => b.text() === libelle)

beforeEach(() => {
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => c, charger: async () => undefined }))
  vi.stubGlobal('useApi', () => ({ lire: async () => ({ page: 1, pages: 1, total: 0, lignes: [] }) }))
})
afterEach(() => vi.unstubAllGlobals())

const carte = (proposition: PropositionVueApi, occupe = false) =>
  mount(CarteMasse, { props: { proposition, conversation: ID, occupe }, global: global(), attachTo: document.body })

const evt = (e: object): string => `event: x\ndata: ${JSON.stringify(e)}\n\n`
const flux = (morceaux: string[]): Response => {
  const enc = new TextEncoder()
  return new Response(new ReadableStream<Uint8Array>({ start(c) { for (const m of morceaux) c.enqueue(enc.encode(m)); c.close() } }), { status: 200, headers: { 'content-type': 'text/event-stream' } })
}
const conv = (...propositions: PropositionVueApi[]): ConversationVueApi => ({ ...f.conversationMasse, id: ID, propositions })
const ETAT = { actif: true, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } }
const outils = (lecture: () => ConversationVueApi, surcharge: Partial<OutilsTransportChat> = {}) => {
  const appels: string[] = []
  const corps: unknown[] = []
  const o: OutilsTransportChat = {
    lire: (async (chemin: string) => {
      appels.push(chemin)
      if (chemin === 'chat/etat') return ETAT
      if (chemin === 'chat/conversations') return []
      return lecture()
    }) as never,
    ecrire: (async (chemin: string, _m: string, c: unknown) => { appels.push(`POST ${chemin}`); corps.push(c); return {} }) as never,
    flux: async () => { throw new Error('non prévu') },
    pause: async () => undefined,
    ...surcharge,
  }
  return { o, appels, corps }
}

describe('point 1 : « trop de lignes » avec les nombres du serveur', () => {
  it('l\'événement `erreur` garde ses paramètres (textes et nombres seulement)', () => {
    expect(lireEvenement({ type: 'erreur', code: 'segment_trop_grand', parametres: { nombre: 340, plafond: 300, piege: { a: 1 }, vide: null } }))
      .toEqual({ type: 'erreur', code: 'segment_trop_grand', parametres: { nombre: 340, plafond: 300 } })
    expect(lireEvenement({ type: 'erreur', code: 'plafond_atteint' })).toEqual({ type: 'erreur', code: 'plafond_atteint' })
    expect(lireEvenement({ type: 'erreur', code: 'x', parametres: [1, 2] })).toEqual({ type: 'erreur', code: 'x' })
  })

  it('le code est connu : sa clé n\'est plus « inconnue »', () => {
    expect(cleErreurChat('segment_trop_grand')).toBe('chat.erreur.segment_trop_grand')
    expect(cleErreurChat('masse_arretee')).toBe('chat.erreur.masse_arretee')
  })

  it('la session retient les paramètres du code qu\'ils accompagnent, et seulement lui', async () => {
    const { o } = outils(() => conv())
    o.flux = async () => flux([evt({ type: 'erreur', code: 'segment_trop_grand', parametres: { nombre: 340, plafond: 300 } }), evt({ type: 'fin', degrade: false })])
    const s = creerSessionChat(enOutils(o))
    await s.ouvrir()
    await s.envoyer('Tout en P2')
    expect(s.erreur.value).toBe('segment_trop_grand')
    expect(s.parametresErreur.value).toEqual({ nombre: 340, plafond: 300 })
    o.flux = async () => flux([evt({ type: 'erreur', code: 'plafond_atteint' }), evt({ type: 'fin', degrade: false })])
    await s.envoyer('Encore')
    expect(s.erreur.value).toBe('plafond_atteint')
    expect(s.parametresErreur.value).toEqual({})
  })

  it('le panneau dit « Ce segment compte 1 340 lignes, au-delà de 300 : affinez le filtre. »', async () => {
    const { o } = outils(() => conv())
    o.flux = async () => flux([evt({ type: 'erreur', code: 'segment_trop_grand', parametres: { nombre: 1340, plafond: 300 } }), evt({ type: 'fin', degrade: false })])
    const s = creerSessionChat(enOutils(o))
    vi.stubGlobal('useChat', () => s)
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    await s.ouvrir()
    await s.envoyer('Tout en P2')
    const w = mount(PanneauChat, { global: global(), attachTo: document.body })
    await flushPromises()
    const alerte = w.find('p.erreur[role=alert]')
    expect(texte(alerte)).toContain('Ce segment compte')
    expect(texte(alerte)).toMatch(/Ce segment compte 1.340 lignes, au-delà de 300 : affinez le filtre\./)
    expect(texte(alerte)).not.toContain('{')
    w.unmount()
  })
})

describe('point 2 : les non appliquées sont celles du serveur', () => {
  it('le texte du résultat affiche `bilan.nonAppliquees`, sans somme faite ici', () => {
    const p = f.executee
    if (p.masse?.bilan == null) throw new Error('bilan absent')
    // Un total volontairement différent de conflits + échecs + non tentées : le front doit afficher celui du serveur.
    const masse = { ...p.masse, bilan: { ...p.masse.bilan, nonAppliquees: 7 } }
    const fmt = { t: (c: string, v?: Record<string, unknown>) => `${c}:${JSON.stringify(v)}`, n: (v: number) => String(v), te: () => true, d: () => '', portefeuille: (c: string) => c }
    expect(texteResultatMasse(masse, fmt as never)).toContain('"nonAppliquees":"7"')
    expect(texteResultatMasse({ ...masse, bilan: { ...masse.bilan, nonAppliquees: 0 } }, fmt as never)).toContain('"nonAppliquees":"0"')
  })

  it('le résultat du fil dit « 1 non appliquées » (nombre servi)', () => {
    const w = mount(ResultatSaisie, { props: { proposition: f.executee }, global: global() })
    expect(texte(w)).toContain('Terminé : 8 modifiées, 2 inchangées, 1 non appliquées.')
    w.unmount()
  })
})

describe('point 3 : un délai dépassé se dit comme tel', () => {
  it('une erreur de requête ou une réponse sans corps lisible', async () => {
    expect(codeDeErreurFetch({ name: 'FetchError', cause: Object.assign(new Error('x'), { name: 'TimeoutError' }) })).toBe('api_delai')
    expect(codeDeErreurFetch(Object.assign(new Error('x'), { name: 'TimeoutError' }))).toBe('api_delai')
    expect(codeDeErreurFetch({ statusCode: 504, data: 'Gateway Timeout' })).toBe('api_delai')
    expect(codeDeErreurFetch({ statusCode: 504, data: { erreur: { code: 'api_delai' } } })).toBe('api_delai')
    expect(codeDeErreurFetch({ statusCode: 502 })).toBe('api_indisponible')
    expect(codeDeErreurFetch(new Error('autre chose'))).toBe('erreur_interne')
    expect(await codeDeReponse(new Response('<html>', { status: 504 }))).toBe('api_delai')
  })

  it('la relecture de la conversation qui dépasse le délai dit « trop de temps », pas « erreur interne »', async () => {
    let lecture = (): ConversationVueApi => conv()
    const { o } = outils(() => lecture())
    const s = creerSessionChat(enOutils(o))
    await s.choisir(ID)
    lecture = () => { throw Object.assign(new Error('x'), { statusCode: 504, data: { erreur: { code: 'api_delai' } } }) }
    await s.recharger()
    expect(s.erreur.value).toBe('api_delai')
    const { t } = creerI18n().global
    expect(t(cleErreurChat('api_delai'))).toBe('Le serveur met trop de temps à répondre. Réessayez dans un instant.')
  })

  it('une commande dont le délai est dépassé (« Reprendre », « Arrêter ») dit aussi « trop de temps »', async () => {
    const { o } = outils(() => conv(f.arretee), { ecrire: (async () => { throw Object.assign(new Error('x'), { statusCode: 504, data: { erreur: { code: 'api_delai' } } }) }) as never })
    const s = creerSessionChat(enOutils(o))
    await s.choisir(ID)
    await s.reprendreMasse('PRO-6')
    expect(s.erreur.value).toBe('api_delai')
  })
})

describe('point 4 : « Arrêter » est un geste servi', () => {
  it('application en cours : « Arrêter » seulement si `gestes.arreter`, et il émet', async () => {
    expect(f.enCours.masse?.gestes).toEqual({ arreter: true, reprendre: false, telecharger: false })
    const w = carte(f.enCours)
    expect(bouton(w, 'Arrêter')).toBeDefined()
    expect(bouton(w, 'Reprendre')).toBeUndefined()
    await bouton(w, 'Arrêter')?.trigger('click')
    expect(w.emitted('arreter')).toHaveLength(1)
    w.unmount()
  })

  it('le bouton suit le geste servi, pas l\'état : `gestes.arreter` faux, pas de bouton, même en cours', () => {
    if (f.enCours.masse === null) throw new Error('masse absente')
    const sans = { ...f.enCours, masse: { ...f.enCours.masse, gestes: { arreter: false, reprendre: false, telecharger: false } } }
    const w = carte(sans)
    expect(bouton(w, 'Arrêter')).toBeUndefined()
    w.unmount()
  })

  it('arrêt demandé : le texte « Arrêt demandé » remplace le bouton', () => {
    const w = carte(f.arretDemandee)
    expect(f.arretDemandee.masse?.gestes.arreter).toBe(false)
    expect(bouton(w, 'Arrêter')).toBeUndefined()
    expect(w.find('.arret-demande').text()).toBe('Arrêt demandé : l\'application s\'arrête à la fin du paquet en cours.')
    expect(w.find('.arret-demande').attributes('role')).toBe('status')
    w.unmount()
  })

  it('« Arrêter » est inactif pendant l\'appel', () => {
    const w = carte(f.enCours, true)
    expect(bouton(w, 'Arrêter')?.attributes('disabled')).toBeDefined()
    w.unmount()
  })

  it('le fil appelle arreterMasse avec l\'ID de la proposition', async () => {
    const courante = conv({ ...f.enCours, id: 'PRO-1' })
    const session = {
      courante: ref(courante), messages: ref(courante.messages), enCours: ref(false), outil: ref(null), chargement: ref(false), ouvert: ref(true), vue: ref('conversation'),
      degrade: ref(false), occupees: ref<string[]>([]), repondre: vi.fn(), confirmer: vi.fn(), confirmerModification: vi.fn(), confirmerMasse: vi.fn(), reprendreMasse: vi.fn(), arreterMasse: vi.fn(), annulerProposition: vi.fn(),
    }
    vi.stubGlobal('useChat', () => session)
    const w = mount(FilChat, { props: { nonConfigure: false }, global: global(), attachTo: document.body })
    await flushPromises()
    await bouton(w, 'Arrêter')?.trigger('click')
    expect(session.arreterMasse).toHaveBeenCalledWith('PRO-1')
    w.unmount()
  })

  it('la session appelle la commande arreterMasse avec la conversation et la proposition, puis relit', async () => {
    const { o, appels, corps } = outils(() => conv(f.enCours))
    const s = creerSessionChat(enOutils(o))
    await s.choisir(ID)
    expect(await s.arreterMasse('PRO-6')).toBe(true)
    expect(appels).toContain('POST commandes/arreterMasse')
    expect(corps).toEqual([{ conversation: ID, proposition: 'PRO-6' }])
  })
})

describe('point 5 : l\'application arrêtée', () => {
  it('statut echec et masse_arretee : phase « interrompue » (reprise possible), état « Arrêtée »', () => {
    expect(f.arretee.statut).toBe('echec')
    expect(f.arretee.erreur?.code).toBe('masse_arretee')
    expect(estArretee(f.arretee)).toBe(true)
    expect(estInterrompue(f.arretee)).toBe(false)
    expect(estArretee(f.interrompue)).toBe(false)
    expect(phaseMasse(f.arretee)).toBe('interrompue')
    expect(cleEtatMasse(f.arretee)).toBe('chat.masse.etat.arretee')
    expect(cleEtatMasse(f.interrompue)).toBe('chat.masse.etat.interrompue')
    expect(estArretee({ ...f.arretee, erreur: { code: 'autre' } })).toBe(false)
  })

  it('la carte dit « Arrêtée », « Application arrêtée après 100 lignes », propose « Reprendre » et plus « Arrêter »', async () => {
    const w = carte(f.arretee)
    expect(w.find('.etat').text()).toBe('Arrêtée')
    expect(w.find('.interrompue p').text()).toBe('Application arrêtée après 100 lignes. Les lignes enregistrées le restent.')
    expect(w.find('.interrompue p').attributes('role')).toBe('alert')
    expect(bouton(w, 'Arrêter')).toBeUndefined()
    await bouton(w, 'Reprendre')?.trigger('click')
    expect(w.emitted('reprendre')).toHaveLength(1)
    w.unmount()
  })

  it('le résultat du fil renvoie à la carte avec le texte « arrêtée »', () => {
    const w = mount(ResultatSaisie, { props: { proposition: f.arretee }, global: global() })
    expect(texte(w)).toBe('Application arrêtée : voir le détail sur la carte.')
    w.unmount()
  })
})

describe('point 6 : « Reprendre » si et seulement si `gestes.reprendre` (servi)', () => {
  it('interrompue, arrêtée, orpheline : le serveur dit vrai, le bouton est là', () => {
    for (const p of [f.interrompue, f.arretee, f.orpheline]) {
      expect(p.masse?.gestes.reprendre).toBe(true)
      const w = carte(p)
      expect(bouton(w, 'Reprendre')).toBeDefined()
      w.unmount()
    }
  })

  it('application orpheline : état « Application… », message dit, « Reprendre » émet, pas d\'« Arrêter »', async () => {
    const w = carte(f.orpheline)
    expect(f.orpheline.masse?.gestes).toEqual({ arreter: false, reprendre: true, telecharger: false })
    expect(bouton(w, 'Arrêter')).toBeUndefined()
    expect(w.find('.etat').text()).toBe('Application…')
    expect(w.find('.orpheline').text()).toContain('ne progresse plus depuis plusieurs minutes')
    await bouton(w, 'Reprendre')?.trigger('click')
    expect(w.emitted('reprendre')).toHaveLength(1)
    w.unmount()
  })

  it('en cours récente, exécutée, en attente : pas de « Reprendre » ; le front ne mesure aucun délai', () => {
    for (const p of [f.enCours, f.arretDemandee, f.executee, f.enAttente]) {
      expect(p.masse?.gestes.reprendre).toBe(false)
      const w = carte(p)
      expect(bouton(w, 'Reprendre')).toBeUndefined()
      w.unmount()
    }
  })

  it('le bouton suit le geste, pas l\'erreur : une application interrompue dont la reprise a expiré (`gestes.reprendre` faux) n\'a pas de bouton', () => {
    if (f.interrompue.masse === null) throw new Error('masse absente')
    const w = carte({ ...f.interrompue, masse: { ...f.interrompue.masse, gestes: { arreter: false, reprendre: false, telecharger: false } } })
    expect(w.find('.interrompue p').exists()).toBe(true)
    expect(bouton(w, 'Reprendre')).toBeUndefined()
    w.unmount()
  })

  it('« Reprendre » est inactif pendant l\'appel (orpheline)', () => {
    const w = carte(f.orpheline, true)
    expect(bouton(w, 'Reprendre')?.attributes('disabled')).toBeDefined()
    w.unmount()
  })

  it('tant que la masse est en cours, la conversation est relue (intervalle existant) : l\'orpheline devient reprenable à la relecture, sans minuteur du front', async () => {
    const etats = [f.enCours, f.enCours, f.orpheline]
    let i = 0
    const pauses: number[] = []
    const { o } = outils(() => conv(etats[Math.min(i++, etats.length - 1)] as PropositionVueApi), { pause: async (ms: number) => { pauses.push(ms) } })
    const s = creerSessionChat(enOutils(o))
    await s.choisir(ID)
    expect(s.courante.value?.propositions[0]?.masse?.gestes.reprendre).toBe(false)
    await vi.waitFor(() => expect(s.courante.value?.propositions[0]?.masse?.gestes.reprendre).toBe(true))
    expect(pauses.every((ms) => ms === 2000)).toBe(true)
    expect(pauses.length).toBeGreaterThanOrEqual(2)
  })
})

describe('BilanMasse : les gestes viennent du serveur', () => {
  it('sans masse, rien n\'est rendu', () => {
    const w = mount(BilanMasse, { props: { proposition: { ...f.annulee, masse: null }, occupe: false }, global: global() })
    expect(w.find('.bilan-masse').exists()).toBe(false)
    w.unmount()
  })
})
