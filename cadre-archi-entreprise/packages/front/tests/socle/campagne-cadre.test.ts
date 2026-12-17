import { flushPromises, mount } from '@vue/test-utils'
import { computed, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BarreCampagne from '~/components/budget/BarreCampagne.vue'
import ListeAffichages from '~/components/budget/ListeAffichages.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import EtapeArbitrage from '~/components/budget/campagne/EtapeArbitrage.vue'
import { creerI18n } from '~/i18n/options'
import { vueLivree, VUES_CAMPAGNE } from '~/utils/campagne'
import { fixerMode, remettreCookies } from '../cookies'
import { RESUME_EXERCICE, LIBELLES_PORTEFEUILLES, synthesesSansCampagne } from './budget-fixtures'
import { grilleT1, syntheseAnnuelle, synthesesAvecCampagnes, syntheseT1 } from './grille-campagne-fixtures'

const i18n = creerI18n()
const global = { plugins: [i18n], components: { EtatVide, Chargement, Erreur } }
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c

describe('vues de la campagne (V8-2)', () => {
  it('les quatre vues sont livrées (L5), la clôture aussi (L11) ; une vue inconnue ouvre la grille', () => {
    expect(VUES_CAMPAGNE.filter((v) => v.livree).map((v) => v.cle)).toEqual(['grille', 'simplifiee', 'capacitaire', 'budget', 'cloture'])
    for (const v of ['grille', 'simplifiee', 'capacitaire', 'budget', 'cloture']) expect(vueLivree(v)).toBe(v)
    for (const v of ['nimporte', undefined, 3]) expect(vueLivree(v)).toBe('grille')
  })
})

describe('ListeAffichages : les affichages du Planning (F17 Q4, E26)', () => {
  const entrees = async (w: ReturnType<typeof mount>) => { await w.get('[data-testid="affichage-courant"]').trigger('click'); return w.findAll('[role="menuitemradio"]').map((b) => [b.get('strong').text().replace('✓', '').trim(), b.get('span:not([aria-hidden])').text()]) }
  it('Simplifiée, Budget, Charge des équipes, chacune avec sa ligne ; plus de Grille ni de Roadmap', async () => {
    const avec = mount(ListeAffichages, { props: { vue: 'simplifiee', avecCapacite: true }, global })
    expect(avec.get('[data-testid="affichage-courant"]').text()).toBe('Simplifiée ▾')
    expect(await entrees(avec)).toEqual([['Simplifiée', 'une barre par initiative (par défaut)'], ['Budget', 'les k€ par trimestre'], ['Charge des équipes', 'le monde demandé par trimestre']])
    expect(avec.find('button[data-cle="grille"]').exists()).toBe(false)
  })
  it('Charge des équipes seulement avec la capacité', async () => {
    const sans = mount(ListeAffichages, { props: { vue: 'simplifiee', avecCapacite: false }, global })
    expect((await entrees(sans)).map((s) => s[0])).toEqual(['Simplifiée', 'Budget'])
  })
  it('une entrée annonce son choix et ferme la liste', async () => {
    const w = mount(ListeAffichages, { props: { vue: 'simplifiee', avecCapacite: false }, global })
    await w.get('[data-testid="affichage-courant"]').trigger('click')
    await w.find('button[data-cle="budget"]').trigger('click')
    expect(w.emitted('choisir')).toEqual([['budget']])
    expect(w.find('[role="menu"]').exists()).toBe(false)
  })
})

describe('BarreCampagne : lecture, édition, snapshot', () => {
  const monter = (props: Record<string, unknown>) => mount(BarreCampagne, { props: { compteur: 3, modifiable: true, avecSnapshot: true, ...props }, global })
  it('le bouton Snapshot est grisé en lecture, actif en édition', () => {
    fixerMode('lecture')
    expect(monter({}).get('[data-testid="prendre-snapshot"]').attributes('disabled')).toBeDefined()
    fixerMode('edition')
    expect(monter({}).get('[data-testid="prendre-snapshot"]').attributes('disabled')).toBeUndefined()
  })
  it('exercice clos : la bascule d\'édition et le snapshot sont désactivés', () => {
    fixerMode('edition')
    const w = monter({ clos: true, modifiable: false })
    expect(w.findAll('[data-testid="bascule-edition"] button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(w.get('[data-testid="prendre-snapshot"]').attributes('disabled')).toBeDefined()
  })
})


describe('étape Arbitrage de l\'exercice : Tableau / Planning et campagne courante (UX-E04-F17, UX-E25-F03)', () => {
  beforeEach(() => { vi.unstubAllGlobals(); remettreCookies(); document.body.innerHTML = '' })
  /** L'exercice 2028 reçoit les mêmes réponses que 2027, aux identifiants près. */
  const pour = <T>(chemin: string, x: T): T => (chemin.includes('EXE-2028') ? JSON.parse(JSON.stringify(x).replaceAll('2027', '2028')) as T : x)
  const installer = (opts: { query?: Record<string, string>; sansCampagne?: boolean; videPour?: string; grille?: (chemin: string) => unknown } = {}) => {
    fixerMode('lecture')
    const lire = vi.fn(async (chemin: string): Promise<unknown> => {
      if (chemin.endsWith('/syntheses-campagnes')) return pour(chemin, opts.sansCampagne === true || (opts.videPour !== undefined && chemin.includes(opts.videPour)) ? synthesesSansCampagne() : synthesesAvecCampagnes())
      if (/-A\/synthese$/.test(chemin)) return pour(chemin, syntheseAnnuelle())
      if (/\/synthese$/.test(chemin)) return pour(chemin, syntheseT1())
      if (/\/grille/.test(chemin)) return opts.grille === undefined ? pour(chemin, grilleT1()) : opts.grille(chemin)
      return []
    })
    const navigateTo = vi.fn(async () => undefined)
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    // La matrice Coût × valeur est la vue par défaut de l'étape Arbitrer : ces tests lisent la grille, ils la demandent dans l'URL.
    const route = reactive<{ query: Record<string, string> }>({ query: { etape: 'arbitrage', presentation: 'grille', ...opts.query } })
    vi.stubGlobal('useRoute', () => route)
    vi.stubGlobal('navigateTo', navigateTo)
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => []), charger: async () => undefined, active: () => true }))
    vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle }))
    vi.stubGlobal('useState', (_c: string, init: () => unknown) => ref(init()))
    return { lire, navigateTo, route }
  }
  const EXERCICE_2028 = { ...RESUME_EXERCICE, id: 'EXE-2028', titre: 'Budget 2028', annee: 2028 }
  const monter = async (stubs: Record<string, unknown> = {}, props: Record<string, unknown> = {}) => {
    const w = mount(EtapeArbitrage, { props: { exercice: 'EXE-2027', resume: RESUME_EXERCICE, ...props }, global: { ...global, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, ...stubs } }, attachTo: document.body })
    await flushPromises()
    return w
  }
  const presentation = (w: ReturnType<typeof mount>, texte: string) => w.findAll('[data-testid="etape-arbitrage"] .barre-arbitrage button[role="radio"]').find((b) => b.text() === texte)

  it('ouvre l\'annuelle en cours (comme le dessin) : bouton Tableau / Planning, sélecteur, bandeau, sans budget, grille', async () => {
    const { lire, navigateTo } = installer()
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/syntheses-campagnes')
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/synthese')
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/grille')
    expect(presentation(w, 'Tableau')?.attributes('aria-checked')).toBe('true')
    expect(presentation(w, 'Planning')?.attributes('aria-checked')).toBe('false')
    expect(w.find('[data-testid="selecteur-campagne"]').exists()).toBe(true)
    expect(w.find('[data-testid="bandeau-campagne-periode"]').exists()).toBe(true)
    // Hors campagne : une pastille (E4) ; le panneau des non chiffrées ne s'ouvre qu'au clic.
    expect(w.find('[data-testid="sans-budget"]').exists()).toBe(false)
    await w.get('[data-testid="pastille-hors-campagne"]').trigger('click')
    expect(w.find('[data-testid="sans-budget"]').exists()).toBe(true)
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(true)
    expect(w.find('[data-testid="barre-vue"]').exists()).toBe(false)
    expect(w.find('[data-testid="etape-arbitrer"]').exists()).toBe(false)
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/budget', query: { exercice: 'EXE-2027', etape: 'arbitrage', campagne: 'EXE-2027-A', vue: 'grille', presentation: 'grille' } }, { replace: true })
  })
  it('la campagne et les critères de l\'URL partent au serveur ; une vue inconnue ou l\'ancienne vue clôture ouvre le Tableau', async () => {
    const { lire } = installer({ query: { campagne: 'EXE-2027-A', vue: 'nimporte', tri: 'build:desc', affichage: 'portefeuille' } })
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/grille?affichage=portefeuille&tri=build%3Adesc')
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(true)
    installer({ query: { campagne: 'EXE-2027-T1', vue: 'cloture' } })
    const ancienne = await monter()
    expect(ancienne.find('[data-testid="grille-campagne"]').exists()).toBe(true)
  })
  it('Planning (F18) : la Roadmap de la même campagne, mêmes chiffres de tête, les trois affichages restent des options ; Tableau y revient', async () => {
    const { navigateTo } = installer()
    const w = await monter({ CampagneSimplifiee: { props: ['campagne'], template: '<div data-testid="simplifiee-stub">{{ campagne }}</div>' } })
    await presentation(w, 'Planning')?.trigger('click')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/budget', query: expect.objectContaining({ etape: 'arbitrage', vue: 'simplifiee' }) }, { replace: true })
    expect(w.find('[data-testid="barre-vue"]').exists()).toBe(true)
    expect(w.find('[data-testid="bandeau-campagne-periode"]').exists()).toBe(true)
    expect(w.get('[data-testid="simplifiee-stub"]').text()).toBe('EXE-2027-A')
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    await presentation(w, 'Tableau')?.trigger('click')
    await flushPromises()
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(true)
    expect(w.find('[data-testid="barre-vue"]').exists()).toBe(false)
  })
  it('choisir une autre campagne relit sa synthèse et sa grille et l\'écrit dans l\'URL', async () => {
    const { lire, navigateTo } = installer()
    const w = await monter()
    w.getComponent({ name: 'SelecteurCampagne' }).vm.$emit('update:modelValue', 'EXE-2027-A')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/synthese')
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/grille')
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/budget', query: expect.objectContaining({ campagne: 'EXE-2027-A' }) }, { replace: true })
  })
  it('exercice sans campagne : un état vide, aucune grille demandée', async () => {
    const { lire } = installer({ sansCampagne: true })
    const w = await monter()
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    expect(lire.mock.calls.some(([c]) => c.includes('/grille'))).toBe(false)
    expect(w.text()).toContain('Aucune campagne')
  })
  it('exercice clos : la grille passe en lecture même en mode Édition (la bascule est celle de l\'en-tête de la page Budget)', async () => {
    fixerMode('edition')
    installer()
    const w = await monter({}, { resume: { ...RESUME_EXERCICE, statut: 'clos' } })
    fixerMode('edition')
    expect(w.findComponent({ name: 'EtapeArbitrer' }).props('edition')).toBe(false)
    expect(w.find('[data-testid="bascule-edition"]').exists()).toBe(false)
  })
  it('erreur de lecture de la grille : le message est dans la zone de l\'étape, le bouton Tableau / Planning reste', async () => {
    installer({ grille: () => { throw new Error('panne') } })
    const w = await monter()
    expect(presentation(w, 'Tableau')).toBeDefined()
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    expect(w.text()).toContain('La campagne n\'a pas pu être lue.')
  })
  it('un autre exercice (choisi dans la page) recharge ses campagnes, remet la campagne à son défaut et met l\'URL à jour', async () => {
    const { lire, navigateTo } = installer({ query: { campagne: 'EXE-2027-A' } })
    const w = await monter()
    await w.setProps({ exercice: 'EXE-2028', resume: EXERCICE_2028 })
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2028/syntheses-campagnes')
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2028-A/grille')
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/budget', query: { exercice: 'EXE-2028', etape: 'arbitrage', campagne: 'EXE-2028-A', vue: 'grille', presentation: 'grille' } }, { replace: true })
  })
  it('lien collé sur une autre campagne du même exercice : la campagne change sans recharger l\'exercice', async () => {
    const { lire, route } = installer()
    await monter()
    const avant = lire.mock.calls.filter(([c]) => c.endsWith('/syntheses-campagnes')).length
    route.query = { exercice: 'EXE-2027', etape: 'arbitrage', campagne: 'EXE-2027-A', vue: 'grille', presentation: 'grille' }
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/grille')
    expect(lire.mock.calls.filter(([c]) => c.endsWith('/syntheses-campagnes')).length).toBe(avant)
  })
  it('changer d\'exercice ferme la fiche ouverte', async () => {
    installer({ query: { fiche: 'INI-009', onglet: 'arbitrer' } })
    const w = await monter({ FicheArbitrage: true })
    expect(w.findComponent({ name: 'FicheArbitrage' }).exists()).toBe(true)
    await w.setProps({ exercice: 'EXE-2028', resume: EXERCICE_2028 })
    await flushPromises()
    expect(w.findComponent({ name: 'FicheArbitrage' }).exists()).toBe(false)
  })
  it('un exercice sans campagne : état vide', async () => {
    const { navigateTo } = installer({ videPour: 'EXE-2028' })
    const w = await monter()
    await w.setProps({ exercice: 'EXE-2028', resume: EXERCICE_2028 })
    await flushPromises()
    expect(w.text()).toContain('Aucune campagne')
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/budget', query: { exercice: 'EXE-2028', etape: 'arbitrage', vue: 'grille', presentation: 'grille' } }, { replace: true })
  })
  it('ouvrir la fiche ajoute une entrée d\'historique ; l\'onglet, les critères et la fermeture remplacent l\'entrée', async () => {
    const { navigateTo } = installer()
    const w = await monter({ FicheArbitrage: true })
    const g = w.getComponent({ name: 'GrilleCampagne' })
    g.vm.$emit('ouvrir', 'INI-001')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/budget', query: { exercice: 'EXE-2027', etape: 'arbitrage', campagne: 'EXE-2027-A', vue: 'grille', presentation: 'grille', fiche: 'INI-001', onglet: 'arbitrer' } }, { replace: false })
    expect(w.getComponent({ name: 'FicheArbitrage' }).props('campagne')).toBe('EXE-2027-A')
    w.getComponent({ name: 'FicheArbitrage' }).vm.$emit('onglet', 'ajuster')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith(expect.objectContaining({ query: expect.objectContaining({ fiche: 'INI-001', onglet: 'ajuster' }) }), { replace: true })
    g.vm.$emit('ouvrir', 'INI-002')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith(expect.objectContaining({ query: expect.objectContaining({ fiche: 'INI-002' }) }), { replace: false })
    g.vm.$emit('criteres', { affichage: 'portefeuille', tri: null })
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith(expect.objectContaining({ query: expect.objectContaining({ affichage: 'portefeuille' }) }), { replace: true })
    w.getComponent({ name: 'FicheArbitrage' }).vm.$emit('ferme')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/budget', query: expect.not.objectContaining({ fiche: expect.anything() }) }, { replace: true })
  })
  it('une réponse de grille périmée est ignorée quand les critères changent vite', async () => {
    const attente: Array<(g: unknown) => void> = []
    installer({ grille: (c) => (c.includes('?') ? new Promise((resolve) => { attente.push(resolve) }) : grilleT1()) })
    const w = await monter()
    const g = () => w.getComponent({ name: 'GrilleCampagne' })
    g().vm.$emit('criteres', { affichage: 'classique', tri: { colonne: 'build', sens: 'asc' } })
    await flushPromises()
    g().vm.$emit('criteres', { affichage: 'classique', tri: { colonne: 'build', sens: 'desc' } })
    await flushPromises()
    expect(attente).toHaveLength(2)
    attente[1]?.(grilleT1({ tri: { colonne: 'build', sens: 'desc' } }))
    await flushPromises()
    attente[0]?.(grilleT1({ tri: { colonne: 'build', sens: 'asc' } }))
    await flushPromises()
    expect(g().props('grille')).toMatchObject({ criteres: { tri: { sens: 'desc' } } })
  })
})
