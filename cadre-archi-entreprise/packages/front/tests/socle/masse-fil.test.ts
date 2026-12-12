import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import CarteCorrespondance from '~/components/chat/CarteCorrespondance.vue'
import FilChat from '~/components/chat/FilChat.vue'
import ResultatSaisie from '~/components/chat/ResultatSaisie.vue'
import { creerI18n } from '~/i18n/options'
import { creerSessionChat } from '~/utils/chat-session'
import { enOutils, type OutilsTransportChat } from './outils-chat'
import type { ConversationVueApi, PropositionVueApi } from '~/utils/chat'
import * as f from './masse-fixtures'
import { correspondanceCreer } from './saisie-l2-fixtures'

// UX-E13-L4 : le fil choisit la carte de masse, le résultat dit la fin, la correspondance d'une masse dit « n lignes », la session relit pendant l'application.

const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
// Les composants du socle et du chat sont auto-importés par Nuxt : on les enregistre tous, comme le ferait l'application.
const modules = import.meta.glob(['~/components/socle/*.vue', '~/components/chat/*.vue'], { eager: true }) as Record<string, { default: object }>
const components = Object.fromEntries(Object.entries(modules).map(([chemin, m]) => [chemin.replace(/^.*\//, '').replace(/\.vue$/, ''), m.default]))
const global = () => ({ plugins: [creerI18n()], components, stubs })
const texte = (w: { text: () => string }): string => w.text().replace(/\s+/g, ' ').trim()

beforeEach(() => {
  vi.stubGlobal('useParametrage', () => ({ libelle: (c: string) => ({ digital: 'Digital' })[c] ?? c, charger: async () => undefined }))
  vi.stubGlobal('useApi', () => ({ lire: async () => ({ page: 1, pages: 1, total: 0, lignes: [] }) }))
})
afterEach(() => vi.unstubAllGlobals())

const monterFil = (conv: ConversationVueApi) => {
  const session = {
    courante: ref(conv), messages: ref(conv.messages), enCours: ref(false), outil: ref(null), chargement: ref(false), ouvert: ref(true), vue: ref('conversation'),
    degrade: ref(false), occupees: ref<string[]>([]), repondre: vi.fn(), confirmer: vi.fn(), confirmerModification: vi.fn(), confirmerMasse: vi.fn(), reprendreMasse: vi.fn(), annulerProposition: vi.fn(),
  }
  vi.stubGlobal('useChat', () => session)
  const w = mount(FilChat, { props: { nonConfigure: false }, global: global(), attachTo: document.body })
  return { w, session }
}

describe('FilChat : la carte de masse', () => {
  it('une proposition de masse est rendue par CarteMasse, le « oui » appelle confirmerMasse avec le jeton, « Corriger » rend le focus à la saisie', async () => {
    const { w, session } = monterFil({ ...f.conversationMasse, messages: f.conversationMasse.messages.slice(0, 2), propositions: [f.enAttente] })
    await flushPromises()
    expect(w.find('section.masse').exists()).toBe(true)
    expect(w.find('section.modification').exists()).toBe(false)
    expect(w.find('section.synthese').exists()).toBe(false)
    await w.find('button.principal').trigger('click')
    expect(session.confirmerMasse).toHaveBeenCalledWith('PRO-1', f.enAttente.jeton)
    await w.findAll('button').find((b) => b.text() === 'Corriger')?.trigger('click')
    expect(w.emitted('corriger')).toHaveLength(1)
    w.unmount()
  })

  it('« Reprendre » appelle reprendreMasse', async () => {
    const conv = { ...f.conversationMasse, propositions: [{ ...f.interrompue, id: 'PRO-1' }] }
    const { w, session } = monterFil(conv)
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Reprendre')?.trigger('click')
    expect(session.reprendreMasse).toHaveBeenCalledWith('PRO-1')
    w.unmount()
  })

  it('conversation relue : la demande, la carte avec son bilan, puis le résultat « Terminé… » avec le repère', async () => {
    const { w } = monterFil(f.conversationMasse)
    await flushPromises()
    expect(w.find('section.masse .bilan').exists()).toBe(true)
    const r = w.find('[data-testid=resultat-saisie]')
    expect(texte(r)).toContain('Terminé : 8 modifiées, 2 inchangées, 1 non appliquées.')
    expect(texte(r)).toContain('Chaque modification est dans l\'historique de l\'objet : saisie à votre nom, via l\'assistant, repère PRO-1.')
    w.unmount()
  })
})

describe('ResultatSaisie : masse', () => {
  const monter = (proposition: PropositionVueApi) => mount(ResultatSaisie, { props: { proposition }, global: global() })
  it('interrompue : renvoie à la carte (alerte), sans historique', () => {
    const w = monter(f.interrompue)
    expect(texte(w)).toBe('Application interrompue : voir le détail sur la carte.')
    expect(w.find('[role=alert]').exists()).toBe(true)
    w.unmount()
  })
  it('expirée : redire la demande', () => {
    expect(texte(monter(f.expiree))).toBe('La proposition a expiré : redites votre demande.')
  })
})

describe('CarteCorrespondance : masse', () => {
  const monter = (c: typeof f.correspondanceMasse) => mount(CarteCorrespondance, { props: { correspondance: c, desactive: false }, global: global(), attachTo: document.body })
  it('plusieurs lignes sans objet identifié : « n lignes » à la place de l\'objet, introduction de modification, aide « mise à jour »', () => {
    const w = monter(f.correspondanceMasse)
    const t = texte(w)
    expect(t).toContain('« Digital » : 12 lignes')
    expect(t).toContain('Je n\'ai pas trouvé ce portefeuille.')
    expect(t).not.toContain('Avant de préparer la création')
    expect(t).not.toContain('à créer')
    expect(t).toContain('Le portefeuille serait créé avec votre « oui », en même temps que la mise à jour.')
    expect(w.find('button.principal').text()).toBe('Créer le portefeuille « Digital »')
    w.unmount()
  })
  it('une ligne sans objet identifié reste une création (L2)', () => {
    const w = monter({ ...correspondanceCreer, objet: { type: 'initiative', id: null, titre: 'Portail revendeurs' }, occurrences: 1 })
    expect(texte(w)).toContain('Initiative à créer« Portail revendeurs »')
    expect(texte(w)).not.toContain('lignes')
    w.unmount()
  })
})

describe('session : appliquer par paquets', () => {
  const ID = 'CNV-0123456789ab'
  const conv = (p: PropositionVueApi): ConversationVueApi => ({ ...f.conversationMasse, id: ID, propositions: [p] })
  const outils = (etats: PropositionVueApi[]) => {
    const appels: string[] = []
    const corps: unknown[] = []
    let i = 0
    const o: OutilsTransportChat = {
      lire: (async (chemin: string) => {
        appels.push(chemin)
        if (chemin === 'chat/etat') return { actif: true, limites: { messageCaracteres: 4000, messagesUtilisateur: 60, fichiers: 3, conversations: 50 } }
        if (chemin === 'chat/conversations') return []
        const p = etats[Math.min(i++, etats.length - 1)]
        if (p === undefined) throw new Error('aucun état')
        return conv(p)
      }) as never,
      ecrire: (async (chemin: string, _m: string, c: unknown) => { appels.push(`POST ${chemin}`); corps.push(c); return {} }) as never,
      flux: async () => { throw new Error('non prévu') },
      pause: async () => undefined,
    }
    return { o, appels, corps }
  }
  const lectures = (appels: string[]): number => appels.filter((a) => a === `chat/conversations/${ID}`).length

  it('« oui » : confirmerMasse avec le jeton ; tant que la proposition est en cours, la conversation est relue ; la liste est signalée à chaque paquet puis à la fin', async () => {
    const { o, appels, corps } = outils([f.enCours, { ...f.enCours, masse: f.enCours.masse && { ...f.enCours.masse, traitees: 100 } }, f.executee])
    const signales: string[] = []
    const s = creerSessionChat({ ...enOutils(o), signaler: (x) => signales.push(x) })
    await s.choisir(ID) // 1re lecture : en cours (déjà 40 traitées, mais conversation ouverte : rien signalé)
    await vi.waitFor(() => expect(s.courante.value?.propositions[0]?.statut).toBe('executee'))
    expect(signales.length).toBeGreaterThanOrEqual(1)
    await s.confirmerMasse('PRO-1', 'jeton')
    expect(appels).toContain('POST commandes/confirmerMasse')
    expect(corps[0]).toEqual({ conversation: ID, proposition: 'PRO-1', jeton: 'jeton' })
    expect(lectures(appels)).toBeGreaterThanOrEqual(3)
  })

  it('« Reprendre » appelle reprendreMasse sans jeton', async () => {
    const { o, corps, appels } = outils([f.interrompue, f.executee])
    const s = creerSessionChat(enOutils(o))
    await s.choisir(ID)
    await s.reprendreMasse('PRO-6')
    expect(appels).toContain('POST commandes/reprendreMasse')
    expect(corps[0]).toEqual({ conversation: ID, proposition: 'PRO-6' })
  })

  it('une conversation ouverte avec une masse déjà finie ne relit rien et ne signale rien', async () => {
    const { o, appels } = outils([f.executee])
    const signales: string[] = []
    const s = creerSessionChat({ ...enOutils(o), signaler: (x) => signales.push(x) })
    await s.choisir(ID)
    expect(signales).toEqual([])
    expect(lectures(appels)).toBe(1)
  })

  it('une fois finie, la masse signale la liste une seule fois', async () => {
    const { o } = outils([{ ...f.enAttente, id: 'PRO-1' }, f.executee])
    const signales: string[] = []
    const s = creerSessionChat({ ...enOutils(o), signaler: (x) => signales.push(x) })
    await s.choisir(ID)
    await s.recharger()
    await s.recharger()
    expect(signales).toHaveLength(1)
  })
})
