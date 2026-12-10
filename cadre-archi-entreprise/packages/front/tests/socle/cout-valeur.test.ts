/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import CoutValeurCampagne from '~/components/budget/campagne/CoutValeurCampagne.vue'
import EtapeArbitrer from '~/components/budget/campagne/EtapeArbitrer.vue'
import { creerI18n } from '~/i18n/options'
import { CADRE_CV, coutMax, echelleCv, graduationsCv, marqueCv, urlCoutValeur, type CoutValeurApi } from '~/utils/cout-valeur'
import { criteresCampagneDeRequete, requeteDeCriteresCampagne, urlGrilleCampagne, type CriteresCampagneApi } from '~/utils/grille-campagne'
import * as F from './cout-valeur-fixtures'

// UX-E08-F04 : vue Coût × valeur de l'étape Arbitrer. Les données sont les sorties du serveur (cout-valeur-fixtures, générées) ; le front ne fait que placer.
const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (_, { slots }) => () => h('a', { href: '#' }, slots['default']?.()) })
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink }, stubs: { GrilleCampagne: GrilleStub } })
const GrilleStub = defineComponent({ name: 'GrilleStub', emits: ['criteres'], setup: () => () => h('div', { class: 'grille-stub' }) })
const LIBELLES: Record<string, string> = { dig: 'Digital', fin: 'Finance', dat: 'Data' }
const libelle = (c: string): string => LIBELLES[c] ?? c
const net = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()

let lire: ReturnType<typeof vi.fn<(c: string) => Promise<unknown>>>
beforeEach(() => {
  lire = vi.fn(async (c: string) => (c.includes('portefeuille=dig') ? F.t1Digital : c.includes('EXE-2027-A') ? F.annuelle : F.t1))
  vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
})
afterEach(() => vi.unstubAllGlobals())

const props = (s: Partial<{ campagne: string; portefeuille: string | null; version: object }> = {}) => ({ campagne: 'EXE-2027-T1', version: {}, portefeuille: null, nom: 'T1 2027', portee: 'Digital, Data', libelle, ...s })

describe('géométrie du nuage (seul calcul du front)', () => {
  it('abscisse : 12 % au-delà du plus grand coût, au demi-million ; ordonnée de 1 à 5 ; graduations', () => {
    expect(coutMax(F.t1.points)).toBe(3_500_000)
    expect(coutMax([])).toBe(1_000_000)
    const e = echelleCv(F.t1.points)
    expect([e.x(0), e.x(3_500_000), e.y(1), e.y(5)]).toEqual([CADRE_CV.x0, CADRE_CV.x1, CADRE_CV.y1, CADRE_CV.y0])
    const g = graduationsCv(e)
    expect(g.couts.map((c) => c.euros)).toEqual([0, 1_000_000, 2_000_000, 3_000_000])
    expect(g.valeurs.map((v) => v.n)).toEqual([1, 2, 3, 4, 5])
  })
  it('forme et teinte par rang dans les options du filtre ; URL de la vue', () => {
    // Rang dans l'exercice (RG-CXV-08) : Digital rond bleu, Finance triangle ocre, Data carré vert, quelle que soit la campagne ; sans portefeuille : neutre.
    expect(F.t1.ordrePortefeuilles).toEqual(F.annuelle.ordrePortefeuilles)
    const ordre = F.t1.ordrePortefeuilles
    expect(['dig', 'fin', 'dat'].map((c) => marqueCv(ordre, c))).toEqual([{ forme: 'rond', teinte: 1 }, { forme: 'triangle', teinte: 2 }, { forme: 'carre', teinte: 3 }])
    expect([marqueCv(ordre, null), marqueCv(ordre, 'inconnu')]).toEqual([{ forme: 'rond', teinte: 0 }, { forme: 'rond', teinte: 0 }])
    expect(urlCoutValeur('EXE-2027-T1', null)).toBe('budget/campagnes/EXE-2027-T1/cout-valeur')
    expect(urlCoutValeur('EXE-2027-T1', 'dig')).toBe('budget/campagnes/EXE-2027-T1/cout-valeur?portefeuille=dig')
  })
  it('critères dans l’URL : `presentation` et `portefeuille` vont dans la page, jamais à la grille', () => {
    const c = criteresCampagneDeRequete({ presentation: 'cout_valeur', portefeuille: 'dig', tri: 'build:asc' })
    expect(c).toEqual({ affichage: 'classique', tri: { colonne: 'build', sens: 'asc' }, presentation: 'cout_valeur', portefeuille: 'dig' })
    expect(requeteDeCriteresCampagne(c)).toEqual({ tri: 'build:asc', presentation: 'cout_valeur', portefeuille: 'dig' })
    expect(urlGrilleCampagne('EXE-2027-T1', c)).toBe('budget/campagnes/EXE-2027-T1/grille?tri=build%3Aasc')
    expect(criteresCampagneDeRequete({ presentation: 'autre', portefeuille: '' })).toEqual({ affichage: 'classique', tri: null })
  })
})

describe('vue Coût × valeur', () => {
  const monter = async (s: Parameters<typeof props>[0] = {}) => {
    const w = mount(CoutValeurCampagne, { props: props(s), global: global(), attachTo: document.body })
    await flushPromises()
    return w
  }
  it('lit la vue de la campagne ; points pleins (retenus) et creux ; effectifs, médiane et seuil rendus par le serveur', async () => {
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-T1/cout-valeur')
    expect(w.findAll('g.marque path.plein')).toHaveLength(5)
    expect(w.findAll('g.marque path.creux')).toHaveLength(1)
    expect(w.get('.marque[data-id="INI-020"] path').classes()).toContain('creux')
    const texte = net(w.get('svg.nuage').text())
    for (const q of ['Quick wins (2)', 'Projets majeurs (2)', 'Petits gains (1)', 'À questionner (1)', 'coût médian 600 K€', 'valeur 3,0']) expect(texte).toContain(q)
    expect(w.text()).toContain('plein : retenue')
    w.unmount()
  })
  it('chaque point est un bouton focalisable, décrit, avec son infobulle ; clic et clavier ouvrent la fiche', async () => {
    const w = await monter()
    const b = w.get('button.point[data-id="INI-015"]')
    expect(b.attributes('aria-label')).toBe('INI-015 Tableau de bord du risque, Data, 400 K€, valeur 3,0 sur 5, Quick wins, retenue')
    await b.trigger('focusin')
    expect(net(w.get('[role="tooltip"]').text())).toContain('Valeur 3,0 / 5')
    expect(net(w.get('[role="tooltip"]').text())).toContain('métier 4 · urgence 3 · risque 3 · levier 2')
    await b.trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['INI-015']])
    w.unmount()
  })
  it('non placées listées (ouvrent la fiche) ; tableau équivalent par ID, avec les non placées', async () => {
    const w = await monter()
    expect(net(w.get('.non-placees').text())).toBe('Non placée (aucune note de valeur) : INI-024 Assistant conversationnel client')
    await w.get('.non-placees button').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['INI-024']])
    const lignes = w.findAll('details tbody tr')
    expect(lignes.map((l) => l.find('button').text())).toEqual(['INI-001', 'INI-006', 'INI-012', 'INI-015', 'INI-018', 'INI-020', 'INI-024'])
    const cellules = (i: number) => lignes[i]?.findAll('td, th').map((c) => net(c.text()))
    expect(cellules(0)).toEqual(['INI-001 Portail self-service distributeurs', 'Digital', '3 100', '3,5', 'Projets majeurs', '4 · 3 · 2 · 5', 'oui'])
    expect(cellules(6)?.slice(3)).toEqual(['—', 'non placée', '— · — · — · —', 'non'])
    w.unmount()
  })
  it('filtre portefeuille : options du serveur, choix émis ; relu au changement de filtre ou de grille, le dernier appel gagne', async () => {
    const w = await monter()
    const radios = w.findAll('[role="radiogroup"] [role="radio"]')
    expect(radios.map((r) => r.text())).toEqual(['Tous', 'Digital', 'Data'])
    await radios[1]?.trigger('click')
    expect(w.emitted('portefeuille')).toEqual([['dig']])
    let finir: (v: unknown) => void = () => undefined
    lire.mockImplementationOnce(() => new Promise((r) => { finir = r }))
    await w.setProps({ portefeuille: 'dig' })
    await w.setProps({ version: {} })
    await flushPromises()
    finir(F.t1)
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('budget/campagnes/EXE-2027-T1/cout-valeur?portefeuille=dig')
    expect(net(w.get('svg.nuage').text())).toContain('coût médian 900 K€')
    w.unmount()
  })
  it('annuelle : légende « retenue ou projetée », projetées pleines', async () => {
    const w = await monter({ campagne: 'EXE-2027-A' })
    expect(w.text()).toContain('plein : retenue ou projetée')
    expect(w.get('.marque[data-id="INI-022"] path').classes()).toContain('plein')
    expect(w.get('button.point[data-id="INI-022"]').attributes('aria-label')).toContain('projetée')
    w.unmount()
  })
  it('teinte et forme stables d’une campagne à l’autre (M1) ; sans portefeuille : marque neutre (m1)', async () => {
    const t1 = await monter()
    const a = await monter({ campagne: 'EXE-2027-A' })
    const marque = (w: typeof t1, id: string) => w.get(`.marque[data-id="${id}"] path`).classes().find((c) => c.startsWith('teinte-'))
    expect([marque(t1, 'INI-006'), marque(a, 'INI-006'), marque(a, 'INI-009'), marque(t1, 'INI-001')]).toEqual(['teinte-3', 'teinte-3', 'teinte-2', 'teinte-1'])
    t1.unmount()
    a.unmount()
    const premier = F.t1.points[0]
    if (premier === undefined) throw new Error('fixture vide')
    lire.mockResolvedValueOnce({ ...F.t1, points: [{ ...premier, portefeuille: null }] })
    const s = await monter()
    expect(s.get('g.marque path').classes()).toContain('teinte-0')
    expect(s.get('button.point').attributes('aria-label')).toContain('Sans portefeuille')
    s.unmount()
  })
  it('vue vide ou en erreur', async () => {
    const vide: CoutValeurApi = { ...F.t1, points: [], nonPlacees: [], medianeCout: null }
    lire.mockResolvedValueOnce(vide)
    const w = await monter()
    expect(w.text()).toContain('Aucune initiative dans cette campagne.')
    expect(w.find('details').exists()).toBe(false)
    lire.mockRejectedValueOnce(new Error('panne'))
    const e = await monter({ campagne: 'EXE-2027-S1' })
    expect(e.text()).toContain('La vue Coût × valeur n\'a pas pu être lue.')
  })
})

describe('étape Arbitrer : interrupteur Coût × valeur / Grille', () => {
  const monter = (criteres: CriteresCampagneApi = { affichage: 'classique', tri: null }) =>
    mount(EtapeArbitrer, { props: { grille: F.grilleT1, criteres, nom: 'T1 2027', portee: 'Digital, Data', libelle, edition: false }, global: global() })
  it('Coût × valeur par défaut (la vue principale) ; choisir Grille émet la présentation, en gardant les critères', async () => {
    const w = monter({ affichage: 'portefeuille', tri: null })
    await flushPromises()
    expect(w.find('.grille-stub').exists()).toBe(false)
    expect(w.findComponent(CoutValeurCampagne).exists()).toBe(true)
    const vue = w.get('[aria-label="Vue de l\'étape Arbitrer"]')
    await vue.findAll('[role="radio"]')[1]?.trigger('click')
    expect(w.emitted('criteres')).toEqual([[{ affichage: 'portefeuille', tri: null, presentation: 'grille' }]])
  })
  it('Coût × valeur : la vue est montée ; filtre et retour à la grille passent par les critères ; la grille garde le filtre quand elle trie', async () => {
    const w = monter({ affichage: 'classique', tri: null, portefeuille: 'dig' })
    await flushPromises()
    expect(w.find('.grille-stub').exists()).toBe(false)
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-T1/cout-valeur?portefeuille=dig')
    w.findComponent(CoutValeurCampagne).vm.$emit('portefeuille', null)
    await w.get('[aria-label="Vue de l\'étape Arbitrer"]').findAll('[role="radio"]')[1]?.trigger('click')
    expect(w.emitted('criteres')).toEqual([[{ affichage: 'classique', tri: null }], [{ affichage: 'classique', tri: null, presentation: 'grille', portefeuille: 'dig' }]])
    await w.setProps({ criteres: { affichage: 'classique', tri: null, presentation: 'grille', portefeuille: 'dig' } })
    await nextTick()
    w.findComponent(GrilleStub).vm.$emit('criteres', { affichage: 'classique', tri: { colonne: 'build', sens: 'asc' } })
    expect(w.emitted('criteres')?.[2]).toEqual([{ affichage: 'classique', tri: { colonne: 'build', sens: 'asc' }, presentation: 'grille', portefeuille: 'dig' }])
  })
})
