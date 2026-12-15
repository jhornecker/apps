/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import BandeauFusionIdee from '~/components/idees/BandeauFusionIdee.vue'
import DialogueComparerIdees from '~/components/idees/DialogueComparerIdees.vue'
import IdeesProchesDepot from '~/components/idees/IdeesProchesDepot.vue'
import IdeesProchesFiche from '~/components/idees/IdeesProchesFiche.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { creerI18n } from '~/i18n/options'
import type { FicheIdee } from '~/utils/ideation'
import { transportMemoire } from './transport-memoire'

const Passe = defineComponent({ setup: (_, { slots }) => () => h('div', [slots['default']?.(), slots['pied']?.()]) })
const Vide = { render: () => null }
const Pastille = defineComponent({ props: { libelle: { type: String, default: '' } }, setup: (p) => () => h('span', { class: 'pill' }, p.libelle) })
const global = {
  plugins: [creerI18n()],
  stubs: { NuxtLink: Passe, Dialogue: Passe, Carte: Passe, IdLink: Vide, Pill: Pastille, EnjeuxGroupes: Vide, Chargement: Vide },
  components: { MessageErreur },
}
const proche = { id: 'IDE-007', titre: 'Prévenir les ruptures en magasin', statut: 'a_l_etude', votes: 27, demandeur: 'c.lefevre', enjeux: [], proximite: 'tres', motsCommuns: ['ruptures'], enjeuxCommuns: [] }
const personnes = { 'c.lefevre': { nom: 'Chloé Lefèvre', direction: null } }
const sortie = (proches: unknown[], gestes = { decider: true, fusionner: true }) => ({ proches, personnes, liees: [], fusionnees: [], gestes })
const fiche = { idee: { id: 'IDE-019', titre: 'Prévoir les ruptures de rayon', statut: 'a_l_etude', votes: 4, demandeur: 'm.pinel', enjeux: [], commentaires: [], corps: '' }, gestes: {}, personnes: {} } as unknown as FicheIdee

describe('dépôt : idées proches lues sur le serveur', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('anti-rebond de 250 ms : une seule lecture pour une saisie rapide, enjeux transmis', async () => {
    const t = transportMemoire({ 'ideas/similar?titre=Pr%C3%A9voir+les+ruptures&enjeux=ENJ-01': sortie([proche]) })
    vi.stubGlobal('useApi', () => t)
    const w = mount(IdeesProchesDepot, { props: { titre: 'Pré', enjeux: ['ENJ-01'] }, global })
    await w.setProps({ titre: 'Prévoir les ruptures' })
    await vi.advanceTimersByTimeAsync(200)
    expect(t.appels).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(100)
    await flushPromises()
    expect(t.appels.map((a) => a.chemin)).toEqual(['ideas/similar?titre=Pr%C3%A9voir+les+ruptures&enjeux=ENJ-01'])
    expect(w.text()).toContain('Prévenir les ruptures en magasin')
    expect(w.emitted('change')?.at(-1)).toEqual([{ proches: 1, mots: ['ruptures'] }])
  })

  it('la dernière réponse gagne, même si une réponse plus ancienne arrive après', async () => {
    let finirPremiere: (v: unknown) => void = () => undefined
    const reponses = [new Promise((r) => { finirPremiere = r }), Promise.resolve(sortie([]))]
    let i = 0
    vi.stubGlobal('useApi', () => ({ lire: () => reponses[i++], ecrire: vi.fn(), flux: vi.fn(), oublier: vi.fn() }))
    const w = mount(IdeesProchesDepot, { props: { titre: 'Prévoir', enjeux: [] }, global })
    await vi.advanceTimersByTimeAsync(260)
    await w.setProps({ titre: 'Prévoir autre chose' })
    await vi.advanceTimersByTimeAsync(260)
    await flushPromises()
    finirPremiere(sortie([proche]))
    await flushPromises()
    expect(w.find('aside').exists()).toBe(false)
  })

  it('un titre vide ne lit rien et un échec de lecture ne bloque pas le dépôt', async () => {
    const t = transportMemoire()
    vi.stubGlobal('useApi', () => t)
    const w = mount(IdeesProchesDepot, { props: { titre: '  ', enjeux: [] }, global })
    await vi.advanceTimersByTimeAsync(300)
    expect(t.appels).toHaveLength(0)
    vi.stubGlobal('useApi', () => ({ lire: () => Promise.reject(new Error('x')), ecrire: vi.fn(), flux: vi.fn(), oublier: vi.fn() }))
    const w2 = mount(IdeesProchesDepot, { props: { titre: 'Prévoir', enjeux: [] }, global })
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(w2.find('aside').exists()).toBe(false)
    expect(w2.emitted('change')?.at(-1)).toEqual([{ proches: 0, mots: [] }])
    w.unmount()
  })
})

describe('fiche : bandeau selon gestes.decider', () => {
  it('montre le bandeau, la liste et « Comparer les deux » quand le serveur annonce decider', async () => {
    vi.stubGlobal('useApi', () => transportMemoire({ 'ideas/IDE-019/similar': sortie([proche]) }))
    const w = mount(IdeesProchesFiche, { props: { fiche }, global })
    await flushPromises()
    expect(w.find('.bandeau').exists()).toBe(true)
    expect(w.text()).toContain('1 idée très proche détectée')
  })
  it('sans decider : pas de bandeau ni de liste, mais les idées liées venues du serveur', async () => {
    const liee = { id: 'IDE-009', titre: 'Tableau de bord des livraisons', statut: 'a_l_etude', par: 'a.durand', le: '2026-11-29' }
    vi.stubGlobal('useApi', () => transportMemoire({ 'ideas/IDE-019/similar': { ...sortie([proche], { decider: false, fusionner: false }), liees: [liee] } }))
    const w = mount(IdeesProchesFiche, { props: { fiche }, global })
    await flushPromises()
    expect(w.find('.bandeau').exists()).toBe(false)
    expect(w.text()).not.toContain('Comparer')
    expect(w.text()).toContain('Lien posé par')
  })
})

describe('comparer deux idées', () => {
  const props = { a: { ...proche, id: 'IDE-019' }, b: proche, mots: ['ruptures'], enjeuxCommuns: [], personnes, proximite: 'tres', position: 1, total: 1 } as Record<string, unknown>
  const fichesLues = { 'ideas/IDE-019': {}, 'ideas/IDE-007': {} }
  const lireFiche = { 'idees/IDE-019': { idee: { corps: '', enjeux: [], commentaires: [], portefeuilleLibelle: null } }, 'idees/IDE-007': { idee: { corps: '', enjeux: [], commentaires: [], portefeuilleLibelle: null } } }

  it('sans geste fusionner, « Fusionner » n’est pas proposé ; « Lier » envoie la vraie commande puis annonce la décision', async () => {
    const t = transportMemoire({ ...fichesLues, ...lireFiche, 'commandes/lierIdees': { cle: 'IDE-007|IDE-019', decision: 'liees' } })
    vi.stubGlobal('useApi', () => t)
    const w = mount(DialogueComparerIdees, { props: { ...props, peutFusionner: false } as never, global })
    await flushPromises()
    expect(w.findAll('.geste')).toHaveLength(2)
    await w.findAll('.geste')[1]?.trigger('click')
    await flushPromises()
    expect(t.appels.at(-1)).toMatchObject({ chemin: 'commandes/lierIdees', corps: { a: 'IDE-019', b: 'IDE-007' } })
    expect(w.emitted('decide')).toEqual([['liees']])
  })
  it('avec le geste fusionner, trois gestes ; une erreur du serveur est affichée et la décision n’est pas annoncée', async () => {
    const t = transportMemoire({ ...fichesLues, ...lireFiche, 'commandes/separerIdees': () => { throw Object.assign(new Error('x'), { statusCode: 403 }) } })
    vi.stubGlobal('useApi', () => t)
    const w = mount(DialogueComparerIdees, { props: { ...props, peutFusionner: true } as never, global })
    await flushPromises()
    expect(w.findAll('.geste')).toHaveLength(3)
    await w.findAll('.geste')[0]?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.emitted('decide')).toBeUndefined()
  })
})

describe('fiche d’une idée archivée par fusion', () => {
  const archivee = (permis: boolean) => ({
    idee: { id: 'IDE-019', fusion: { dans: 'IDE-007', titre: 'Prévenir les ruptures', le: '2026-12-01', par: 'a.durand', annulableJusquau: '2026-12-31', annulable: permis } },
    gestes: { annulerFusion: { permis, raison: permis ? null : 'delai' } }, personnes: { 'a.durand': { nom: 'A. Durand', direction: null } },
  }) as unknown as FicheIdee

  it('renvoie vers l’idée qui reste ; « Annuler la fusion » seulement si le serveur le permet', async () => {
    const t = transportMemoire({ 'commandes/annulerFusionIdee': { gardee: 'IDE-007', absorbee: 'IDE-019', votes: 27 } })
    vi.stubGlobal('useApi', () => t)
    const avec = mount(BandeauFusionIdee, { props: { fiche: archivee(true) }, global })
    expect(avec.text()).toContain('Idée fusionnée dans')
    await avec.find('button').trigger('click')
    await flushPromises()
    expect(t.appels.at(-1)).toMatchObject({ chemin: 'commandes/annulerFusionIdee', corps: { id: 'IDE-019' } })
    expect(avec.emitted('annulee')).toHaveLength(1)
    const sans = mount(BandeauFusionIdee, { props: { fiche: archivee(false) }, global })
    expect(sans.text()).toContain('Idée fusionnée dans')
    expect(sans.find('button').exists()).toBe(false)
  })
})
