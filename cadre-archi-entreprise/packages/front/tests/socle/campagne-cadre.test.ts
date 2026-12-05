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
import { CRITERES_PAR_DEFAUT } from '~/utils/grille'
import { COOKIE_BANDEAU, depliParDefaut, estDeplie, etatsValides, vueLivree, VUES_CAMPAGNE, type CleVue } from '~/utils/campagne'
import { fixerMode, remettreCookies } from '../cookies'
import { RESUME_EXERCICE, LIBELLES_PORTEFEUILLES } from './budget-fixtures'
import { bandeau, grille } from './campagne-fixtures'

const i18n = creerI18n()
const global = { plugins: [i18n], components: { EtatVide, Chargement, Erreur } }
/** Les espaces insécables des formats `Intl` deviennent des espaces simples : le test lit ce que voit l'utilisateur. */
const net = (texte: string): string => texte.replace(/[\u00a0\u202f]/g, ' ')
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c

describe('vues de la campagne (V8-2) et mémoire du bandeau (V8-4)', () => {
  it('seule la grille est livrée en L3 ; une vue inconnue ou à venir ouvre la grille', () => {
    expect(VUES_CAMPAGNE.filter((v) => v.livree).map((v) => v.cle)).toEqual(['grille'])
    expect(vueLivree('grille')).toBe('grille')
    for (const v of ['simplifiee', 'capacitaire', 'budget', 'nimporte', undefined, 3]) expect(vueLivree(v)).toBe('grille')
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

describe('BarreVue : les mêmes segments sur toutes les vues', () => {
  const segments = (w: ReturnType<typeof mount>) => w.findAll('button[role="radio"]').map((b) => [b.text(), b.attributes('aria-disabled') ?? 'false'])
  it('en grille : [Grille | Roadmap] ; Roadmap est désactivée, avec « Vue à venir »', async () => {
    const w = mount(BarreVue, { props: { vue: 'grille', avecCapacite: true }, global })
    expect(segments(w)).toEqual([['Grille', 'false'], ['Roadmap', 'true']])
    expect(w.find('button[data-cle="grille"]').attributes('aria-checked')).toBe('true')
    await w.find('button[data-cle="roadmap"]').trigger('click')
    expect(w.emitted('choisir')).toBeUndefined()
    await w.find('button[data-cle="roadmap"]').trigger('focusin')
    expect(w.find('[role="tooltip"]').text()).toContain('Vue à venir')
  })
  it('en Roadmap : les mêmes deux segments, puis les sous-vues (désactivées) ; Capacitaire seulement avec la capacité', () => {
    const avec = mount(BarreVue, { props: { vue: 'simplifiee', avecCapacite: true }, global })
    expect(segments(avec).slice(0, 2)).toEqual([['Grille', 'false'], ['Roadmap', 'true']])
    expect(segments(avec).slice(2)).toEqual([['Simplifiée', 'true'], ['Capacitaire', 'true'], ['Budget', 'true']])
    const sans = mount(BarreVue, { props: { vue: 'simplifiee', avecCapacite: false }, global })
    expect(segments(sans).slice(2).map((s) => s[0])).toEqual(['Simplifiée', 'Budget'])
  })
  it('un segment livré annonce son choix', async () => {
    const w = mount(BarreVue, { props: { vue: 'simplifiee', avecCapacite: false }, global })
    await w.find('button[data-cle="grille"]').trigger('click')
    expect(w.emitted('choisir')).toEqual([['grille']])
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

describe('page Arbitrage : cadre commun', () => {
  beforeEach(() => { vi.unstubAllGlobals(); remettreCookies(); document.body.innerHTML = '' })
  const installer = (opts: { peutCreer?: boolean; exercices?: readonly (typeof RESUME_EXERCICE)[]; budgetActif?: boolean; query?: Record<string, string>; clos?: boolean; grille?: (chemin: string) => unknown } = {}) => {
    fixerMode('lecture')
    const lire = vi.fn(async (chemin: string): Promise<unknown> => {
      if (chemin === 'budget/exercices') return { exercices: opts.exercices ?? [RESUME_EXERCICE], peutCreer: opts.peutCreer ?? true }
      if (/\/bandeau$/.test(chemin)) return bandeau({ clos: opts.clos })
      if (/\/grille/.test(chemin)) return opts.grille === undefined ? grille() : opts.grille(chemin)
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
  const monter = async () => {
    const w = mount(PageArbitrage, { global: { ...global, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' } } }, attachTo: document.body })
    await flushPromises()
    return w
  }

  it('charge l\'exercice ouvert le plus récent : bandeau, barre de vue, grille ; le bandeau est déplié en grille', async () => {
    const { lire } = installer()
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/bandeau')
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/grille')
    expect(w.find('[data-testid="barre-vue"]').exists()).toBe(true)
    expect(w.find('[data-testid="bandeau-campagne"]').exists()).toBe(true)
    expect(w.get('[data-testid="bandeau-chevron"]').attributes('aria-expanded')).toBe('true')
    expect(w.find('[data-testid="grille-arbitrage"]').exists()).toBe(true)
    expect(w.get('[data-testid="compteur-modifications"]').text()).toContain('3')
  })
  it('les critères de l\'URL partent au serveur ; une vue à venir ouvre la grille', async () => {
    const { lire } = installer({ query: { exercice: 'EXE-2027', vue: 'simplifiee', ordre: 'arbitrage', tri: 'total:desc', priorites: 'p1,p2' } })
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/grille?ordre=arbitrage&tri=total%3Adesc&priorites=p1%2Cp2')
    expect(w.find('[data-testid="grille-arbitrage"]').exists()).toBe(true)
  })
  it('replier le bandeau est mémorisé (cookie) sans relire le serveur', async () => {
    const { lire } = installer()
    const w = await monter()
    const appels = lire.mock.calls.length
    await w.get('[data-testid="bandeau-chevron"]').trigger('click')
    expect(w.get('[data-testid="bandeau-chevron"]').attributes('aria-expanded')).toBe('false')
    expect(lire.mock.calls.length).toBe(appels)
    expect(useCookie(COOKIE_BANDEAU).value).toEqual({ grille: false })
  })
  it('état vide : le bouton « Ouvrir un exercice » si le serveur l\'annonce, sinon la demande à l\'architecte', async () => {
    installer({ exercices: [], peutCreer: true })
    expect((await monter()).get('[data-testid="ouvrir-exercice"]').text()).toBe('Ouvrir un exercice')
    installer({ exercices: [], peutCreer: false })
    const sans = await monter()
    expect(sans.find('[data-testid="ouvrir-exercice"]').exists()).toBe(false)
    expect(sans.text()).toContain('Demandez')
  })
  it('exercice clos : barre en lecture (bascule et snapshot désactivés)', async () => {
    installer({ clos: true })
    const w = await monter()
    expect(w.findAll('[data-testid="bascule-edition"] button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(w.get('[data-testid="prendre-snapshot"]').attributes('disabled')).toBeDefined()
  })
  const EXERCICE_2028 = { ...RESUME_EXERCICE, id: 'EXE-2028', titre: 'Budget 2028', annee: 2028 }
  it('portefeuille inconnu (lien partagé) : l\'erreur est dans la zone de la grille, le cadre reste, « Réinitialiser » en sort', async () => {
    installer({ query: { exercice: 'EXE-2027', portefeuille: 'inconnu' }, grille: (c) => { if (c.includes('portefeuille=')) throw new Error('portefeuille_inconnu'); return grille() } })
    const w = await monter()
    expect(w.find('[data-testid="cadre-campagne"]').exists()).toBe(true)
    expect(w.find('[data-testid="barre-vue"]').exists()).toBe(true)
    expect(w.find('[data-testid="erreur-grille"]').exists()).toBe(true)
    expect(w.find('[data-testid="grille-arbitrage"]').exists()).toBe(false)
    await w.get('[data-testid="grille-reinitialiser"]').trigger('click')
    await flushPromises()
    expect(w.find('[data-testid="erreur-grille"]').exists()).toBe(false)
    expect(w.find('[data-testid="grille-arbitrage"]').exists()).toBe(true)
  })
  it('changer d\'exercice remet le filtre portefeuille à null : la grille de l\'autre exercice est lue sans lui', async () => {
    const { lire, navigateTo } = installer({
      exercices: [RESUME_EXERCICE, EXERCICE_2028], query: { exercice: 'EXE-2027', portefeuille: 'data' },
      grille: (c) => { if (c.includes('EXE-2028') && c.includes('portefeuille=')) throw new Error('portefeuille_inconnu'); return grille() },
    })
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/grille?portefeuille=data')
    await w.get('[data-testid="selecteur-exercice"]').setValue('EXE-2028')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('budget/exercices/EXE-2028/bandeau')
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2028/grille')
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2028', vue: 'grille' } }, { replace: true })
    expect(w.find('[data-testid="erreur-grille"]').exists()).toBe(false)
    expect(w.find('[data-testid="grille-arbitrage"]').exists()).toBe(true)
  })
  it('ouvrir la fiche ajoute une entrée d\'historique (le retour arrière la ferme) ; l\'onglet, les critères et la fermeture remplacent l\'entrée', async () => {
    const { navigateTo } = installer()
    const w = mount(PageArbitrage, { global: { ...global, stubs: { IdLink: true, FicheArbitrage: true } }, attachTo: document.body })
    await flushPromises()
    const g = w.getComponent({ name: 'GrilleArbitrage' })
    g.vm.$emit('ouvrir', 'INI-009', 'arbitrer')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: { exercice: 'EXE-2027', vue: 'grille', fiche: 'INI-009', onglet: 'arbitrer' } }, { replace: false })
    g.vm.$emit('ouvrir', 'INI-009', 'reduire')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith(expect.objectContaining({ query: expect.objectContaining({ onglet: 'reduire' }) }), { replace: true })
    g.vm.$emit('ouvrir', 'INI-003', 'detail')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith(expect.objectContaining({ query: expect.objectContaining({ fiche: 'INI-003' }) }), { replace: false })
    w.getComponent({ name: 'FicheArbitrage' }).vm.$emit('onglet', 'arbitrer')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith(expect.objectContaining({ query: expect.objectContaining({ fiche: 'INI-003', onglet: 'arbitrer' }) }), { replace: true })
    g.vm.$emit('criteres', { ...CRITERES_PAR_DEFAUT, ordre: 'arbitrage' })
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith(expect.anything(), { replace: true })
    w.getComponent({ name: 'FicheArbitrage' }).vm.$emit('ferme')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/arbitrage', query: expect.not.objectContaining({ fiche: expect.anything() }) }, { replace: true })
  })
  it('une réponse de grille périmée est ignorée quand les critères changent vite', async () => {
    const attente: Array<(g: unknown) => void> = []
    installer({ grille: (c) => (c.includes('ordre=') ? new Promise((resolve) => { attente.push(resolve) }) : grille()) })
    const w = await monter()
    const ancienne = { ...grille(), compteurs: { affichees: 1, total: 1 } }
    const recente = { ...grille(), compteurs: { affichees: 99, total: 99 } }
    w.getComponent({ name: 'GrilleArbitrage' }).vm.$emit('criteres', { ...CRITERES_PAR_DEFAUT, ordre: 'arbitrage' })
    await flushPromises()
    w.getComponent({ name: 'GrilleArbitrage' }).vm.$emit('criteres', { ...CRITERES_PAR_DEFAUT, ordre: 'arbitrage', tri: { colonne: 'total', sens: 'desc' } })
    await flushPromises()
    expect(attente).toHaveLength(2)
    attente[1]?.(recente)
    await flushPromises()
    attente[0]?.(ancienne)
    await flushPromises()
    expect(w.getComponent({ name: 'GrilleArbitrage' }).props('grille')).toMatchObject({ compteurs: { affichees: 99 } })
  })
  it('extension Budget inactive : la page renvoie au Flash et ne rend rien', async () => {
    const { navigateTo } = installer({ budgetActif: false })
    const w = await monter()
    expect(navigateTo).toHaveBeenCalledWith('/flash')
    expect(w.find('[data-testid="cadre-campagne"]').exists()).toBe(false)
  })
})
