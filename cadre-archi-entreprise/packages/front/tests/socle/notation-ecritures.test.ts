/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, type Ref } from 'vue'
import AjoutTechnologie from '~/components/notation/AjoutTechnologie.vue'
import BlocArchitecture from '~/components/notation/BlocArchitecture.vue'
import CarteTime from '~/components/notation/CarteTime.vue'
import DialogueMotif from '~/components/notation/DialogueMotif.vue'
import OngletNotation from '~/components/notation/OngletNotation.vue'
import TableauParc from '~/components/notation/TableauParc.vue'
import TechnologiesUtilisees from '~/components/notation/TechnologiesUtilisees.vue'
import { brouillonDe, useNotationBrouillon } from '~/composables/useNotationBrouillon'
import { creerI18n } from '~/i18n/options'
import PageApplications from '~/pages/applications.vue'
import { ongletDeUrl, ongletsFiche } from '~/utils/fiches/onglets'
import type { FicheVue } from '~/utils/fiches/types'
import type { OngletNotationApi } from '~/utils/notation'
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

describe('onglet Notation : enregistrer (M1, M2)', () => {
  it('M1 : clic aussitôt après un changement de choix : le bouton attend l’aperçu, l’enregistrement le relance avant d’écrire', async () => {
    vi.useFakeTimers()
    const ordre: string[] = []
    api(async (c) => {
      ordre.push(c.includes('/apercu?') ? 'apercu' : 'onglet')
      return c.endsWith('/onglet') ? onglet : F.apercuForce
    })
    ecrire.mockImplementation(async () => { ordre.push('ecrire'); return {} })
    const w = mount(OngletNotation, { props: { id: 'APP-002' }, global: global() })
    await flushPromises()
    await w.find('#retenue-sante').setValue('2')
    // Aperçu pas encore revenu : le bouton est désactivé.
    expect(w.find('.pied .bouton.principal').attributes('disabled')).toBeDefined()

    // Même scénario par le composable, sans attendre le délai : `enregistrer` relance l'aperçu, l'attend, puis écrit.
    let brouillon: ReturnType<typeof useNotationBrouillon> | undefined
    const Hote = defineComponent({ setup: () => { brouillon = useNotationBrouillon(ref(onglet) as Ref<OngletNotationApi | null>); return () => h('div') } })
    mount(Hote, { global: global() })
    ordre.length = 0
    if (brouillon === undefined) throw new Error('hôte')
    brouillon.brouillon.sante = '2'
    await flushPromises()
    expect(brouillon.apercuAJour.value).toBe(false)
    expect(await brouillon.enregistrer()).toBe(true)
    expect(ordre).toEqual(['apercu', 'ecrire'])
    expect(brouillon.apercu.value?.sante.choix).toEqual({ mode: 'forcee', note: 2 })
    expect(ecrire).toHaveBeenLastCalledWith('commandes/noterApplication', 'POST', expect.objectContaining({ sante: { choix: '2', motif: 'Montée de version du socle planifiée en T1 2027 (INI-001)' } }))
  })

  it('M1 : aperçu en erreur : le bouton reste désactivé et rien n’est envoyé', async () => {
    vi.useFakeTimers()
    api(async (c) => {
      if (c.endsWith('/onglet')) return onglet
      throw Object.assign(new Error('x'), { statusCode: 400 })
    })
    const w = mount(OngletNotation, { props: { id: 'APP-002' }, global: global() })
    await flushPromises()
    await w.find('#retenue-sante').setValue('2')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(w.find('.pied .bouton.principal').attributes('disabled')).toBeDefined()
    expect(ecrire).not.toHaveBeenCalled()
  })

  it('M2 : la commande refusée n’écrit rien ; la fiche est relue et le refus affiché', async () => {
    vi.useFakeTimers()
    const lire = api(async (c) => (c.endsWith('/onglet') ? onglet : F.apercuDetteForte))
    ecrire.mockImplementation(async () => { throw Object.assign(new Error('refus'), { statusCode: 400, data: { code: 'validation', chemin: 'familles', detail: 'regle_inconnue' } }) })
    const w = mount(OngletNotation, { props: { id: 'APP-002' }, global: global() })
    await flushPromises()
    await w.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === 'forte')?.setValue(true)
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    const lectures = lire.mock.calls.filter(([c]) => c.endsWith('/onglet')).length
    await w.find('.pied .bouton.principal').trigger('click')
    await flushPromises()
    expect(ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/noterApplication'])
    expect(lire.mock.calls.filter(([c]) => c.endsWith('/onglet')).length).toBe(lectures + 1)
    expect(w.find('.pied [role="alert"]').text()).not.toBe('')
    expect(w.find('.pied .ok').exists()).toBe(false)
  })
})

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
    const lire = api(async () => [{ id: 'TEC-008', type: 'technologie', titre: 'Java', statut: 'active' }])
    const w = mount(TechnologiesUtilisees, { props: { application: 'APP-002', technologies: onglet.technologies, ajoutables: onglet.ajoutables, apercu: onglet.apercu, geste: onglet.gestes.technologies }, global: global() })
    expect(w.find('.techno a').attributes('href')).toBe('/fiches/TEC-001')
    expect(w.find('.calcul').text()).toContain('Node.js 22')
    expect(w.text()).not.toContain('TEC-001:22')
    await w.find('.techno button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'APP-002', action: 'retirer', lien: { type: 'utilise', cible: 'TEC-001' } })

    ecrire.mockClear()
    const a = mount(AjoutTechnologie, { props: { application: 'APP-002', deja: ['TEC-001', 'TEC-002', 'TEC-005'], ajoutables: onglet.ajoutables }, global: global() })
    await flushPromises()
    expect(String(lire.mock.calls[0]?.[0])).toContain('types=technologie')
    expect(String(lire.mock.calls[0]?.[0])).toContain('statuts=active')
    await a.find('button.ajouter').trigger('click')
    expect(a.text()).toContain('Versions de Java utilisées')
    expect(a.findAll('input[type="checkbox"]').map((c) => (c.element as HTMLInputElement).value)).toEqual(['8', '11', '21'])
    expect(a.find('button.valider').attributes('disabled')).toBeDefined()
    await a.findAll('input[type="checkbox"]')[2]?.setValue(true)
    await a.find('button.valider').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererLien', 'POST', { id: 'APP-002', action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-008', versions: ['21'] } })
    expect(a.emitted('ajoute')).toHaveLength(1)
  })

  it('architecture : note de l’architecte et avis par famille remontent au brouillon', async () => {
    const b = brouillonDe(onglet)
    const w = mount(BlocArchitecture, {
      props: {
        architecture: onglet.architecture, apercu: onglet.apercu, modifiable: true,
        architecte: b.architecte, 'onUpdate:architecte': (v: string) => { b.architecte = v },
        familles: b.familles, 'onUpdate:familles': (v: Record<string, string>) => { b.familles = v },
      },
      global: global(),
    })
    await w.findAll('select')[1]?.setValue('ecart_majeur')
    expect(b.familles['integration']).toBe('ecart_majeur')
    await w.findAll('[role="radio"]').find((r) => r.text() === 'Note de l’architecte' || r.text().startsWith('Note de l'))?.trigger('click')
    await w.findAll('input[type="radio"]').find((r) => (r.element as HTMLInputElement).value === '4')?.setValue(true)
    expect(b.architecte).toBe('4')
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

  it('bascule Carte / Liste : l’URL porte ?vue=liste et la liste remplace la carte', async () => {
    api(async () => carte)
    const w = mount(PageApplications, { global: global() })
    await flushPromises()
    expect(w.find('svg.carte-time').exists()).toBe(true)
    await w.findAll('[role="radio"]').find((r) => r.text() === 'Liste')?.trigger('click')
    await flushPromises()
    expect(navigateTo).toHaveBeenCalledWith({ query: { vue: 'liste' } }, { replace: true })
    expect(w.find('.liste-objets').exists()).toBe(true)
    expect(w.text()).toContain('Un changement de classement TIME passe par un ADR.')
  })

  it('?onglet=notation ouvre l’onglet Notation d’une application ; autre valeur : la synthèse', () => {
    expect(ongletDeUrl('notation')).toBe('notation')
    expect(ongletDeUrl('budget')).toBe('budget')
    expect(ongletDeUrl('inconnu')).toBe('synthese')
    expect(ongletDeUrl(undefined)).toBe('synthese')
    const t = (cle: string): string => cle
    const app: FicheVue = {
      statutsAtteignables: [], id: 'APP-002', type: 'application', titre: 'Portail distributeurs', statut: 'actuelle', bandeau: [], attributs: [], corps: null,
      sections: [], citePar: [], commentaires: [], piecesJointes: [], brut: { id: 'APP-002', type: 'application', titre: 'Portail distributeurs', statut: 'actuelle' },
      modifiable: [], empreinte: null, hierarchie: null,
    }
    expect(ongletsFiche(app, t, false).map((o) => o.cle)).toEqual(['synthese', 'notation', 'evaluations', 'commentaires', 'documents', 'historique'])
  })
})
