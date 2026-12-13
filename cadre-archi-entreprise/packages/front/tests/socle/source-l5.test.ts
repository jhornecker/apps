import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import CarteMasse from '~/components/chat/CarteMasse.vue'
import FichiersChat from '~/components/chat/FichiersChat.vue'
import FilChat from '~/components/chat/FilChat.vue'
import MessageChat from '~/components/chat/MessageChat.vue'
import SaisieChat from '~/components/chat/SaisieChat.vue'
import { creerI18n } from '~/i18n/options'
import { creerSessionChat, cleErreurChat, CODES_REFUS_SOURCE } from '~/utils/chat-session'
import { enOutils, type OutilsTransportChat } from './outils-chat'
import { lireEvenement, type ConversationVueApi, type MessageVueApi, type PropositionVueApi } from '~/utils/chat'
import * as f from './source-l5-fixtures'

// UX-E13-L5, front : la question directe (une phrase, des boutons, textes par clés), la carte de masse en mode source (résumé court, alerte de plafond,
// « quand même », détail replié), le téléchargement du fichier, « Déposer comme fichier », le tableau masqué. Données générées par le serveur.

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const modules = import.meta.glob(['~/components/socle/*.vue', '~/components/chat/*.vue'], { eager: true }) as Record<string, { default: object }>
const components = Object.fromEntries(Object.entries(modules).map(([chemin, m]) => [chemin.replace(/^.*\//, '').replace(/\.vue$/, ''), m.default]))
const global = () => ({ plugins: [creerI18n()], components, stubs })
const texte = (w: { text: () => string }): string => w.text().replace(/\s+/g, ' ').trim()

beforeEach(() => {
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => ({ logistique: 'Logistique' })[c] ?? c, charger: async () => undefined }))
  vi.stubGlobal('useApi', () => ({ lire: async () => ({ page: 1, pages: 1, total: 0, lignes: [] }) }))
})
afterEach(() => vi.unstubAllGlobals())

const blocQuestion: MessageVueApi = { role: 'assistant', date: '2026-12-08T10:00:01.000Z', texte: '', outils: [], blocs: [{ type: 'question_tableau', lecture: 'TAB-1', question: 'QST-1' }], coupee: false }
const avecQuestion = (conv: ConversationVueApi, question = 'QST-1'): ConversationVueApi => ({
  ...conv, messages: [...conv.messages, { ...blocQuestion, blocs: [{ type: 'question_tableau', lecture: 'TAB-1', question }] }],
})

const monterFil = (conv: ConversationVueApi) => {
  const session = {
    courante: ref(conv), messages: ref(conv.messages), enCours: ref(false), outil: ref(null), chargement: ref(false), ouvert: ref(true), vue: ref('conversation'),
    degrade: ref(false), occupees: ref<string[]>([]), repondre: vi.fn(), repondreQuestion: vi.fn(), confirmer: vi.fn(), confirmerMasse: vi.fn(), reprendreMasse: vi.fn(), arreterMasse: vi.fn(),
  }
  vi.stubGlobal('useChat', () => session)
  return { w: mount(FilChat, { props: { nonConfigure: false }, global: global(), attachTo: document.body }), session }
}

describe('flux et session', () => {
  it('lit l\'événement question_tableau, ignore une forme inattendue', () => {
    expect(lireEvenement({ type: 'question_tableau', lecture: 'TAB-1', question: 'QST-1' })).toEqual({ type: 'question_tableau', lecture: 'TAB-1', question: 'QST-1' })
    expect(lireEvenement({ type: 'question_tableau', lecture: 'TAB-1' })).toBeUndefined()
  })
  it('chaque refus de source a son texte, avec ses nombres', () => {
    for (const c of CODES_REFUS_SOURCE) expect(cleErreurChat(c)).toBe(`chat.question.refus_source.${c}`)
    for (const c of f.REFUS_EMIS) expect(CODES_REFUS_SOURCE).toContain(c)
  })
  it('la réponse à une question part en reponseQuestion, jamais en reponse', async () => {
    const corps: unknown[] = []
    const outils: OutilsTransportChat = {
      lire: async <T,>() => f.conversationChat as unknown as T,
      ecrire: async <T,>() => ({ id: f.conversationChat.id }) as T,
      flux: async (_c, b) => { corps.push(b); return new Response('event: fin\ndata: {"type":"fin","degrade":false}\n\n') },
      pause: async () => undefined,
    }
    const s = creerSessionChat(enOutils(outils))
    await s.choisir(f.conversationChat.id)
    s.etat.value = { actif: true, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } }
    await s.repondreQuestion({ lecture: 'TAB-1', question: 'QST-1', choix: 'euros' }, 'Euros')
    expect(corps[0]).toMatchObject({ texte: 'Euros', reponseQuestion: { lecture: 'TAB-1', question: 'QST-1', choix: 'euros' } })
    expect(corps[0]).not.toHaveProperty('reponse')
  })
})

describe('question directe', () => {
  it('une phrase et des boutons par clés de traduction ; un clic envoie la clé choisie', async () => {
    const { w, session } = monterFil(avecQuestion(f.conversationChat))
    expect(texte(w)).toContain('La colonne « Montant » est-elle en euros ou en milliers d\'euros ?')
    const boutons = w.findAll('.choix button').map((b) => b.text())
    expect(boutons).toEqual(['Euros', 'Milliers d\'euros', 'Ne pas utiliser cette colonne'])
    await w.findAll('.choix button')[1]?.trigger('click')
    expect(session.repondreQuestion).toHaveBeenCalledWith({ lecture: 'TAB-1', question: 'QST-1', choix: 'milliers_euros' }, 'Milliers d\'euros')
    w.unmount()
  })
  it('une question réglée montre le choix retenu, boutons figés', () => {
    const conv = avecQuestion(f.conversationChat)
    const reglee = { ...conv, questions: conv.questions.map((q) => ({ ...q, reponse: 'euros' })) }
    const { w } = monterFil(reglee)
    expect(w.findAll('.choix button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(w.find('button.retenu').text()).toBe('Euros')
    w.unmount()
  })
  it('une question de ligne dit le type des lignes servi ; « ligne N » est un libellé, jamais la clé brute', () => {
    const ambigu = monterFil(avecQuestion(f.conversationChat, 'QST-2'))
    expect(texte(ambigu.w)).toContain('Ligne 37 « Passerelle API » : quel objet de type initiative ?')
    expect(ambigu.w.findAll('.choix button').map((b) => b.text())).toEqual(['INI-021 Passerelle API', 'INI-034 Passerelle API v2', 'Ignorer la ligne'])
    ambigu.w.unmount()
    const double = monterFil(avecQuestion(f.conversationChat, 'QST-3'))
    expect(texte(double.w)).toContain('« Facturation électronique » (initiative) figure deux fois dans le tableau.')
    const boutons = double.w.findAll('.choix button').map((b) => b.text())
    expect(boutons).toEqual(['Garder la ligne 58', 'Garder la ligne 143', 'Ignorer la ligne'])
    expect(boutons.join(' ')).not.toMatch(/ligne_\d+/)
    double.w.unmount()
  })
  it('une question réglée porte la pastille « Réglée »', () => {
    const conv = avecQuestion(f.conversationChat)
    const sans = monterFil(conv)
    expect(sans.w.find('.question .pill').exists()).toBe(false)
    sans.w.unmount()
    const { w } = monterFil({ ...conv, questions: conv.questions.map((q) => ({ ...q, reponse: 'euros' })) })
    expect(w.find('.question .pill').text()).toBe('Réglée')
    w.unmount()
  })
  it('un en-tête qui ressemble à du HTML reste du texte', () => {
    const conv = avecQuestion(f.conversationChat)
    const piege = { ...conv, questions: conv.questions.map((q) => ({ ...q, entete: '<img src=x onerror=alert(1)>' })) }
    const { w } = monterFil(piege)
    expect(w.find('img').exists()).toBe(false)
    expect(texte(w)).toContain('<img src=x onerror=alert(1)>')
    w.unmount()
  })
})

const carte = (p: PropositionVueApi, conversation: string) => mount(CarteMasse, { props: { proposition: p, conversation, occupe: false }, global: global() })
const fichier = f.conversationFichier.propositions[0] as PropositionVueApi
const chat = f.conversationChat.propositions[0] as PropositionVueApi
const ALERTE = { code: 'plafond_p1_depasse_masse', parametres: { portefeuille: 'logistique', plafond: 6, nombre: 8, ajoutees: 3 } }

describe('carte de masse depuis une source', () => {
  it('dit les comptes en une phrase servie, sans segment ni consigne, et propose le fichier avec son nombre de lignes', () => {
    const w = carte(fichier, f.conversationFichier.id)
    const t = texte(w)
    expect(t).toContain('6 lignes lues : 2 à appliquer, 1 à arbitrer dans le fichier, 0 non modifiables, 1 sans objet dans Cadre, 1 ignorée, 1 inchangée.')
    expect(w.find('.segment').exists()).toBe(false)
    expect(w.find('.consigne').exists()).toBe(false)
    const lien = w.find('a.telecharger')
    expect(lien.text()).toBe('Télécharger le fichier à modifier (2 lignes)')
    expect(lien.attributes('href')).toBe(`/api/chat/conversations/${f.conversationFichier.id}/propositions/${fichier.id}/arbitrage.xlsx`)
    expect(lien.attributes('download')).toBeDefined()
  })
  it('sans geste servi, aucun lien ; le « oui » dit les lignes que le serveur écrit', () => {
    const w = carte(chat, f.conversationChat.id)
    expect(w.find('a.telecharger').exists()).toBe(false)
    expect(w.text()).toContain('Oui, appliquer les 2 lignes')
  })
  it('l\'alerte de plafond vient avant le « oui », qui devient « quand même »', () => {
    const w = carte({ ...fichier, masse: { ...(fichier.masse as NonNullable<PropositionVueApi['masse']>), alertes: [ALERTE] } }, f.conversationFichier.id)
    const html = w.html()
    expect(html.indexOf('class="alertes"')).toBeGreaterThan(-1)
    expect(html.indexOf('class="alertes"')).toBeLessThan(html.indexOf('Oui, appliquer'))
    expect(texte(w)).toContain('Oui, appliquer les 2 lignes quand même')
  })
  it('le détail est replié quand le serveur sert `resume`, et dit les colonnes', () => {
    const m = fichier.masse as NonNullable<PropositionVueApi['masse']>
    const w = carte({ ...fichier, masse: { ...m, affichage: 'resume' } }, f.conversationFichier.id)
    const d = w.find('details.detail')
    expect(d.exists()).toBe(true)
    expect(d.attributes('open')).toBeUndefined()
    expect(d.text()).toContain('1 colonne utilisée')
    expect(d.text()).toContain('Feuille « Projets » du fichier « suivi.xlsx »')
  })
  it('dit l\'association « en-tête → champ » servie, dans le résumé et dans le détail, et les lignes ignorées', () => {
    const w = carte(fichier, f.conversationFichier.id)
    expect(w.find('.associations').text()).toBe('Colonnes lues : Montant → Run annuel')
    const detail = w.findComponent({ name: 'SourceDetail' })
    expect(detail.find('ul.associations').text()).toBe('Montant → Run annuel')
    expect(detail.text()).toContain('1 ligne ignorée à votre demande')
  })
  it('« colonnes non envoyées à l\'assistant » dans le détail quand une colonne n\'est pas utilisée', () => {
    const m = fichier.masse as NonNullable<PropositionVueApi['masse']>
    const o = m.origine as Extract<typeof m.origine, { genre: 'source' }>
    const colonnes = [...o.source.colonnes, { rang: 3, entete: 'Commentaire', role: 'ignoree' as const, champ: null, etat: 'refusee' as const, raison: 'sans_champ' as const, unite: null, format: null }]
    const w = carte({ ...fichier, masse: { ...m, origine: { ...o, source: { ...o.source, colonnes } } } }, f.conversationFichier.id)
    expect(texte(w)).toContain('1 colonne non utilisée, non envoyée à l\'assistant')
    expect(texte(w)).toContain('« Commentaire » ne correspond à rien dans Cadre.')
  })
  it('aucune ligne à arbitrer, aucun libellé caché ne sort dans la carte', () => {
    expect(carte(fichier, f.conversationFichier.id).html()).not.toMatch(/Passerelle-confidentielle|valeur-brute-secrete|Titre-candidat/)
  })
})

describe('saisie et fichiers', () => {
  it('au-delà de la limite : « Déposer comme fichier » (collage.txt), l\'envoi est bloqué', async () => {
    const long = 'a\tb\n'.repeat(1500)
    const w = mount(SaisieChat, { props: { modelValue: long, desactive: false, occupe: false, max: 4000, peutDeposer: true }, global: global() })
    expect(w.find('button[type=submit]').attributes('disabled')).toBeDefined()
    await w.find('button.deposer').trigger('click')
    const fic = w.emitted('deposer')?.[0]?.[0] as File
    expect(fic.name).toBe('collage.txt')
    expect(await fic.text()).toBe(long)
    expect(w.emitted('update:modelValue')?.[0]).toEqual([''])
  })
  it('sous la limite : aucun bouton ; sans droit de dépôt : aucun bouton', () => {
    expect(mount(SaisieChat, { props: { modelValue: 'ok', desactive: false, occupe: false, max: 4000, peutDeposer: true }, global: global() }).find('button.deposer').exists()).toBe(false)
    expect(mount(SaisieChat, { props: { modelValue: 'a'.repeat(4001), desactive: false, occupe: false, max: 4000, peutDeposer: false }, global: global() }).find('button.deposer').exists()).toBe(false)
  })
  it('un message au tableau masqué le dit ; FichiersChat accepte csv', async () => {
    const m = f.conversationFichier.messages[0] as MessageVueApi
    expect(mount(MessageChat, { props: { message: m }, global: global() }).text()).toContain('Tableau lu par Cadre, non transmis à l\'assistant.')
    const w = mount(FichiersChat, { props: { fichiers: [], occupe: false, max: 3 }, global: global() })
    await w.find('button.bascule').trigger('click')
    await flushPromises()
    expect(w.find('input[type=file]').attributes('accept')).toContain('.csv')
  })
})
