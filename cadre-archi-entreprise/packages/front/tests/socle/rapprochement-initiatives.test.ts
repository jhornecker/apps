/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import type { SortieDoublonsInitiatives } from '~/api/rapprochement.types'
import BandeauDoublonsInitiatives from '~/components/socle/BandeauDoublonsInitiatives.vue'
import DialogueExaminerDoublons from '~/components/socle/DialogueExaminerDoublons.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { creerI18n } from '~/i18n/options'
import { transportMemoire } from './transport-memoire'

const roles = vi.hoisted(() => ({ courants: [] as string[] }))
vi.mock('~/composables/useSession', () => ({ useSession: () => ({ aRole: (...r: string[]) => r.some((x) => roles.courants.includes(x)) }) }))
vi.mock('~/composables/useParametrage', () => ({ useParametrage: () => ({ libelle: (c: string) => (c === 'digital' ? 'Digital' : c), charger: async () => undefined }) }))

const Passe = defineComponent({ setup: (_, { slots }) => () => h('div', [slots['default']?.(), slots['pied']?.()]) })
const Vide = { render: () => null }
const Pastille = defineComponent({ props: { libelle: { type: String, default: '' } }, setup: (p) => () => h('span', { class: 'pill' }, p.libelle) })
const global = { plugins: [creerI18n()], stubs: { Dialogue: Passe, IdLink: Vide, Pill: Pastille, EnjeuxGroupes: Vide, Chargement: Vide }, components: { MessageErreur } }

const doublons: SortieDoublonsInitiatives = {
  couples: [
    { a: 'INI-020', b: 'INI-021', proximite: 'tres', score: 9, raisons: [
      { code: 'memes_applications', elements: ['APP-002', 'APP-003'] }, { code: 'meme_enjeu', elements: ['ENJ-03'] }, { code: 'meme_portefeuille', elements: ['digital'] },
      { code: 'mots_proches', elements: ['commande', 'achat'] },
    ] },
    { a: 'INI-022', b: 'INI-023', proximite: 'peu', score: 4, raisons: [{ code: 'meme_sponsor', elements: ['Direction du support'] }] },
  ],
  libelles: { 'APP-002': 'Portail distributeurs', 'APP-003': 'CRM ventes', 'ENJ-03': 'Fidéliser les distributeurs' },
}
const fiche = (id: string, titre: string) => ({ objet: { id, titre, statut: 'etude', portefeuille: 'digital', sponsor: 'S', dateSouhaitee: '2027-T2' }, sortants: [], entrants: [] })
const lectures = {
  'objets/INI-020': fiche('INI-020', 'Refonte du parcours'), 'objets/INI-021': fiche('INI-021', 'Nouveau tunnel'),
  'objets/INI-022': fiche('INI-022', 'Assistant'), 'objets/INI-023': fiche('INI-023', 'Base de connaissances'),
}

describe('popin Examiner', () => {
  const monter = (t = transportMemoire({ ...lectures })) => {
    vi.stubGlobal('useApi', () => t)
    return { t, w: mount(DialogueExaminerDoublons, { props: { couples: doublons.couples, libelles: doublons.libelles }, global }) }
  }

  it('met les raisons en phrase depuis les codes et les libellés du serveur', async () => {
    const { w } = monter()
    await flushPromises()
    const phrase = w.find('.communs').text()
    expect(phrase).toContain('mêmes applications (Portail distributeurs, CRM ventes)')
    expect(phrase).toContain('même enjeu (Fidéliser les distributeurs)')
    expect(phrase).toContain('même portefeuille (Digital)')
    expect(phrase).toContain('mots « commande / achat »')
    expect(w.text()).toContain('1 / 2')
  })

  it('« Plus tard » (Fermer) n’écrit rien', async () => {
    const { t, w } = monter()
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Fermer')?.trigger('click')
    expect(w.emitted('ferme')).toHaveLength(1)
    expect(t.appels.filter((a) => a.methode !== 'GET')).toEqual([])
  })

  it('« Pas la même » envoie separerInitiatives et annonce la décision', async () => {
    const { t, w } = monter(transportMemoire({ ...lectures, 'commandes/separerInitiatives': { cle: 'INI-020|INI-021', decision: 'distinctes' } }))
    await flushPromises()
    await w.findAll('.geste')[0]?.trigger('click')
    await flushPromises()
    expect(t.appels.at(-1)).toMatchObject({ chemin: 'commandes/separerInitiatives', corps: { a: 'INI-020', b: 'INI-021' } })
    expect(w.emitted('decide')).toEqual([['distinctes']])
  })

  it('« C’est la même » : choix de celle qui reste, du budget et des dates, puis compte rendu des lots et dépendances non repris', async () => {
    const retour = { gardee: 'INI-021', absorbee: 'INI-020', decision: 'DEC-9', lotsNonRepris: [{ id: 'INI-020-L1', titre: 'Cadrage', statut: 'en_cours' }], dependancesVersAbsorbee: [{ source: 'INI-005', cible: 'INI-020' }] }
    const { t, w } = monter(transportMemoire({ ...lectures, 'commandes/fusionnerInitiatives': retour }))
    await flushPromises()
    await w.findAll('.geste')[2]?.trigger('click')
    await w.find('input[name="garde"][value="INI-021"]').setValue(true)
    await w.find('input[name="date"][value="INI-021"]').setValue(true)
    await w.findAll('button').find((b) => b.text() === 'Confirmer la fusion')?.trigger('click')
    await flushPromises()
    expect(t.appels.at(-1)).toMatchObject({ chemin: 'commandes/fusionnerInitiatives', corps: { gardee: 'INI-021', absorbee: 'INI-020', budgetDe: 'absorbee', datesDe: 'gardee' } })
    expect(w.emitted('decide')).toEqual([['fusionnees']])
    expect(w.find('.compte-rendu').text()).toContain('INI-020-L1')
    expect(w.find('.compte-rendu').text()).toContain('INI-005 dépend de INI-020')
  })

  it('une erreur de la commande est affichée', async () => {
    const { w } = monter(transportMemoire({ ...lectures, 'commandes/lierInitiatives': () => { throw Object.assign(new Error('x'), { statusCode: 403 }) } }))
    await flushPromises()
    await w.findAll('.geste')[1]?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.emitted('decide')).toBeUndefined()
  })
})

describe('bandeau des doublons d’initiatives', () => {
  const session = (r: string[]): void => { roles.courants = r }

  it('un autre rôle n’appelle pas la route et ne montre rien', async () => {
    const t = transportMemoire({ 'initiatives/duplicates': doublons })
    vi.stubGlobal('useApi', () => t)
    session(['porteur'])
    const w = mount(BandeauDoublonsInitiatives, { global })
    await flushPromises()
    expect(t.appels).toHaveLength(0)
    expect(w.find('.bandeau').exists()).toBe(false)
  })
  it('l’architecte voit le nombre de couples du serveur', async () => {
    vi.stubGlobal('useApi', () => transportMemoire({ 'initiatives/duplicates': doublons }))
    session(['architecte'])
    const w = mount(BandeauDoublonsInitiatives, { global })
    await flushPromises()
    expect(w.find('.bandeau').text()).toContain('2 paires d\'initiatives se ressemblent : doublons possibles')
  })
  it('sur un refus 403, rien n’est montré', async () => {
    vi.stubGlobal('useApi', () => transportMemoire({ 'initiatives/duplicates': () => { throw Object.assign(new Error('x'), { statusCode: 403 }) } }))
    session(['decideur'])
    const w = mount(BandeauDoublonsInitiatives, { global })
    await flushPromises()
    expect(w.find('.bandeau').exists()).toBe(false)
  })
})
