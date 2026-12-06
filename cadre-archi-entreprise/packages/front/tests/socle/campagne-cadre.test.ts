import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BandeauCampagne from '~/components/budget/BandeauCampagne.vue'
import BarreCampagne from '~/components/budget/BarreCampagne.vue'
import BarreVue from '~/components/budget/BarreVue.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import PageArbitrage from '~/pages/arbitrage.vue'
import { useBandeauCampagne } from '~/composables/useBandeauCampagne'
import { creerI18n } from '~/i18n/options'
import { COOKIE_BANDEAU, depliParDefaut, estDeplie, etatsValides, vueLivree, VUES_CAMPAGNE, type CleVue } from '~/utils/campagne'
import { fixerMode, remettreCookies } from '../cookies'
import { RESUME_EXERCICE, LIBELLES_PORTEFEUILLES, synthesesSansCampagne } from './budget-fixtures'
import { bandeau } from './campagne-fixtures'
import { grilleT1, syntheseAnnuelle, synthesesAvecCampagnes, syntheseT1 } from './grille-campagne-fixtures'

const i18n = creerI18n()
const global = { plugins: [i18n], components: { EtatVide, Chargement, Erreur } }
/** Les espaces insécables des formats `Intl` deviennent des espaces simples : le test lit ce que voit l'utilisateur. */
const net = (texte: string): string => texte.replace(/[\u00a0\u202f]/g, ' ')
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c

describe('vues de la campagne (V8-2) et mémoire du bandeau (V8-4)', () => {
  it('les quatre vues sont livrées (L5), la clôture aussi (L11) ; une vue inconnue ouvre la grille', () => {
    expect(VUES_CAMPAGNE.filter((v) => v.livree).map((v) => v.cle)).toEqual(['grille', 'simplifiee', 'capacitaire', 'budget', 'cloture'])
    for (const v of ['grille', 'simplifiee', 'capacitaire', 'budget', 'cloture']) expect(vueLivree(v)).toBe(v)
    for (const v of ['nimporte', undefined, 3]) expect(vueLivree(v)).toBe('grille')
  })
  it('accordéon : déplié en grille, replié en Roadmap ; le cookie ne retient que des booléens par vue connue', () => {
    expect(depliParDefaut('grille')).toBe(true)
    expect(depliParDefaut('simplifiee')).toBe(false)
    expect(etatsValides({ grille: false, budget: true, inconnue: true, capacitaire: 'oui' })).toEqual({ grille: false, budget: true })
    for (const x of [null, undefined, 'x', 3, []]) expect(etatsValides(x)).toEqual({})
    expect(estDeplie({ grille: false }, 'grille')).toBe(false)
    expect(estDeplie({}, 'grille')).toBe(true)
  })
  /** Un composable qui appelle `useI18n` s'exécute dans un `setup` : on le monte dans un composant sans rendu. */
  const dansSetup = <T>(f: () => T): T => {
    let sortie: T | undefined
    mount({ setup() { sortie = f(); return () => null } }, { global })
    return sortie as T
  }
  it('useBandeauCampagne : l\'état est mémorisé par vue dans le cookie `cadre_bandeau`', () => {
    remettreCookies()
    vi.stubGlobal('useApi', () => ({ lire: vi.fn() }))
    const vue = ref<CleVue>('grille')
    const b = dansSetup(() => useBandeauCampagne(vue))
    expect(b.deplie.value).toBe(true)
    b.basculer()
    expect(b.deplie.value).toBe(false)
    vue.value = 'simplifiee'
    expect(b.deplie.value).toBe(false)
    b.basculer()
    expect(b.deplie.value).toBe(true)
    vue.value = 'grille'
    expect(b.deplie.value).toBe(false)
    expect(useCookie(COOKIE_BANDEAU).value).toEqual({ grille: false, simplifiee: true })
  })
  it('useBandeauCampagne : charge le bandeau de l\'exercice, ou dit pourquoi', async () => {
    const lire = vi.fn(async () => bandeau())
    vi.stubGlobal('useApi', () => ({ lire }))
    const b = dansSetup(() => useBandeauCampagne(ref<CleVue>('grille')))
    await b.charger('EXE-2027')
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/bandeau')
    expect(b.bandeau.value?.synthese.disponible).toBe(2_205_000)
    vi.stubGlobal('useApi', () => ({ lire: async () => { throw Object.assign(new Error('x'), { data: { erreur: { code: 'extension_inactive' } } }) } }))
    const refus = dansSetup(() => useBandeauCampagne(ref<CleVue>('grille')))
    await refus.charger('EXE-2027')
    expect(refus.bandeau.value).toBeUndefined()
    expect(refus.erreur.value).not.toBe('')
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

describe('BandeauCampagne (F08)', () => {
  const monter = (props: Record<string, unknown> = {}) => mount(BandeauCampagne, { props: { synthese: bandeau().synthese, deplie: true, libelle, ...props }, global })

  it('ligne principale : enveloppe, disponible, total ferme, avec « à placer » (italique), écart, aux chiffres du serveur', () => {
    const w = monter({ deplie: false })
    expect(net(w.get('[data-testid="ind-enveloppe"]').text())).toBe('7,2 M€')
    expect(net(w.get('[data-testid="ind-disponible"]').text())).toBe('2,21 M€')
    expect(net(w.get('[data-testid="ind-ferme"]').text())).toBe('2,23 M€')
    expect(w.get('[data-testid="ind-avec-a-placer"]').element.tagName).toBe('EM')
    expect(net(w.get('[data-testid="ind-avec-a-placer"]').text())).toBe('5,08 M€')
    expect(net(w.get('[data-testid="ind-ecart"]').text())).toBe('-2,87 M€')
    expect(w.get('[data-testid="ind-ecart"]').classes()).toContain('depasse')
  })
  it('l\'infobulle de l\'enveloppe donne la structure, le run existant et les reliquats ; celle de l\'écart, l\'écart ferme', async () => {
    const w = monter({ deplie: false })
    await w.get('[data-testid="ind-enveloppe"]').element.parentElement?.dispatchEvent(new Event('mouseenter'))
    await flushPromises()
    const bulle = net(w.get('[role="tooltip"]').text())
    expect(bulle).toContain('Frais de structure')
    expect(bulle).toContain('1,5 M€')
    expect(bulle).toContain('Run existant')
    expect(bulle).toContain('Reliquats engagés')
    expect(bulle).toContain('895 k€')
    await w.get('[data-testid="ind-ecart"]').element.parentElement?.dispatchEvent(new Event('mouseenter'))
    await flushPromises()
    expect(w.findAll('[role="tooltip"]').map((b) => net(b.text())).join(' ')).toContain('Écart sur le ferme seul')
  })
  it('enveloppe globale non saisie : « non saisi », sans chiffre inventé', () => {
    const w = monter({ deplie: false, synthese: { ...bandeau().synthese, enveloppe: null, disponible: null, ecart: null, ecartFerme: null } })
    expect(net(w.get('[data-testid="ind-enveloppe"]').text())).toBe('non saisi')
    expect(net(w.get('[data-testid="ind-ecart"]').text())).toBe('non saisi')
  })
  it('le chevron replie et déplie (aria-expanded, aria-controls) ; replié, ni tableau ni capacité', async () => {
    const deplie = monter()
    const chevron = deplie.get('[data-testid="bandeau-chevron"]')
    expect(chevron.attributes('aria-expanded')).toBe('true')
    expect(deplie.find(`#${chevron.attributes('aria-controls') ?? 'x'}`).exists()).toBe(true)
    await chevron.trigger('click')
    expect(deplie.emitted('basculer')).toHaveLength(1)
    const replie = monter({ deplie: false })
    expect(replie.get('[data-testid="bandeau-chevron"]').attributes('aria-expanded')).toBe('false')
    expect(replie.find('table').exists()).toBe(false)
    expect(replie.find('[data-testid="capacite-bandeau"]').exists()).toBe(false)
  })
  it('déplié : une ligne par enveloppe, la réserve non affectée et le total ; sur réserve pour un portefeuille sans enveloppe', () => {
    const w = monter()
    const lignes = w.findAll('tbody tr').map((r) => net(r.text()))
    expect(lignes).toHaveLength(6)
    expect(lignes[0]).toContain('Digital')
    expect(lignes[0]).toContain('enveloppe 900 k€')
    expect(lignes[3]).toContain('sur réserve (305 k€)')
    expect(lignes[4]).toContain('Réserve non affectée')
    expect(lignes[4]).toContain('305 k€')
    expect(lignes[5]).toContain('Total')
    expect(lignes[5]).toContain('5,08 M€')
  })
  it('alerte « Σ enveloppes > disponible » seulement quand le serveur l\'annonce', () => {
    expect(monter().find('[role="alert"]').exists()).toBe(false)
    const w = monter({ synthese: bandeau({ sommeEnveloppes: 2_300_000 }).synthese })
    expect(w.get('[role="alert"]').text()).toContain('dépasse le disponible')
  })
  it('capacité : ⚠ dès qu\'un portefeuille dépasse, même si le total tient ; l\'infobulle nomme Finance', async () => {
    const w = monter()
    const t1 = w.get('[data-testid="capacite-2027-T1"]')
    expect(net(t1.text())).toContain('23,61 / 26')
    expect(t1.find('[role="img"]').exists()).toBe(true)
    expect(w.get('[data-testid="capacite-2027-T3"]').find('[role="img"]').exists()).toBe(false)
    await t1.element.parentElement?.dispatchEvent(new Event('mouseenter'))
    await flushPromises()
    const bulle = w.get('[role="tooltip"]')
    expect(bulle.text()).toContain('Portefeuilles en dépassement')
    expect(bulle.findAll('.element').map((e) => e.text())).toEqual(['Finance'])
    expect(net(bulle.text())).toContain('5,33 / 4 ⚠')
  })
  it('sans l\'extension Capacité (capacite: null) : la zone n\'est pas rendue', () => {
    const w = monter({ synthese: bandeau({ capacite: false }).synthese })
    expect(w.find('[data-testid="capacite-bandeau"]').exists()).toBe(false)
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
  const installer = (opts: { peutCreer?: boolean; exercices?: readonly (typeof RESUME_EXERCICE)[]; budgetActif?: boolean; query?: Record<string, string>; clos?: boolean; sansCampagne?: boolean; grille?: (chemin: string) => unknown } = {}) => {
    fixerMode('lecture')
    const lire = vi.fn(async (chemin: string): Promise<unknown> => {
      if (chemin === 'budget/exercices') return { exercices: opts.exercices ?? [RESUME_EXERCICE], peutCreer: opts.peutCreer ?? true }
      if (chemin.endsWith('/syntheses-campagnes')) return pour(chemin, opts.sansCampagne === true ? synthesesSansCampagne() : synthesesAvecCampagnes())
      if (/\/bandeau$/.test(chemin)) return bandeau({ clos: opts.clos })
      if (/-A\/synthese$/.test(chemin)) return pour(chemin, syntheseAnnuelle())
      if (/\/synthese$/.test(chemin)) return pour(chemin, syntheseT1())
      if (/\/grille/.test(chemin)) return opts.grille === undefined ? pour(chemin, grilleT1()) : opts.grille(chemin)
      return []
    })
    const navigateTo = vi.fn(async () => undefined)
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    vi.stubGlobal('useRoute', () => ({ query: opts.query ?? {} }))
    vi.stubGlobal('navigateTo', navigateTo)
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => []), charger: async () => undefined, active: () => opts.budgetActif !== false }))
    vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle }))
    vi.stubGlobal('useState', (_c: string, init: () => unknown) => ref(init()))
    return { lire, navigateTo }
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
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', vue: 'grille' } }, { replace: true })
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
  it('exercice clos : la bascule d\'édition est désactivée', async () => {
    installer({ clos: true })
    const w = await monter()
    expect(w.findAll('[data-testid="bascule-edition"] button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
  })
  it('erreur de lecture de la grille : le message est dans la zone de l\'étape, les étapes restent', async () => {
    installer({ grille: () => { throw new Error('panne') } })
    const w = await monter()
    expect(w.find('[data-testid="etapes-campagne"]').exists()).toBe(true)
    expect(w.find('[data-testid="grille-campagne"]').exists()).toBe(false)
    expect(w.text()).toContain('La campagne n\'a pas pu être lue.')
  })
  const EXERCICE_2028 = { ...RESUME_EXERCICE, id: 'EXE-2028', titre: 'Budget 2028', annee: 2028 }
  it('l\'étape Arbitrer n\'a pas de sélecteur d\'exercice (la campagne le porte) ; le titre nomme la campagne, son année et ses mois', async () => {
    installer({ exercices: [RESUME_EXERCICE, EXERCICE_2028] })
    const w = await monter()
    expect(w.find('[data-testid="selecteur-exercice"]').exists()).toBe(false)
    expect(net(w.get('h2').text())).toContain('Campagne T1 2027')
    expect(net(w.get('.fil').text())).toMatch(/Campagne T1 2027 · janv\.? → mars/)
  })
  it('« 3 · Clôturer » (F19) : l\'aperçu de clôture de la campagne, le titre « Clôturer … » ; « Revenir à l\'arbitrage » rouvre la grille', async () => {
    const { lire, navigateTo } = installer({ query: { campagne: 'EXE-2027-T1', vue: 'cloture' } })
    const w = await monter({ EtapeCloturer: { name: 'EtapeCloturer', props: ['campagne', 'nom'], emits: ['revenir'], template: '<div data-testid="cloturer-stub">{{ campagne }} {{ nom }}</div>' } })
    expect(w.get('[data-testid="etape-cloturer"]').attributes('aria-current')).toBe('step')
    expect(lire).not.toHaveBeenCalledWith(expect.stringContaining('/grille'))
    expect(w.get('[data-testid="cloturer-stub"]').text()).toBe('EXE-2027-T1 Campagne T1 2027')
    expect(net(w.get('h2').text())).toContain('Clôturer Campagne T1 2027')
    expect(w.find('[data-testid="barre-vue"]').exists()).toBe(false)
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', vue: 'cloture' } }, { replace: true })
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
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', vue: 'grille', fiche: 'INI-001', onglet: 'arbitrer' } }, { replace: false })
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
