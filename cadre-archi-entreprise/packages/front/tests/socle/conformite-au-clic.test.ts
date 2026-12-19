import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import type { AdequationTechniqueApi } from '~/api/adequation.types'
import OngletAdequation from '~/components/notation/OngletAdequation.vue'
import { creerI18n } from '~/i18n/options'
import * as F from './notation-fixtures'

// UX-E19 (18 déc.) : chaque verdict de conformité s'écrit au clic ; motif obligatoire en fenêtre, motif facultatif à la sortie du champ. Données fictives.
const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '#' }, slots['default']?.()) })
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink }, stubs: { Dialogue: { props: ['titre'], emits: ['ferme', 'soumet'], template: '<form class="dialogue" :data-titre="titre" @submit.prevent="$emit(\'soumet\')"><slot /><slot name="pied" /></form>' } } })

const regle = (id: string, niveau: string | null = null) => ({
  id, titre: `Règle ${id}`, niveau: 'principe', verification: 'entretien', critere: 'c', retiree: false,
  verdict: niveau === null ? null : { niveau, raison: null, explication: null, provenance: 'saisi', par: 'a.durand', le: '2026-12-01', preuve: null, appui: null, nc: null },
})
const lu = (verdicts: Record<string, string | null> = {}): AdequationTechniqueApi => ({
  ...F.adequationTechnique,
  conformite: {
    ...F.adequationTechnique.conformite,
    familles: [{ famille: 'securite', regles: [regle('REG-SEC-01', verdicts['REG-SEC-01'] ?? null), regle('REG-SEC-02', verdicts['REG-SEC-02'] ?? null)], notees: 0, actives: 2, calcule: null, effectif: null, etat: 'vide' as const, saisie: null }],
  },
} as unknown as AdequationTechniqueApi)

let courant = lu()
const ecrire = vi.fn<(c: string, m: string, corps: unknown) => Promise<unknown>>(async () => ({}))
const lire = async (c: string): Promise<unknown> => (c.endsWith('/adequation/technique') ? courant : F.onglet)

beforeEach(() => {
  courant = lu()
  ecrire.mockReset()
  ecrire.mockImplementation(async () => ({}))
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('navigateTo', vi.fn())
  vi.stubGlobal('definirEcran', () => undefined)
  vi.stubGlobal('useApi', () => ({ lire: vi.fn(lire), ecrire }))
})
afterEach(() => vi.unstubAllGlobals())

const monter = async () => {
  const w = mount(OngletAdequation, { props: { id: 'APP-002', volet: 'technique' }, global: global() })
  await flushPromises()
  return w
}
const bouton = (w: Awaited<ReturnType<typeof monter>>, regleId: string, texte: string) =>
  w.findAll('.regle').find((r) => r.text().includes(regleId))?.findAll('.segments button').find((b) => b.text() === texte)

describe('conformité écrite au clic', () => {
  it('un clic envoie une commande sans avis général ; la fiche se relit ensuite', async () => {
    const w = await monter()
    await bouton(w, 'REG-SEC-01', 'Conforme')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('commandes/noterAdequationTechnique', 'POST', { id: 'APP-002', verdicts: [{ regle: 'REG-SEC-01', niveau: 'conforme' }] })
    expect(bouton(w, 'REG-SEC-01', 'Conforme')?.attributes('aria-pressed')).toBe('true')
    expect(w.find('.regle .retour').text()).toBe('enregistré')
  })

  it('refus du serveur : la ligne revient à sa valeur précédente et porte l\'erreur', async () => {
    ecrire.mockRejectedValueOnce(Object.assign(new Error('refus'), { detail: 'nc_creee' }))
    const w = await monter()
    await bouton(w, 'REG-SEC-01', 'Non conforme')?.trigger('click')
    await flushPromises()
    expect(bouton(w, 'REG-SEC-01', 'Non conforme')?.attributes('aria-pressed')).toBe('false')
    expect(w.find('.regle .retour.erreur').exists()).toBe(true)
  })

  it('clics rapides : une écriture par clic, dans l\'ordre, le dernier gagne', async () => {
    const w = await monter()
    await bouton(w, 'REG-SEC-01', 'Conforme')?.trigger('click')
    await bouton(w, 'REG-SEC-01', 'Non conforme')?.trigger('click')
    await flushPromises()
    const niveaux = ecrire.mock.calls.map((c) => (c[2] as { verdicts: { niveau: string }[] }).verdicts[0]?.niveau)
    expect(niveaux).toEqual(['conforme', 'non_conforme'])
    expect(bouton(w, 'REG-SEC-01', 'Non conforme')?.attributes('aria-pressed')).toBe('true')
  })

  it('effacer le verdict : « Effacer » ou le reclic remet la règle à « non notée » sur le serveur (rejeu 19/12, B1)', async () => {
    const w = await monter()
    await bouton(w, 'REG-SEC-01', 'Non conforme')?.trigger('click')
    await flushPromises()
    ecrire.mockClear()
    await w.findAll('.regle').find((r) => r.text().includes('REG-SEC-01'))?.find('button.lien')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/noterAdequationTechnique', 'POST', { id: 'APP-002', verdicts: [{ regle: 'REG-SEC-01', niveau: null }] })
    expect(bouton(w, 'REG-SEC-01', 'Non conforme')?.attributes('aria-pressed')).toBe('false')
  })

  it('N/A : fenêtre Raison, Valider grisé sans raison, Annuler n\'écrit rien, Valider écrit', async () => {
    const w = await monter()
    await bouton(w, 'REG-SEC-01', 'N/A')?.trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
    const valider = () => w.findAll('.dialogue button').find((b) => b.text() === 'Valider')
    expect((valider()?.element as HTMLButtonElement).disabled).toBe(true)
    await w.findAll('.dialogue button').find((b) => b.text() === 'Annuler')?.trigger('click')
    await flushPromises()
    expect(w.find('.dialogue').exists()).toBe(false)
    expect(ecrire).not.toHaveBeenCalled()
    expect(bouton(w, 'REG-SEC-01', 'N/A')?.attributes('aria-pressed')).toBe('false')
    await bouton(w, 'REG-SEC-01', 'N/A')?.trigger('click')
    await w.find('.dialogue textarea').setValue('Progiciel installé sur site')
    expect((valider()?.element as HTMLButtonElement).disabled).toBe(false)
    await w.find('.dialogue').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/noterAdequationTechnique', 'POST', { id: 'APP-002', verdicts: [{ regle: 'REG-SEC-01', niveau: 'non_applicable', raison: 'Progiciel installé sur site' }] })
  })

  it('motif facultatif : champ en place sous Moyennement / Non conforme, écrit à la sortie du champ', async () => {
    courant = lu({ 'REG-SEC-01': 'moyennement_conforme' })
    const w = await monter()
    expect(w.find('.regle input[type="text"]').exists()).toBe(true)
    expect(w.findAll('.regle').find((r) => r.text().includes('REG-SEC-02'))?.find('input[type="text"]').exists()).toBe(false)
    const champ = w.find('.regle input[type="text"]')
    await champ.setValue('Purge non automatisée')
    expect(ecrire).not.toHaveBeenCalled()
    await champ.trigger('blur')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/noterAdequationTechnique', 'POST', { id: 'APP-002', verdicts: [{ regle: 'REG-SEC-01', niveau: 'moyennement_conforme', explication: 'Purge non automatisée' }] })
  })

  it('niveau de famille forcé : fenêtre Raison obligatoire ; « Suivre le calcul » s\'écrit sans fenêtre', async () => {
    const w = await monter()
    await w.find('.famille .stylo').trigger('click')
    await w.findAll('.panneau button').find((b) => b.text() === 'Non conforme')?.trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('.dialogue textarea').setValue('Audit en cours')
    await w.find('.dialogue').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/noterAdequationTechnique', 'POST', { id: 'APP-002', familles: [{ famille: 'securite', niveau: 'non_conforme', motif: 'Audit en cours' }] })
    ecrire.mockClear()
    await w.find('.famille .stylo').trigger('click')
    await w.findAll('.panneau button').find((b) => b.text().startsWith('Suivre le calcul'))?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/noterAdequationTechnique', 'POST', { id: 'APP-002', familles: [{ famille: 'securite', niveau: null, motif: null }] })
  })
})
