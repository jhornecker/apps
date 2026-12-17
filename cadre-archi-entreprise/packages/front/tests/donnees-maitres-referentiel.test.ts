import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import type { FicheDonneeMaitreApi } from '~/api/donnees-maitres.types'
import EditeurCirculation from '~/components/donnees-maitres/EditeurCirculation.vue'
import PaletteCirculation from '~/components/donnees-maitres/PaletteCirculation.vue'
import RechercheApplication from '~/components/schemas/RechercheApplication.vue'
import { messages } from '~/i18n/messages'
import { boitesNonRattachees, CLE_CENTRE, estNonRattachee, habillageEtat, maitresDuGraphe } from '~/utils/donnees-maitres'
import type { EtatSchema } from '~/utils/editeur-schema'

const boite = (cle: string, nom: string, type: string, application: string | null, x: number, y: number) => ({ cle, nom, type, description: '', application, technologies: '', x, y })
const textes = { role: (r: string): string => r, maitre: '★ Maître', applications: (n: number) => `${String(n)} applications`, nonRattachee: 'non rattachée' }
const graphe = (): EtatSchema => ({
  elements: [
    boite(CLE_CENTRE, 'Commande', 'systeme', null, 320, 150),
    boite('APP-002', 'Portail distributeurs', 'application', 'APP-002', 20, 180),
    boite('libre', 'Outil maison', 'application', null, 20, 330),
    boite('ext', 'Transporteur', 'externe', null, 620, 30),
  ],
  relations: [],
})

describe('boîtes non rattachées au référentiel', () => {
  it('seule une boîte d\'application sans fiche est non rattachée (ni la donnée, ni une boîte externe, ni une boîte liée)', () => {
    expect(graphe().elements.filter(estNonRattachee).map((e) => e.cle)).toEqual(['libre'])
    expect(boitesNonRattachees(graphe())).toHaveLength(1)
  })
  it('la dernière ligne de la boîte dit « non rattachée » à la place de l\'identifiant ; une boîte liée garde son identifiant', () => {
    const h = habillageEtat(graphe(), [], textes)
    expect(h.types['libre']).toBe('non rattachée')
    expect(h.types['APP-002']).toBe('APP-002')
    expect(h.types['ext']).toBeUndefined()
    expect(h.types[CLE_CENTRE]).toBe('3 applications')
  })
  it('sans le libellé, l\'habillage reste celui d\'avant', () => {
    const sans = { role: textes.role, maitre: textes.maitre, applications: textes.applications }
    expect(habillageEtat(graphe(), [], sans).types['libre']).toBeUndefined()
  })
  it('un maître sur une boîte non rattachée porte la mention', () => {
    expect(maitresDuGraphe(graphe(), ['libre', 'APP-002']).map((m) => [m.cle, m.nonRattachee])).toEqual([['APP-002', false], ['libre', true]])
  })
})

describe('palette de la circulation', () => {
  const i18n = createI18n({ legacy: false, locale: 'fr', messages })
  const monter = (nonRattachees: number) => mount(PaletteCirculation, {
    global: { plugins: [i18n] }, props: { peutEcrire: true, details: {}, nonRattachees, choisie: null, maitres: [] },
  })
  it('propose le référentiel et ajoute une application choisie', async () => {
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: async () => ({}), flux: async () => new Response(), oublier: () => undefined }))
    const w = monter(0)
    expect(w.text()).toContain('Depuis le référentiel')
    const r = { id: 'APP-003', titre: 'Entrepôt de données', statut: '', type: 'application' }
    w.findComponent(RechercheApplication).vm.$emit('choisi', r)
    expect(w.emitted('reference')?.[0]).toEqual([r])
    await w.findAll('button.entree')[1]?.trigger('click')
    expect(w.emitted('ajouter')?.[0]).toEqual(['externe'])
  })
  it('alerte « N boîtes non rattachées » seulement s\'il y en a', () => {
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: async () => ({}), flux: async () => new Response(), oublier: () => undefined }))
    expect(monter(0).find('.alerte').exists()).toBe(false)
    expect(monter(1).find('.alerte').text()).toContain('1 boîte non rattachée au référentiel')
    expect(monter(3).find('.alerte').text()).toContain('3 boîtes non rattachées au référentiel')
  })
})

describe('éditeur de circulation : lien au référentiel', () => {
  const i18n = createI18n({ legacy: false, locale: 'fr', messages })
  const geste = { permis: true, raison: null }
  const disposition = { noeuds: [], liens: [] }
  const fiche = (): FicheDonneeMaitreApi => ({
    id: 'DM-02', titre: 'Commande', description: '', resume: '', domaine: 'Ventes', statut: 'active', etat: 'aucun', maitres: [], comptes: { cree: 0, modifie: 0, lit: 0 }, applications: 1,
    circulation: {
      elements: [boite(CLE_CENTRE, 'Commande', 'systeme', null, 320, 150), boite('portail', 'Portail', 'application', 'APP-002', 20, 180), boite('libre', 'Outil maison', 'application', null, 20, 330)],
      relations: [], revision: 3, genese: null, maitres: [], disposition: disposition as never, roles: [],
    },
    cible: null, ecart: null, derniereVersion: { le: '2026-12-01', par: 'archi' },
    gestes: { modifier: geste, enregistrer: geste, proposerMiseEnPage: geste, retirer: geste, restaurer: geste },
  }) as unknown as FicheDonneeMaitreApi
  beforeEach(() => {
    vi.stubGlobal('useApi', () => ({
      lire: async (chemin: string) => (chemin.startsWith('notation/parc') ? { lignes: [{ application: 'APP-002', titre: 'Portail distributeurs', time: { decide: null, propose: 'migrate' }, criticite: 'haute' }] } : []),
      ecrire: async () => ({}), flux: async () => new Response(), oublier: () => undefined,
    }))
  })
  /** L'éditeur s'ouvre en consultation : « Modifier le graphe » passe en édition (comme les schémas C1/C2). */
  const monter = () => {
    const w = mount(EditeurCirculation, { global: { plugins: [i18n] }, props: { fiche: fiche() } })
    void w.findAll('button').find((b) => b.text().includes('Modifier le graphe'))?.trigger('click')
    return w
  }

  it('compte les boîtes non rattachées, les marque sur la toile et charge les titres du référentiel', async () => {
    const w = monter()
    await flushPromises()
    expect(w.find('.alerte').text()).toContain('1 boîte non rattachée au référentiel')
    expect(w.find('svg.toile').text()).toContain('non rattachée')
    expect(w.find('svg.toile').text()).toContain('APP-002')
  })
  it('ajouter depuis le référentiel crée une boîte application rattachée, au titre du référentiel', async () => {
    const w = monter()
    await flushPromises()
    w.findComponent(RechercheApplication).vm.$emit('choisi', { id: 'APP-005', titre: 'Entrepôt de données', statut: '', type: 'application' })
    await flushPromises()
    expect(w.find('.alerte').text()).toContain('1 boîte non rattachée')
    expect(w.find('svg.toile').text()).toContain('Entrepôt de données')
    expect(w.find('svg.toile').text()).toContain('APP-005')
  })
  it('une boîte libre ajoutée est aussitôt signalée', async () => {
    const w = monter()
    await flushPromises()
    await w.findAll('button.entree')[0]?.trigger('click')
    expect(w.find('.alerte').text()).toContain('2 boîtes non rattachées au référentiel')
  })
  it('une boîte ajoutée est posée en vue, sélectionnée, le champ Nom ouvert ; sans nom elle bloque l\'enregistrement, avec un nom l\'enregistrement part', async () => {
    const ecrits: { chemin: string; corps?: unknown }[] = []
    vi.stubGlobal('useApi', () => ({
      lire: async (chemin: string) => (chemin.startsWith('notation/parc') ? { lignes: [] } : []),
      ecrire: async (chemin: string, _methode: string, corps?: unknown) => { ecrits.push({ chemin, corps }); return { revision: 4 } },
      flux: async () => new Response(), oublier: () => undefined,
    }))
    const w = mount(EditeurCirculation, { global: { plugins: [i18n] }, props: { fiche: fiche() }, attachTo: document.body })
    await w.findAll('button').find((b) => b.text().includes('Modifier le graphe'))?.trigger('click')
    await flushPromises()
    await w.findAll('button.entree')[0]?.trigger('click')
    await flushPromises()
    const champ = document.querySelector('[id^="nom-"] input, input[id^="nom-"]') as HTMLInputElement | null
    expect(champ).not.toBeNull()
    expect(document.activeElement).toBe(champ)
    const enregistrer = () => w.findAll('.barre button').find((b) => b.text() === 'Enregistrer')
    expect(enregistrer()?.attributes('disabled')).toBeDefined()
    const bouton = w.findAll('.erreurs button').find((b) => b.text().includes('sans nom'))
    expect(bouton?.text()).toContain('Application')
    if (champ === null) throw new Error('champ Nom absent')
    champ.value = 'Outil neuf'
    champ.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    expect(w.findAll('.erreurs button')).toHaveLength(0)
    expect(enregistrer()?.attributes('disabled')).toBeUndefined()
    await enregistrer()?.trigger('click')
    await flushPromises()
    const envoi = ecrits.find((c) => c.corps !== undefined && JSON.stringify(c.corps).includes('Outil neuf'))
    expect(envoi).toBeDefined()
    const elements = (envoi?.corps as { contenu: { elements: { cle: string; nom: string; y: number }[] } }).contenu.elements
    expect(elements.every((x) => x.nom.trim() !== '')).toBe(true)
    // en vue : la boîte ajoutée n'est pas sous la plus basse des boîtes existantes (y = 330)
    expect(elements.find((x) => x.nom === 'Outil neuf')?.y).toBeLessThan(330)
    expect(w.emitted('enregistre')).toHaveLength(1)
    w.unmount()
  })
  it('s\'ouvre en consultation ; « Modifier le graphe » passe en édition, « Fermer sans enregistrer » demande à la fiche de repartir de ce qu\'elle sert', async () => {
    const w = mount(EditeurCirculation, { global: { plugins: [i18n] }, props: { fiche: fiche() } })
    await flushPromises()
    const textes = () => w.findAll('.barre button').map((b) => b.text())
    expect(textes()).toContain('✎ Modifier le graphe')
    expect(textes()).not.toContain('Enregistrer')
    expect(textes()).not.toContain('⇪ Importer une image ou une diapo')
    await w.findAll('.barre button').find((b) => b.text() === '✎ Modifier le graphe')?.trigger('click')
    expect(textes()).toContain('Enregistrer')
    expect(textes()).not.toContain('✎ Modifier le graphe')
    await w.findAll('.barre button').find((b) => b.text() === 'Fermer sans enregistrer')?.trigger('click')
    expect(w.emitted('fermer')).toHaveLength(1)
  })
})
