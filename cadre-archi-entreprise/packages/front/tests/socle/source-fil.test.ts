import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import CarteQuestion from '~/components/chat/CarteQuestion.vue'
import CarteSynthese from '~/components/chat/CarteSynthese.vue'
import CarteModification from '~/components/chat/CarteModification.vue'
import FilChat from '~/components/chat/FilChat.vue'
import MessageChat from '~/components/chat/MessageChat.vue'
import SourceEntete from '~/components/chat/SourceEntete.vue'
import Chargement from '~/components/socle/Chargement.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Markdown from '~/components/socle/Markdown.vue'
import TexteAvecIds from '~/components/socle/TexteAvecIds.vue'
import { creerI18n } from '~/i18n/options'
import chat from '~/locales/fr/chat.json'
import type { ConversationVueApi, SourceSaisieApi } from '~/utils/chat'
import * as f from './source-l3-fixtures'

// UX-E13-L3 (corrections d'audit) : le fil rend « une question directe ou un fichier » : la question avant la carte, l'extrait cité, les choix
// groupés, le geste vers la Qualification, le compte lu, la contradiction qui masque « Oui », la ligne qui remplace une valeur.

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const global = () => ({ plugins: [creerI18n()], components: { CarteQuestion, CarteSynthese, IdLink, EtatVide, Chargement, MessageChat, Markdown, TexteAvecIds }, stubs })
const sourceDe = (p: typeof f.document): SourceSaisieApi => {
  const source = p.modification?.source
  if (source === null || source === undefined) throw new Error('fixture sans source')
  return source
}
const texte = (w: { text: () => string }): string => w.text().replace(/\s+/g, ' ')

const monterFil = (conv: ConversationVueApi, enCours = false) => {
  const session = {
    courante: ref(conv), messages: ref(conv.messages), enCours: ref(enCours), outil: ref(null), chargement: ref(false), ouvert: ref(true), vue: ref('conversation'),
    degrade: ref(false), occupees: ref<string[]>([]), repondre: vi.fn(), confirmer: vi.fn(), confirmerModification: vi.fn(), annulerProposition: vi.fn(),
  }
  vi.stubGlobal('useChat', () => session)
  return mount(FilChat, { props: { nonConfigure: false }, global: global(), attachTo: document.body })
}

beforeEach(() => vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => c, charger: async () => undefined })))
afterEach(() => vi.unstubAllGlobals())

describe('fil : la question arrive seule, avant la carte', () => {
  it('précision : la question (extrait cité, deux groupes de choix) précède la carte, et la carte ne vient qu\'après la réponse', async () => {
    const w = monterFil({ ...f.conversationPrecision, messages: f.conversationPrecision.messages.slice(0, 2) })
    await flushPromises()
    expect(w.find('section.question').exists()).toBe(true)
    expect(w.find('section.modification').exists()).toBe(false)
    expect(w.find('.cite .ex').text()).toBe('« Budget de 300 k€ pour l\'entrepôt »')
    expect(w.find('.cite .rep').exists()).toBe(false)
    const groupes = w.findAll('.groupe')
    expect(groupes.map((g) => g.find('.libelle').text())).toEqual(['capex (investissement)', 'opex (fonctionnement)'])
    expect(groupes.map((g) => g.findAll('button').map((b) => b.text()))).toEqual([['Capex · interne', 'Capex · externe'], ['Opex · interne', 'Opex · externe']])
    w.unmount()
  })

  it('précision, conversation complète : question, réponse, puis la carte complète « précisé par vous »', async () => {
    const w = monterFil(f.conversationPrecision)
    await flushPromises()
    const ordre = [...w.element.querySelectorAll('section.question, section.modification')].map((e) => e.className.split(' ')[0])
    expect(ordre).toEqual(['question', 'modification'])
    expect(texte(w)).toContain('précisé par vous')
    expect(w.find('section.question').classes()).toContain('repondue')
    expect(w.findAll('section.question button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    w.unmount()
  })

  it('un clic sur un choix envoie le libellé du choix', async () => {
    const w = monterFil({ ...f.conversationPrecision, messages: f.conversationPrecision.messages.slice(0, 2) })
    await flushPromises()
    await w.findAll('.groupe button')[1]?.trigger('click')
    expect(w.emitted('envoyer')).toEqual([['Capex · externe']])
    w.unmount()
  })

  it('contradiction : la question d\'abord (sans extrait ni groupe), la carte ensuite, sans contradiction restante', async () => {
    const w = monterFil({ ...f.conversationContradiction, messages: f.conversationContradiction.messages.slice(0, 2) })
    await flushPromises()
    expect(w.find('section.modification').exists()).toBe(false)
    expect(w.find('.cite').exists()).toBe(false)
    expect(w.findAll('.groupe')).toHaveLength(1)
    expect(w.find('.groupe .libelle').exists()).toBe(false)
    expect(w.findAll('.groupe button').map((b) => b.text())).toEqual(['Le démarrage est prévu au deuxième trimestre 2028. (paragraphe 5)', 'Le démarrage est repoussé au quatrième trimestre 2028. (paragraphe 9)', 'Aucune des deux'])
    w.unmount()
    const complet = monterFil(f.conversationContradiction)
    await flushPromises()
    expect(complet.find('section.modification').exists()).toBe(true)
    expect(texte(complet)).not.toContain('Contradiction dans la source')
    expect(texte(complet)).toContain('11 paragraphes lus')
    complet.unmount()
  })
})

describe('fil : le geste vers la Qualification', () => {
  it('un bloc action rend un lien « Ouvrir l\'onglet Qualification » vers la fiche', async () => {
    const base = f.conversationContradiction
    const conv: ConversationVueApi = { ...base, messages: [{ role: 'assistant', date: '2026-11-29T10:00:00.000Z', texte: 'La Qualification est vide.', outils: [], blocs: [f.blocActionQualification], coupee: false }] }
    const w = monterFil(conv)
    await flushPromises()
    const lien = w.find('a.geste')
    expect(lien.text()).toBe('Ouvrir l\'onglet Qualification')
    expect(lien.attributes('href')).toBe('/fiches/INI-008?onglet=qualification')
    w.unmount()
  })

  it('chaque code de geste émis par le serveur a son texte', () => {
    const textes = (chat as unknown as { action: Record<string, string> }).action
    for (const code of f.ACTIONS_EMISES) expect(textes[code], code).toBeTruthy()
  })
})

describe('carte : compte lu, contradiction, ligne qui remplace', () => {
  const monter = (proposition: typeof f.document) => mount(CarteModification, { props: { proposition, occupe: false }, global: global(), attachTo: document.body })

  it('« Source : … » dit ce qui a été lu, selon le genre ; rien si 0', () => {
    const lus = (p: typeof f.document): string => { const w = mount(SourceEntete, { props: { source: sourceDe(p) }, global: global() }); return texte(w) }
    expect(lus(f.document)).toContain('8 paragraphes lus')
    expect(lus(f.qualification)).toContain('10 réponses lues, dont 1 non validée')
    expect(lus(f.texteColle)).toContain('1 paragraphe lu')
    const pptx = { ...sourceDe(f.document), nom: 'Comité.pptx' }
    expect(texte(mount(SourceEntete, { props: { source: pptx }, global: global() }))).toContain('8 diapositives lues')
    expect(texte(mount(SourceEntete, { props: { source: { ...pptx, lus: 0 } }, global: global() }))).not.toContain('lues')
    expect(texte(mount(SourceEntete, { props: { source: { ...pptx, lus: 1, nonValidees: 0 } }, global: global() }))).toContain('1 diapositive lue')
  })

  it('une carte qui porte une contradiction en attente masque « Oui » et « Corriger »', () => {
    const w = monter(f.document)
    expect(w.find('.etat').text()).toBe('En attente de votre réponse')
    expect(w.find('button.principal').exists()).toBe(false)
    expect(w.findAll('button')).toHaveLength(0)
    w.unmount()
    const sans = monter(f.texteColle)
    expect(sans.find('button.principal').exists()).toBe(true)
    sans.unmount()
  })

  it('la ligne dont l\'appui remplace une valeur est marquée (F07 : Urgence 5 → 3)', () => {
    const w = monter(f.qualification)
    const marquees = w.findAll('tr.remplace')
    const attendues = (f.qualification.modification?.lignes ?? []).filter((l) => l.appui?.remplace === true).length
    expect(attendues).toBeGreaterThan(0)
    expect(marquees).toHaveLength(attendues)
    expect(w.findAll('tr').length).toBeGreaterThan(marquees.length + 1)
    w.unmount()
  })
})
