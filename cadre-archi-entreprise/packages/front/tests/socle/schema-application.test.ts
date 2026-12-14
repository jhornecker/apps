import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import type { AdequationTechniqueApi, SchemaPropreApi } from '~/api/adequation.types'
import SchemasApplication from '~/components/notation/SchemasApplication.vue'
import { creerI18n } from '~/i18n/options'
import { completerSchema, vueDeApplication } from '~/utils/schema-application'
import type { DispositionApi } from '~/utils/schemas'

// UX-E22-F08 : schéma propre à une application, lu avec l'onglet technique (`graphe.propres`) et enregistré par `enregistrerSchemaApplication`.

const boite = (cle: string, x: number) => ({ cle, nom: cle.toUpperCase(), type: 'composant' as const, description: '', application: null, technologies: '', x, y: 40 })
const lien = (de: string, vers: string, libelle: string) => ({ de, vers, libelle, technologie: '', mode: null, x1: 0, y1: 0, x2: 0, y2: 0, via: null, lx: 0, ly: 0 })
const noeud = (cle: string, x: number) => ({ ...boite(cle, x), interne: true, l: 190, h: 88 })
const calcule = (liens: ReturnType<typeof lien>[]): DispositionApi => ({ largeur: 900, hauteur: 300, noeuds: [noeud('a', 40), noeud('b', 300), noeud('c', 560)], perimetre: null, liens })
const propre = (fluxAbsents: SchemaPropreApi['fluxAbsents'] = []): SchemaPropreApi => ({
  source: { niveau: 'c2', titre: 'C2 · Portail', origine: 'manuel', genereLe: '2026-12-14', elements: [boite('a', 100), boite('b', 300)], relations: [], face: 'actuel', genese: { origine: 'faits', le: '2026-12-10' }, revision: 3 },
  disposition: { ...calcule([]), noeuds: [noeud('a', 100), noeud('b', 300)] },
  revision: 3,
  derniereVersion: { genese: { origine: 'faits', le: '2026-12-10' }, le: '2026-12-14', origine: 'manuel', par: 'u-durand' },
  fluxAbsents,
})
const absent = { de: 'b', vers: 'c', deNom: 'B', versNom: 'C', libelle: 'Notifie', technologie: '', mode: 'evenement' as const }

describe('schéma d\'une application : mise en forme', () => {
  it('rien d\'enregistré : l\'éditeur part du schéma calculé, révision 0, sans cible', () => {
    const v = vueDeApplication('c2', 'Portail', calcule([lien('a', 'b', 'x')]), null, 'référentiel', '2026-12-14T10:00:00.000Z')
    expect(v?.source.elements.map((e) => [e.cle, e.x])).toEqual([['a', 40], ['b', 300], ['c', 560]])
    expect(v).toMatchObject({ revision: 0, cible: null, derniereVersion: { origine: 'faits', par: 'référentiel' } })
    expect(vueDeApplication('c2', 'Portail', null, null, 'référentiel', 'x')).toBeNull()
  })
  it('enregistré : source, disposition, révision et dernière version du serveur', () => {
    const v = vueDeApplication('c2', 'Portail', calcule([]), propre(), 'référentiel', 'x')
    expect(v).toMatchObject({ revision: 3, derniereVersion: { origine: 'manuel', par: 'u-durand' }, cible: null })
    expect(v?.disposition.noeuds[0]?.x).toBe(100)
  })
  it('« Ajouter au schéma » : les flux absents nommés par le serveur, et les boîtes qu\'ils touchent posées à une place libre', () => {
    const complet = completerSchema(calcule([lien('b', 'c', 'Notifie')]), propre([absent]))
    expect(complet.relations).toEqual([{ de: 'b', vers: 'c', libelle: 'Notifie', technologie: '', mode: 'evenement' }])
    expect(complet.elements.map((x) => x.cle)).toEqual(['a', 'b', 'c'])
  })
})

const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '#' }, slots['default']?.()) })
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink }, stubs: { Dialogue: true, SchemaApplicationEditeur: true, VueSchema: true } })
const ecrire = vi.fn<(c: string, m: string, corps: unknown) => Promise<unknown>>(async () => ({}))
beforeEach(() => {
  ecrire.mockClear()
  vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
})
afterEach(() => vi.unstubAllGlobals())

const geste = { permis: true, raison: null }
const gestes = { noter: geste, graphe: geste, validerGraphe: geste, schema: geste, exporter: geste, ouvrirNc: geste, propositions: geste, ncAOuvrir: 0 } as AdequationTechniqueApi['gestes']
const graphe = (p: SchemaPropreApi | null): AdequationTechniqueApi['graphe'] => ({
  graphe: { elements: [], echanges: [], contradictions: [], valideLe: null, validePar: null }, valide: false, contradictionsOuvertes: [], echangesEnQuestion: [],
  schemas: { c1: calcule([lien('b', 'c', 'Notifie')]), c2: null }, propres: { c1: p === null ? null : { ...p, source: { ...p.source, niveau: 'c1' } }, c2: null }, traits: { c1: null, c2: null },
}) as unknown as AdequationTechniqueApi['graphe']

describe('schéma d\'une application : fiche', () => {
  it('flux absents servis : signalés ; « Ajouter au schéma » enregistre avec la révision lue, puis la fiche se relit', async () => {
    const w = mount(SchemasApplication, { props: { id: 'APP-002', nom: 'Portail', graphe: graphe(propre([absent])), gestes, noms: { 'u-durand': { nom: 'Alice Durand', direction: null } } }, global: global() })
    expect(w.text()).toContain('1 flux du référentiel absent du schéma')
    expect(w.text()).toContain('Alice Durand')
    expect(w.text()).not.toContain('calculé du référentiel, pas la version modifiée')
    await w.findAll('button').find((b) => b.text() === 'Ajouter au schéma')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/enregistrerSchemaApplication', 'POST', expect.objectContaining({ id: 'APP-002', niveau: 'c1', revision: 3 }))
    const corps = ecrire.mock.calls[0]?.[2] as { contenu: { relations: { libelle: string }[] } }
    expect(corps.contenu.relations.map((r) => r.libelle)).toEqual(['Notifie'])
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('conflit de version : le message du serveur est affiché, rien n\'est relu', async () => {
    ecrire.mockRejectedValueOnce({ statusCode: 409, data: { erreur: { code: 'conflit_version', revision: 4, par: 'u-martin' } } })
    const w = mount(SchemasApplication, { props: { id: 'APP-002', nom: 'Portail', graphe: graphe(propre([absent])), gestes }, global: global() })
    await w.findAll('button').find((b) => b.text() === 'Ajouter au schéma')?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('modifié par quelqu\'un d\'autre')
    expect(w.emitted('change')).toBeUndefined()
  })
  it('sans le droit (geste schema refusé) : ni « Modifier le schéma » ni « Ajouter au schéma »', () => {
    const w = mount(SchemasApplication, { props: { id: 'APP-002', graphe: graphe(propre([absent])), gestes: { ...gestes, schema: { permis: false, raison: 'role' } } }, global: global() })
    expect(w.text()).not.toContain('Modifier le schéma')
    expect(w.text()).not.toContain('Ajouter au schéma')
  })
})
