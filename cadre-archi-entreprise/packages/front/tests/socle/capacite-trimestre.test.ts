import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import HistogrammeCapacite from '~/components/capacite/HistogrammeCapacite.vue'
import VueCapacitaireTrimestre from '~/components/capacite/VueCapacitaireTrimestre.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { creerI18n } from '~/i18n/options'
import PageRoadmap from '~/pages/roadmap.vue'
import { echelleHistogramme, ecartAvecSigne, situerSuite, tonVerdict, type PortefeuilleVueApi, type VueCapacitaireTrimestreApi } from '~/utils/capacite-trimestre'

const i18n = creerI18n()
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const libT = (q: string): string => `T${q.slice(-1)} ${q.slice(0, 4)}`
const libP = (c: string): string => c.charAt(0).toUpperCase() + c.slice(1)

const portefeuille = (code: string, composition: number[], besoins: number[], verdict: PortefeuilleVueApi['verdict'], soutenu = 10): PortefeuilleVueApi => {
  const dev = composition.reduce((s, n) => s + n, 0)
  const trimestres = T.map((trimestre, i) => {
    const besoin = besoins[i] ?? 0
    const au = besoin > dev
    return { trimestre, besoin, ecart: besoin - dev, auDessus: au, depassement: au ? besoin - dev : 0, engagement: i < 4 ? ('engagee' as const) : ('a_renouveler' as const) }
  })
  const pic = trimestres.reduce((m, q) => Math.max(m, q.depassement), 0)
  const nb = trimestres.filter((q) => q.auDessus).length
  return { portefeuille: code, enveloppe: { squads: composition.length, developpeurs: dev, composition }, trimestres, besoinSoutenu: soutenu, ecartSoutenu: dev - soutenu, trimestresAuDessus: nb, suiteAuDessus: nb, pic, verdict, coutSquads: 1_250_000 }
}
const digital = portefeuille('digital', [4, 4, 4, 4], [8, 29, 29, 20, 12], 'staffer_ou_supprimer', 22)
const finance = portefeuille('finance', [5, 4], [8, 8, 11, 8, 8, 4], 'allonger', 9)
const socle = portefeuille('socle', [5, 5, 5, 5], [21, 30, 10, 10], 'a_arbitrer', 18)
const vue = (surcharge: Partial<VueCapacitaireTrimestreApi> = {}): VueCapacitaireTrimestreApi => {
  const portefeuilles = [digital, finance, socle]
  return {
    exercice: 2027, fenetre: { annee: 2027, trimestres: T }, seuils: { seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3 }, portefeuilles,
    bandeau: {
      portefeuilles: portefeuilles.map((p) => ({ portefeuille: p.portefeuille, squads: p.enveloppe.squads, developpeurs: p.enveloppe.developpeurs, besoinSoutenu: p.besoinSoutenu, ecartSoutenu: p.ecartSoutenu, trimestresAuDessus: p.trimestresAuDessus, verdict: p.verdict, coutSquads: p.coutSquads })),
      squads: 10, developpeurs: 45, coutSquads: 2_500_000,
    },
    ...surcharge,
  }
}
const Chargement = { template: '<p class="chargement">…</p>' }
const Erreur = { emits: ['reessayer'], template: '<button class="erreur" @click="$emit(\'reessayer\')">erreur</button>' }
const monter = (props: { etat: 'chargement' | 'erreur' | 'pret'; vue?: VueCapacitaireTrimestreApi }) => mount(VueCapacitaireTrimestre, { props: { libelleTrimestre: libT, libellePortefeuille: libP, ...props }, global: { plugins: [i18n], components: { Carte, EtatVide }, stubs: { Chargement, Erreur } } })

describe('utils capacite-trimestre : géométrie, aucun calcul métier', () => {
  it('échelle : graduations rondes jusqu’au plus grand besoin ou à l’enveloppe', () => {
    expect(echelleHistogramme(digital)).toEqual({ max: 30, graduations: [0, 5, 10, 15, 20, 25, 30] })
    expect(echelleHistogramme(portefeuille('vide', [], [], 'dans_enveloppe')).graduations[0]).toBe(0)
  })
  it('situe la plus longue suite au-dessus de l’enveloppe', () => {
    expect(situerSuite(digital.trimestres)).toEqual({ debut: 1, longueur: 3 })
    expect(situerSuite(portefeuille('x', [20], [5, 5], 'dans_enveloppe').trimestres)).toBeNull()
  })
  it('ton et écart signé', () => {
    expect((['dans_enveloppe', 'allonger', 'a_arbitrer', 'staffer_ou_supprimer'] as const).map(tonVerdict)).toEqual(['conforme', 'attente', 'info', 'ecart'])
    const f = (v: number): string => String(v)
    expect([ecartAvecSigne(-6, f), ecartAvecSigne(2, f), ecartAvecSigne(0, f)]).toEqual(['−6', '+2', '0'])
  })
})

describe('histogramme d’un portefeuille', () => {
  const histo = (p: PortefeuilleVueApi) => mount(HistogrammeCapacite, { props: { portefeuille: p, libelleTrimestre: libT, libellePortefeuille: libP }, global: { plugins: [i18n] } })
  it('part au-dessus de l’enveloppe en rouge, enveloppe pleine puis pointillée, une seule couleur de barre', () => {
    const w = histo(digital)
    expect(w.findAll('rect.barre.depasse')).toHaveLength(3)
    expect(w.findAll('rect.barre:not(.depasse)')).toHaveLength(5)
    expect(w.findAll('line.enveloppe')).toHaveLength(2)
    expect(w.find('line.enveloppe.renouveler').exists()).toBe(true)
    expect(w.text()).toContain('enveloppe 16 dev · engagée 4 trimestres, à renouveler')
    expect(w.text()).toContain('3 trimestres au-dessus · pic +13 dev')
  })
  it('alternative accessible : un tableau avec tous les trimestres, le graphique est masqué aux lecteurs d’écran', () => {
    const w = histo(finance)
    expect(w.find('svg').attributes('aria-hidden')).toBe('true')
    expect(w.find('caption').text()).toBe('Besoin en développeurs par trimestre, portefeuille Finance')
    const lignes = w.findAll('tbody tr')
    expect(lignes).toHaveLength(8)
    expect(lignes[2]?.text()).toContain('T3 2027')
    expect(lignes[2]?.text()).toContain('11')
    expect(lignes[2]?.text()).toContain('+2')
    expect(lignes[4]?.text()).toContain('À renouveler')
  })
  it('dans l’enveloppe : ni cadre ni rouge', () => {
    const w = histo(portefeuille('data', [5], [3, 4], 'dans_enveloppe'))
    expect(w.find('.cadre-suite').exists()).toBe(false)
    expect(w.find('rect.depasse').exists()).toBe(false)
  })
})

describe('vue capacitaire au trimestre', () => {
  it('bandeau sombre : squads, besoin soutenu, écart par portefeuille, trimestres au-dessus, coût', () => {
    const recap = monter({ etat: 'pret', vue: vue() }).find('.recap')
    expect(recap.text()).toContain('Squads en enveloppe')
    expect(recap.text()).toContain('45 dev · 4 à 5 par squad')
    expect(recap.text()).toContain('Besoin soutenu FY2027')
    expect(recap.text()).toContain('Digital 22 · Finance 9 · Socle 18')
    expect(recap.text()).toContain('Digital −6')
    expect(recap.text()).toContain('Finance 0 · Socle +2')
    expect(recap.text()).toContain('Trimestres au-dessus de l\'enveloppe')
    expect(recap.text()).toContain('3 Digital · 1 Finance · 2 Socle')
    expect(recap.text()).toContain('2,5 M€')
  })
  it('une tuile de verdict par portefeuille, libellés i18n pour les quatre verdicts', () => {
    const tuiles = monter({ etat: 'pret', vue: vue() }).findAll('.tuile')
    expect(tuiles.map((x) => x.attributes('data-verdict'))).toEqual(['staffer_ou_supprimer', 'allonger', 'a_arbitrer'])
    expect(tuiles[0]?.text()).toContain('Staffer ou supprimer')
    expect(tuiles[0]?.text()).toContain('3 trimestres au-dessus · pic +13 dev')
    expect(tuiles[1]?.text()).toContain('Allonger l\'initiative')
    expect(tuiles[1]?.text()).toContain('1 trimestre au-dessus · pic +2 dev')
    expect(tuiles[2]?.text()).toContain('À arbitrer : décaler ou staffer')
    const data = portefeuille('data', [5], [3], 'dans_enveloppe')
    const bandeau = { portefeuilles: [{ portefeuille: 'data', squads: 1, developpeurs: 5, besoinSoutenu: 3, ecartSoutenu: 2, trimestresAuDessus: 0, verdict: 'dans_enveloppe' as const, coutSquads: null }], squads: 1, developpeurs: 5, coutSquads: null }
    const sans = monter({ etat: 'pret', vue: vue({ portefeuilles: [data], bandeau }) })
    expect(sans.find('.tuile').text()).toContain('Dans l\'enveloppe')
    expect(sans.find('.tuile').text()).toContain('Aucun trimestre au-dessus')
    expect(sans.find('.recap').text()).toContain('Non paramétré')
  })
  it('un histogramme par portefeuille, avec la composition des squads dans l’en-tête', () => {
    const w = monter({ etat: 'pret', vue: vue() })
    expect(w.findAllComponents(HistogrammeCapacite)).toHaveLength(3)
    expect(w.find('[data-portefeuille="digital"]').text()).toContain('Portefeuille Digital')
    expect(w.find('[data-portefeuille="digital"]').text()).toContain('4 squads (4 + 4 + 4 + 4) · 16 dev')
    expect(w.find('[data-portefeuille="finance"]').text()).toContain('2 squads (5 + 4) · 9 dev')
    expect(w.find('[data-portefeuille="finance"]').text()).toContain('1 trimestre au-dessus de l\'enveloppe')
  })
  it('règle de lecture avec les seuils du serveur ; aucun bouton d’action (aide à la décision)', () => {
    const w = monter({ etat: 'pret', vue: vue({ seuils: { seuilAllongerTrimestres: 1, seuilStafferTrimestres: 4 } }) })
    expect(w.text()).toContain('Règle de lecture')
    expect(w.text()).toContain('4 trimestres ou plus : staffer')
    expect(w.find('button').exists()).toBe(false)
  })
  it('états : chargement, erreur (réessayer), vide', async () => {
    expect(monter({ etat: 'chargement' }).find('.chargement').exists()).toBe(true)
    const e = monter({ etat: 'erreur' })
    await e.find('.erreur').trigger('click')
    expect(e.emitted('reessayer')).toHaveLength(1)
    expect(monter({ etat: 'pret', vue: vue({ portefeuilles: [] }) }).text()).toContain('Aucun portefeuille à afficher')
  })
})

describe('roadmap : bouton Capacité', () => {
  const lire = vi.fn()
  let actives: string[] = ['architecture']
  const vueRoadmap = () => ({
    etat: 'simulee', raisons: { simules: [], nonArbitres: [] }, composition: null,
    choix: [{ portefeuille: 'digital', scenarios: [] }], selection: [{ portefeuille: 'digital', choix: 'souhaite' }],
    fenetre: { annee: 2027, trimestres: T, annees: [2026, 2027, 2028] }, filtres: { origine: null, maturite: null, priorite: null }, affichees: 0, total: 0, masquees: 0,
    bandes: [{ portefeuille: 'digital', source: { type: 'souhaite' }, elu: null, alerte: null, lignes: 1, lignesMetro: 1, horsFenetre: 0, barres: [] }],
    insights: { simplifiee: { bandeau: [], lecture: [] }, dependances: { bandeau: [], lecture: [] } }, correspondances: [], noeuds: [], flux: { portefeuilles: [], cellules: [], centre: null },
  })
  const page = () => mount(PageRoadmap, { global: { plugins: [i18n], components: { Carte }, stubs: { NuxtLink: true, Chargement, Erreur } } })
  const lectures = (): string[] => lire.mock.calls.map((c) => String(c[0])).filter((c) => c.startsWith('capacite/'))
  beforeEach(() => {
    lire.mockReset()
    actives = ['architecture']
    lire.mockImplementation(async (chemin: string) => {
      if (chemin.startsWith('budget/')) throw new Error('hors périmètre de ce test')
      return chemin.startsWith('capacite/vue-trimestre') ? vue() : vueRoadmap()
    })
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => actives), charger: async () => undefined, active: (e: string) => actives.includes(e) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: [], portefeuilles: [{ code: 'digital', libelle: 'Digital' }] })), charger: async () => undefined, libelle: libP }))
    vi.stubGlobal('useRoute', () => ({ query: {} }))
    vi.stubGlobal('navigateTo', vi.fn())
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it.each([[['architecture']], [['architecture', 'capacite']], [['architecture', 'budget']]])('extensions %j : pas de bascule Planning / Capacité, aucune lecture', async (a) => {
    actives = a
    const w = page()
    await flushPromises()
    expect(w.text()).not.toContain('Planning')
    expect(w.findAll('.entete [role="radio"]')).toHaveLength(0)
    expect(lectures()).toEqual([])
  })
  it('extensions Capacité et Budget : Planning / Capacité (pas de bouton Budget) ; la bascule lit la vue au trimestre', async () => {
    actives = ['architecture', 'capacite', 'budget']
    const w = page()
    await flushPromises()
    expect(w.findAll('.entete [role="radio"]').map((r) => r.text())).toEqual(['Planning', 'Capacité'])
    expect(w.text()).not.toContain('Budget')
    expect(lectures()).toEqual([])
    await w.findAll('.entete [role="radio"]')[1]?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('capacite/vue-trimestre?selection=digital%3Asouhaite&annee=2027')
    expect(w.text()).toContain('Staffer ou supprimer')
    expect(w.findAll('.entete select')).toHaveLength(1)
    await w.findAll('.entete [role="radio"]')[0]?.trigger('click')
    await flushPromises()
    expect(w.text()).not.toContain('Règle de lecture')
    expect(w.findAll('.entete select')).toHaveLength(4)
  })
  it('erreur de lecture : dite, l’écran reste utilisable', async () => {
    actives = ['architecture', 'capacite', 'budget']
    lire.mockImplementation(async (chemin: string) => {
      if (chemin.startsWith('capacite/vue-trimestre') || chemin.startsWith('budget/')) throw new Error('indisponible')
      return vueRoadmap()
    })
    const w = page()
    await flushPromises()
    await w.findAll('.entete [role="radio"]')[1]?.trigger('click')
    await flushPromises()
    expect(w.findComponent(VueCapacitaireTrimestre).props('etat')).toBe('erreur')
  })
})
