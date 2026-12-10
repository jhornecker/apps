import { flushPromises, mount } from '@vue/test-utils'
import { computed, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BarreCampagne from '~/components/budget/BarreCampagne.vue'
import BarreVue from '~/components/budget/BarreVue.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import PageArbitrage from '~/pages/arbitrage.vue'
import { creerI18n } from '~/i18n/options'
import { vueLivree, VUES_CAMPAGNE } from '~/utils/campagne'
import { fixerMode, remettreCookies } from '../cookies'
import { RESUME_EXERCICE, LIBELLES_PORTEFEUILLES, synthesesSansCampagne } from './budget-fixtures'
import { grilleT1, syntheseAnnuelle, synthesesAvecCampagnes, syntheseT1 } from './grille-campagne-fixtures'

const i18n = creerI18n()
const global = { plugins: [i18n], components: { EtatVide, Chargement, Erreur } }
/** Les espaces insécables des formats `Intl` deviennent des espaces simples : le test lit ce que voit l'utilisateur. */
const net = (texte: string): string => texte.replace(/[\u00a0\u202f]/g, ' ')
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c

describe('vues de la campagne (V8-2)', () => {
  it('les quatre vues sont livrées (L5), la clôture aussi (L11) ; une vue inconnue ouvre la grille', () => {
    expect(VUES_CAMPAGNE.filter((v) => v.livree).map((v) => v.cle)).toEqual(['grille', 'simplifiee', 'capacitaire', 'budget', 'cloture'])
    for (const v of ['grille', 'simplifiee', 'capacitaire', 'budget', 'cloture']) expect(vueLivree(v)).toBe(v)
    for (const v of ['nimporte', undefined, 3]) expect(vueLivree(v)).toBe('grille')
  })
})

describe('BarreVue : les sous-vues de l\'étape Planifier (F17 Q4)', () => {
  const segments = (w: ReturnType<typeof mount>) => w.findAll('button[role="radio"]').map((b) => [b.text(), b.attributes('aria-disabled') ?? 'false'])
  it('Simplifiée, Capacitaire, Budget ; plus de segment Grille ni Roadmap', () => {
    const avec = mount(BarreVue, { props: { vue: 'simplifiee', avecCapacite: true }, global })
    expect(segments(avec)).toEqual([['Simplifiée', 'false'], ['Capacitaire', 'false'], ['Budget', 'false']])
    expect(avec.find('button[data-cle="grille"]').exists()).toBe(false)
  })
  it('Capacitaire seulement avec la capacité', () => {
    const sans = mount(BarreVue, { props: { vue: 'simplifiee', avecCapacite: false }, global })
    expect(segments(sans).map((s) => s[0])).toEqual(['Simplifiée', 'Budget'])
  })
  it('un segment annonce son choix', async () => {
    const w = mount(BarreVue, { props: { vue: 'simplifiee', avecCapacite: false }, global })
    await w.find('button[data-cle="budget"]').trigger('click')
    expect(w.emitted('choisir')).toEqual([['budget']])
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


describe('page Arbitrage : étapes et campagne courante (UX-E04-F17)', () => {
  beforeEach(() => { vi.unstubAllGlobals(); remettreCookies(); document.body.innerHTML = '' })
  /** L'exercice 2028 reçoit les mêmes réponses que 2027, aux identifiants près. */
  const pour = <T>(chemin: string, x: T): T => (chemin.includes('EXE-2028') ? JSON.parse(JSON.stringify(x).replaceAll('2027', '2028')) as T : x)
  const installer = (opts: { parDefaut?: string | null; peutCreer?: boolean; exercices?: readonly (typeof RESUME_EXERCICE)[]; budgetActif?: boolean; query?: Record<string, string>; sansCampagne?: boolean; videPour?: string; grille?: (chemin: string) => unknown } = {}) => {
    fixerMode('lecture')
    const lire = vi.fn(async (chemin: string): Promise<unknown> => {
      if (chemin === 'budget/exercices') return { exercices: opts.exercices ?? [RESUME_EXERCICE], peutCreer: opts.peutCreer ?? true, campagneParDefaut: opts.parDefaut !== undefined ? opts.parDefaut : ((opts.exercices ?? [RESUME_EXERCICE])[0]?.id ?? null) }
      if (chemin.endsWith('/syntheses-campagnes')) return pour(chemin, opts.sansCampagne === true || (opts.videPour !== undefined && chemin.includes(opts.videPour)) ? synthesesSansCampagne() : synthesesAvecCampagnes())
      if (/-A\/synthese$/.test(chemin)) return pour(chemin, syntheseAnnuelle())
      if (/\/synthese$/.test(chemin)) return pour(chemin, syntheseT1())
      if (/\/grille/.test(chemin)) return opts.grille === undefined ? pour(chemin, grilleT1()) : opts.grille(chemin)
      return []
    })
    const navigateTo = vi.fn(async () => undefined)
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    // La matrice Coût × valeur est la vue par défaut de l'étape Arbitrer : ces tests lisent la grille, ils la demandent dans l'URL.
    const route = reactive<{ query: Record<string, string> }>({ query: { presentation: 'grille', ...opts.query } })
    vi.stubGlobal('useRoute', () => route)
    vi.stubGlobal('navigateTo', navigateTo)
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => []), charger: async () => undefined, active: () => opts.budgetActif !== false }))
    vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle }))
    vi.stubGlobal('useState', (_c: string, init: () => unknown) => ref(init()))
    return { lire, navigateTo, route }
  }
  const monter = async (stubs: Record<string, unknown> = {}) => {
    const w = mount(PageArbitrage, { global: { ...global, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, ...stubs } }, attachTo: document.body })
    await flushPromises()
    return w
  }

  it('ouvre l\'étape Arbitrer de la première campagne de période en cours : étapes, sélecteur, bandeau, sans budget, grille', async () => {
    const { lire, navigateTo } = installer()
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/syntheses-campagnes')
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-T1/synthese')
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-T1/grille')
    expect(w.get('[data-testid="etape-arbitrer"]').attributes('aria-current')).toBe('step')
    expect(w.get('[data-testid="etape-cloturer"]').attributes('aria-disabled')).toBeUndefined()
    expect(w.find('[data-testid="selecteur-campagne"]').exists()).toBe(true)
    expect(w.find('[data-testid="bandeau-campagne-periode"]').exists()).toBe(true)
    expect(w.find('[data-testid="sans-budget"]').exists()).toBe(true)
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(true)
    expect(w.find('[data-testid="barre-vue"]').exists()).toBe(false)
    expect(w.find('h2').text()).toContain('T1')
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', vue: 'grille', presentation: 'grille' } }, { replace: true })
  })
  it('la campagne et les critères de l\'URL partent au serveur ; une vue inconnue ouvre l\'étape Arbitrer', async () => {
    const { lire } = installer({ query: { campagne: 'EXE-2027-A', vue: 'nimporte', tri: 'build:desc', affichage: 'portefeuille' } })
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/grille?affichage=portefeuille&tri=build%3Adesc')
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(true)
  })
  it('« 2 · Planifier » (F18) : la Roadmap de la campagne, les vues et la bascule dans l\'en-tête, le bandeau de la campagne ; « 1 · Arbitrer » y revient', async () => {
    const { navigateTo } = installer()
    const w = await monter({ CampagneSimplifiee: { props: ['campagne'], template: '<div data-testid="simplifiee-stub">{{ campagne }}</div>' } })
    await w.get('[data-testid="etape-planifier"]').trigger('click')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: expect.objectContaining({ vue: 'simplifiee' }) }, { replace: true })
    expect(w.find('.tete [data-testid="barre-vue"]').exists()).toBe(true)
    expect(w.find('[data-testid="bandeau-campagne-periode"]').exists()).toBe(true)
    expect(w.find('[data-testid="bandeau-campagne"]').exists()).toBe(false)
    expect(w.find('[data-testid="cadre-campagne"]').exists()).toBe(false)
    expect(w.get('[data-testid="simplifiee-stub"]').text()).toBe('EXE-2027-T1')
    expect(net(w.get('h2').text())).toContain('Planifier : Campagne T1 2027')
    expect(net(w.get('.fil').text())).toMatch(/›Planifier$/)
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    await w.get('[data-testid="etape-arbitrer"]').trigger('click')
    await flushPromises()
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(true)
  })
  it('choisir une autre campagne relit sa synthèse et sa grille et l\'écrit dans l\'URL', async () => {
    const { lire, navigateTo } = installer()
    const w = await monter()
    w.getComponent({ name: 'SelecteurCampagne' }).vm.$emit('update:modelValue', 'EXE-2027-A')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/synthese')
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/grille')
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: expect.objectContaining({ campagne: 'EXE-2027-A' }) }, { replace: true })
  })
  it('sans exercice dans l\'URL (menu « Arbitrage ») : ouvre l\'exercice que le serveur désigne, pas le plus récent', async () => {
    const { lire } = installer({ exercices: [{ ...RESUME_EXERCICE, id: 'EXE-2028', annee: 2028, titre: 'Budget 2028' }, RESUME_EXERCICE], parDefaut: 'EXE-2027' })
    await monter()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/syntheses-campagnes')
    expect(lire.mock.calls.some(([c]) => c.includes('EXE-2028/'))).toBe(false)
  })
  it('état vide : le bouton « Ouvrir un exercice » si le serveur l\'annonce, sinon la demande à l\'architecte', async () => {
    installer({ exercices: [], peutCreer: true })
    expect((await monter()).get('[data-testid="ouvrir-exercice"]').text()).toBe('Ouvrir un exercice')
    installer({ exercices: [], peutCreer: false })
    const sans = await monter()
    expect(sans.find('[data-testid="ouvrir-exercice"]').exists()).toBe(false)
    expect(sans.text()).toContain('Demandez')
  })
  it('exercice sans campagne : un état vide à l\'étape Arbitrer, aucune grille demandée', async () => {
    const { lire } = installer({ sansCampagne: true })
    const w = await monter()
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    expect(lire.mock.calls.some(([c]) => c.includes('/grille'))).toBe(false)
    expect(w.text()).toContain('Aucune campagne')
  })
  it('exercice clos (statut de la liste des exercices) : la bascule d\'édition est désactivée ; plus de lecture du bandeau', async () => {
    const { lire } = installer({ exercices: [{ ...RESUME_EXERCICE, statut: 'clos' }] })
    const w = await monter()
    expect(w.findAll('[data-testid="bascule-edition"] button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(lire.mock.calls.some(([c]) => c.endsWith('/bandeau'))).toBe(false)
  })
  it('erreur de lecture de la grille : le message est dans la zone de l\'étape, les étapes restent', async () => {
    installer({ grille: () => { throw new Error('panne') } })
    const w = await monter()
    expect(w.find('[data-testid="etapes-campagne"]').exists()).toBe(true)
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    expect(w.text()).toContain('La campagne n\'a pas pu être lue.')
  })
  const EXERCICE_2028 = { ...RESUME_EXERCICE, id: 'EXE-2028', titre: 'Budget 2028', annee: 2028 }
  it('le titre nomme la campagne, son année et ses mois', async () => {
    installer({ exercices: [RESUME_EXERCICE, EXERCICE_2028] })
    const w = await monter()
    expect(net(w.get('h2').text())).toContain('Campagne T1 2027')
    expect(net(w.get('.fil').text())).toMatch(/Campagne T1 2027 · janv\.? → mars/)
  })
  it('le sélecteur d\'exercice est visible avec deux exercices, masqué avec un seul', async () => {
    installer({ exercices: [RESUME_EXERCICE, EXERCICE_2028], parDefaut: 'EXE-2027' })
    const deux = await monter()
    expect(deux.get('[data-testid="selecteur-exercice"]').element).toHaveProperty('value', 'EXE-2027')
    expect(deux.findAll('[data-testid="selecteur-exercice"] option').map((o) => o.text())).toEqual(['Budget 2027', 'Budget 2028'])
    deux.unmount()
    installer({ exercices: [RESUME_EXERCICE] })
    const un = await monter()
    expect(un.find('[data-testid="selecteur-exercice"]').exists()).toBe(false)
    expect(un.find('[data-testid="selecteur-campagne"]').exists()).toBe(true)
  })
  it('sans exercice dans l\'URL, la page s\'ouvre sur l\'exercice que le serveur désigne (campagneParDefaut)', async () => {
    const { lire, navigateTo } = installer({ exercices: [EXERCICE_2028, RESUME_EXERCICE], parDefaut: 'EXE-2027' })
    const w = await monter()
    expect(lire).not.toHaveBeenCalledWith('budget/exercices/EXE-2028/syntheses-campagnes')
    expect(w.get('[data-testid="selecteur-exercice"]').element).toHaveProperty('value', 'EXE-2027')
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', vue: 'grille', presentation: 'grille' } }, { replace: true })
  })
  it('changer d\'exercice recharge ses campagnes, remet la campagne à son défaut, met l\'URL et le fil d\'Ariane à jour', async () => {
    const { lire, navigateTo } = installer({ exercices: [RESUME_EXERCICE, EXERCICE_2028], parDefaut: 'EXE-2027', query: { campagne: 'EXE-2027-A' } })
    const w = await monter()
    expect(net(w.get('.fil').text())).toContain('Budget 2027')
    await w.get('[data-testid="selecteur-exercice"]').setValue('EXE-2028')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2028/syntheses-campagnes')
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2028-T1/grille')
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2028', campagne: 'EXE-2028-T1', vue: 'grille', presentation: 'grille' } }, { replace: false })
    expect(net(w.get('.fil').text())).toContain('Budget 2028')
    expect(net(w.get('h2').text())).toContain('Campagne T1 2028')
  })
  it('retour arrière : l\'URL change d\'exercice, la page recharge les campagnes de cet exercice', async () => {
    const { lire, route } = installer({ exercices: [RESUME_EXERCICE, EXERCICE_2028], parDefaut: 'EXE-2027' })
    const w = await monter()
    route.query = { exercice: 'EXE-2028', campagne: 'EXE-2028-T1', vue: 'grille', presentation: 'grille' }
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2028/syntheses-campagnes')
    expect(w.get('[data-testid="selecteur-exercice"]').element).toHaveProperty('value', 'EXE-2028')
    expect(net(w.get('.fil').text())).toContain('Budget 2028')
  })
  it('lien collé sur une autre campagne du même exercice : la campagne change sans recharger l\'exercice', async () => {
    const { lire, route } = installer()
    await monter()
    const avant = lire.mock.calls.filter(([c]) => c.endsWith('/syntheses-campagnes')).length
    route.query = { exercice: 'EXE-2027', campagne: 'EXE-2027-A', vue: 'grille', presentation: 'grille' }
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/campagnes/EXE-2027-A/grille')
    expect(lire.mock.calls.filter(([c]) => c.endsWith('/syntheses-campagnes')).length).toBe(avant)
  })
  it('changer d\'exercice ferme la fiche ouverte', async () => {
    installer({ exercices: [RESUME_EXERCICE, EXERCICE_2028], parDefaut: 'EXE-2027', query: { fiche: 'INI-009', onglet: 'arbitrer' } })
    const w = await monter({ FicheArbitrage: true })
    expect(w.findComponent({ name: 'FicheArbitrage' }).exists()).toBe(true)
    await w.get('[data-testid="selecteur-exercice"]').setValue('EXE-2028')
    await flushPromises()
    expect(w.findComponent({ name: 'FicheArbitrage' }).exists()).toBe(false)
  })
  it('un exercice sans campagne : état vide, le sélecteur d\'exercice reste pour en changer', async () => {
    const { navigateTo } = installer({ exercices: [RESUME_EXERCICE, EXERCICE_2028], parDefaut: 'EXE-2027', videPour: 'EXE-2028' })
    const w = await monter()
    await w.get('[data-testid="selecteur-exercice"]').setValue('EXE-2028')
    await flushPromises()
    expect(w.text()).toContain('Aucune campagne')
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    expect(w.get('[data-testid="selecteur-exercice"]').element).toHaveProperty('value', 'EXE-2028')
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2028', vue: 'grille', presentation: 'grille' } }, { replace: false })
  })
  it('« 3 · Clôturer » (F19) : l\'aperçu de clôture de la campagne, le titre « Clôturer … » ; « Revenir à l\'arbitrage » rouvre la grille', async () => {
    const { lire, navigateTo } = installer({ query: { campagne: 'EXE-2027-T1', vue: 'cloture' } })
    const w = await monter({ EtapeCloturer: { name: 'EtapeCloturer', props: ['campagne', 'nom'], emits: ['revenir'], template: '<div data-testid="cloturer-stub">{{ campagne }} {{ nom }}</div>' } })
    expect(w.get('[data-testid="etape-cloturer"]').attributes('aria-current')).toBe('step')
    expect(lire).not.toHaveBeenCalledWith(expect.stringContaining('/grille'))
    expect(w.get('[data-testid="cloturer-stub"]').text()).toBe('EXE-2027-T1 Campagne T1 2027')
    expect(net(w.get('h2').text())).toContain('Clôturer Campagne T1 2027')
    expect(w.find('[data-testid="barre-vue"]').exists()).toBe(false)
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', vue: 'cloture', presentation: 'grille' } }, { replace: true })
    w.getComponent({ name: 'EtapeCloturer' }).vm.$emit('revenir')
    await flushPromises()
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(true)
  })
  it('ouvrir la fiche ajoute une entrée d\'historique ; l\'onglet, les critères et la fermeture remplacent l\'entrée', async () => {
    const { navigateTo } = installer()
    const w = await monter({ FicheArbitrage: true })
    const g = w.getComponent({ name: 'GrilleCampagne' })
    g.vm.$emit('ouvrir', 'INI-001')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', vue: 'grille', presentation: 'grille', fiche: 'INI-001', onglet: 'arbitrer' } }, { replace: false })
    expect(w.getComponent({ name: 'FicheArbitrage' }).props('campagne')).toBe('EXE-2027-T1')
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
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: expect.not.objectContaining({ fiche: expect.anything() }) }, { replace: true })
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
  it('extension Budget inactive : la page renvoie au Flash et ne rend rien', async () => {
    const { navigateTo } = installer({ budgetActif: false })
    const w = await monter()
    expect(navigateTo).toHaveBeenCalledWith('/flash')
    expect(w.find('[data-testid="etapes-campagne"]').exists()).toBe(false)
  })
})
