/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import AjoutTechnologie from '~/components/notation/AjoutTechnologie.vue'
import CarteTime from '~/components/notation/CarteTime.vue'
import DialogueMotif from '~/components/notation/DialogueMotif.vue'
import TableauParc from '~/components/notation/TableauParc.vue'
import TechnologiesUtilisees from '~/components/notation/TechnologiesUtilisees.vue'
import { creerI18n } from '~/i18n/options'
import PageApplications from '~/pages/applications.vue'
import { ongletDeUrl, ongletsFiche } from '~/utils/fiches/onglets'
import type { FicheVue } from '~/utils/fiches/types'
import * as F from './notation-fixtures'

// UX-E10-L4, corrections d'audit (M1, M2, m10) : les écritures de la notation, chacune par son geste.
const onglet = F.onglet
const parc = F.parc
const carte = F.carte

const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '#' }, slots['default']?.()) })
const Dialogue = defineComponent({
  props: { titre: { type: String, default: '' } },
  emits: ['ferme', 'soumet'],
  setup: (p, { slots, expose }) => {
    expose({ fermer: () => undefined })
    return () => h('div', { class: 'dialogue', 'data-titre': p.titre }, [slots['default']?.(), slots['pied']?.()])
  },
})
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink, Dialogue }, stubs: { Dialogue, ListeObjets: { template: '<div class="liste-objets" />' } } })
const ecrire = vi.fn<(...args: unknown[]) => Promise<object>>(async () => ({}))
const navigateTo = vi.fn<(...args: unknown[]) => Promise<undefined>>(async () => undefined)
const definirEcran = vi.fn()

beforeEach(() => {
  ecrire.mockReset()
  ecrire.mockImplementation(async () => ({}))
  navigateTo.mockClear()
  definirEcran.mockClear()
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('navigateTo', navigateTo)
  vi.stubGlobal('definirEcran', definirEcran)
  vi.stubGlobal('useRoute', () => ({ query: {} }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
const api = (lire: (c: string) => Promise<unknown>) => {
  const espion = vi.fn(lire)
  vi.stubGlobal('useApi', () => ({ lire: espion, ecrire }))
  return espion
}

describe('écritures directes du parc et de l’onglet (m10)', () => {
  it('parc : criticité par la pastille, utilisateurs par la case ; chaque case écrit sa commande puis le tableau se relit', async () => {
    api(async () => ({}))
    const w = mount(TableauParc, { props: { parc }, global: global() })
    const ligne = w.findAll('tbody tr').find((tr) => tr.text().includes('APP-003'))
    if (!ligne) throw new Error('ligne')
    await ligne.find('.declencheur').trigger('click')
    await ligne.findAll('[role="menu"] button').at(-1)?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/mettreAJourApplication', 'POST', { id: 'APP-003', criticite: 'haute' })
    const champ = ligne.find('input.champ')
    await champ.setValue('450')
    await champ.trigger('blur')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/renseignerCriteres', 'POST', { id: 'APP-003', nombreUtilisateurs: 450 })
    expect(w.emitted('change')?.length).toBe(2)
  })

  it('parc : APP-010 (TIME décidé sans note) porte « M » ; les autres n’en portent plus', () => {
    api(async () => ({}))
    const w = mount(TableauParc, { props: { parc }, global: global() })
    const marques = w.findAll('tbody tr').filter((tr) => / · M\b/.test(tr.text())).map((tr) => tr.find('.id-link').text())
    expect(marques).toEqual(['APP-010'])
  })

  it('motif d’une note forcée : le texte saisi part avec la note forcée', async () => {
    api(async () => ({}))
    const w = mount(DialogueMotif, { props: { application: 'APP-006', titre: 'Facturation clients', axe: 'sante', note: 3 }, global: global() })
    await w.find('textarea').setValue('  Patch de sécurité livré  ')
    w.findComponent(Dialogue).vm.$emit('soumet')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/retenirNotes', 'POST', { id: 'APP-006', sante: { mode: 'forcee', note: 3, motif: 'Patch de sécurité livré' } })
    expect(w.emitted('enregistre')).toHaveLength(1)
  })

  it('technologies : chaque puce mène à sa fiche ; ✕ retire le lien ; l’ajout cherche, choisit les versions annoncées, puis lie', async () => {
    api(async () => [])
    const w = mount(TechnologiesUtilisees, { props: { application: 'APP-002', technologies: onglet.technologies, apercu: F.adequationTechnique.apercu, finDeSupport: F.adequationTechnique.finDeSupport, geste: onglet.gestes.technologies }, global: global() })
    expect(w.find('.techno a').attributes('href')).toBe('/technologies?tec=TEC-001')
    expect(w.find('.calcul').text()).toContain('Node.js 22')
    expect(w.text()).not.toContain('TEC-001:22')
    await w.find('.techno button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'APP-002', action: 'retirer', lien: { type: 'utilise', cible: 'TEC-001' } })
  })

  it('ajout de technologie : choisir une autre technologie garde la première cochée jusqu\'à « Ajouter » (rejeu 19/12, B2)', async () => {
    const tomcat = { technologie: 'TEC-020', titre: 'Tomcat', dejaLiee: false, versionInconnue: false, versions: [{ cycle: '10.1', correspond: false, coche: false }] }
    const pg = { technologie: 'TEC-021', titre: 'PostgreSQL', dejaLiee: false, versionInconnue: false, versions: [{ cycle: '16', correspond: false, coche: false }] }
    api(async () => [tomcat, pg])
    ecrire.mockClear()
    const a = mount(AjoutTechnologie, { props: { application: 'APP-015', deja: [] }, global: global() })
    await flushPromises()
    await a.findAll('button.ajouter')[0]?.trigger('click')
    await a.find('input[type="checkbox"]').setValue(true)
    await a.findAll('button.ajouter')[0]?.trigger('click')
    expect(a.text()).toContain('Tomcat')
    await a.find('input[type="checkbox"]').setValue(true)
    await a.find('button.valider').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'APP-015', action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-020', versions: ['10.1'] } })
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'APP-015', action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-021', versions: ['16'] } })
  })

  it('ajout de technologie : le serveur rapproche « nom + version », les versions s’affichent en cases, une technologie déjà liée se modifie', async () => {
    const java = { technologie: 'TEC-008', titre: 'Java', dejaLiee: false, versionInconnue: false, versions: [{ cycle: '8', correspond: false, coche: false }, { cycle: '11', correspond: false, coche: false }, { cycle: '21', correspond: false, coche: false }] }
    const redis = { technologie: 'TEC-009', titre: 'Redis', dejaLiee: true, versionInconnue: false, versions: [{ cycle: '6.0', correspond: true, coche: false }, { cycle: '6.2', correspond: true, coche: false }, { cycle: '7.2', correspond: false, coche: true }] }
    const lire = api(async (chemin: unknown) => (String(chemin).includes('q=redis%206.5') ? [{ ...redis, versionInconnue: true, versions: redis.versions.map((v) => ({ ...v, correspond: false })) }] : String(chemin).includes('q=redis') ? [redis] : [java, redis]))
    ecrire.mockClear()
    const a = mount(AjoutTechnologie, { props: { application: 'APP-015', deja: ['TEC-009'] }, global: global() })
    await flushPromises()
    expect(String(lire.mock.calls[0]?.[0])).toBe('applications/APP-015/technology-search')
    // Sans saisie : toutes les technologies, aucune retenue ; le choix montre les versions du référentiel, aucune cochée d'avance.
    expect(a.findAll('input[type="checkbox"]')).toHaveLength(0)
    await a.find('button.ajouter').trigger('click')
    expect(a.text()).toContain('Versions de Java utilisées')
    expect(a.findAll('input[type="checkbox"]').map((c) => (c.element as HTMLInputElement).value)).toEqual(['8', '11', '21'])
    expect(a.find('button.valider').attributes('disabled')).toBeDefined()
    await a.findAll('input[type="checkbox"]')[2]?.setValue(true)
    await a.find('button.valider').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'APP-015', action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-008', versions: ['21'] } })
    expect(a.emitted('ajoute')).toHaveLength(1)

    // « redis » : une seule technologie, déjà liée, retenue d'office avec ses versions actuelles cochées ; on passe de 7.2 à 6.2.
    ecrire.mockClear()
    await a.find('input[type="search"]').setValue('redis')
    await new Promise((r) => setTimeout(r, 260))
    await flushPromises()
    expect(String(lire.mock.calls.at(-1)?.[0])).toBe('applications/APP-015/technology-search?q=redis')
    expect(a.text()).toContain('Déjà liée')
    const cases = a.findAll('input[type="checkbox"]')
    expect(cases.map((c) => (c.element as HTMLInputElement).value)).toEqual(['6.0', '6.2', '7.2'])
    expect((cases[2]?.element as HTMLInputElement).checked).toBe(true)
    await cases[2]?.setValue(false)
    await cases[1]?.setValue(true)
    expect(a.find('button.valider').text()).toBe('Enregistrer les versions')
    await a.find('button.valider').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'APP-015', action: 'modifier', lien: { type: 'utilise', cible: 'TEC-009', versions: ['6.2'] } })

    // Version inconnue : la mention s'affiche.
    await a.find('input[type="search"]').setValue('redis 6.5')
    await new Promise((r) => setTimeout(r, 260))
    await flushPromises()
    expect(a.text()).toContain('Version inconnue du référentiel')
  })

})

describe('carte TIME et navigation (m10, g)', () => {
  it('filtres relus par le serveur ; couleur par fin de support ; compteurs dans la barre haute', async () => {
    const lire = api(async () => carte)
    const w = mount(CarteTime, { global: global() })
    await flushPromises()
    expect(definirEcran).toHaveBeenLastCalledWith({ sousTitre: '10 applications · 8 placées · 2 non placées · 1 écart TIME · 4 à revoir' })
    await w.find('select').setValue('Ventes')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('notation/carte-time?domaine=Ventes')
    await w.findAll('select')[1]?.setValue('haute')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('notation/carte-time?domaine=Ventes&criticite=haute')
    expect(w.find('[data-app="APP-002"] .bulle').classes()).toContain('t-haute')
    await w.findAll('[role="radio"]').find((r) => r.text() === 'Fin de support')?.trigger('click')
    expect(w.find('[data-app="APP-002"] .bulle').classes()).toContain('t-proche')
    w.unmount()
    expect(definirEcran).toHaveBeenLastCalledWith({})
  })

  it('bascule Carte / Liste : s’ouvre sur la carte TIME avec les applications en difficulté, l’URL porte ?vue=liste et la liste remplace la carte', async () => {
    api(async () => carte)
    const w = mount(PageApplications, { global: global() })
    await flushPromises()
    expect(w.find('svg.carte-time').exists()).toBe(true)
    expect(w.text()).toContain('Applications en difficulté')
    expect(w.findAll('[role="radio"]').map((r) => r.text()).slice(0, 2)).toEqual(['Carte TIME', 'Liste'])
    await w.findAll('[role="radio"]').find((r) => r.text() === 'Liste')?.trigger('click')
    await flushPromises()
    expect(navigateTo).toHaveBeenCalledWith({ query: { vue: 'liste' } }, { replace: true })
    expect(w.find('.liste-objets').exists()).toBe(true)
    expect(w.text()).toContain('Un changement de classement TIME passe par une décision d\'architecture.')
  })

  it('?onglet=notation et ?onglet=evaluations sont redirigés vers l’adéquation ; autre valeur : la synthèse', () => {
    expect(ongletDeUrl('notation')).toBe('adequation-fonctionnelle')
    expect(ongletDeUrl('evaluations')).toBe('adequation-technique')
    expect(ongletDeUrl('adequation-technique')).toBe('adequation-technique')
    expect(ongletDeUrl('budget')).toBe('budget')
    expect(ongletDeUrl('inconnu')).toBe('synthese')
    expect(ongletDeUrl(undefined)).toBe('synthese')
    const t = (cle: string): string => cle
    const app: FicheVue = {
      statutsAtteignables: [], id: 'APP-002', type: 'application', titre: 'Portail distributeurs', statut: 'actuelle', bandeau: [], attributs: [], corps: null,
      sections: [], citePar: [], commentaires: [], piecesJointes: [], brut: { id: 'APP-002', type: 'application', titre: 'Portail distributeurs', statut: 'actuelle' },
      modifiable: [], empreinte: null, hierarchie: null,
    }
    expect(ongletsFiche(app, t, false).map((o) => o.cle)).toEqual(['synthese', 'adequation-fonctionnelle', 'adequation-technique', 'commentaires'])
  })
})
