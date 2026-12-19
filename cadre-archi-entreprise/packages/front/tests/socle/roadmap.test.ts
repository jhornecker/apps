import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import ADaterRoadmap from '~/components/roadmap/ADaterRoadmap.vue'
import RoadmapDependances from '~/components/roadmap/RoadmapDependances.vue'
import RoadmapLignes from '~/components/roadmap/RoadmapLignes.vue'
import Page from '~/pages/roadmap.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import { rubriquesVisibles } from '~/utils/menu'
import { abscisseMetro, courbeLien, decalageRang, estVueRoadmap, hauteurMetro, rangeesDesBandes, teintePortefeuille, teintesDesBandes, VUES_ROADMAP, type LectureRoadmapApi } from '~/utils/roadmap'
import { roadmapAvecBudget, roadmapAvecBudgetNonRetenues, roadmapSansBudget, roadmapSansCapacite } from './roadmap-fixtures'

// Roadmap en lecture seule (UX-E12-F03) : les fixtures sont les vraies sorties de `lireRoadmapVues` (application/tests/roadmap-fixtures.test.ts, `-u` régénère).
const i18n = creerI18n()
const T = roadmapAvecBudget.fenetre.trimestres
const LIBELLES: Record<string, string> = { digital: 'Digital', finance: 'Finance', data: 'Data' }
const libelle = (c: string): string => LIBELLES[c] ?? c
const libT = (q: string): string => q
const stubs = { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, Chargement: true, Erreur: true, CampagneCapacitaire: { props: { exercice: String, campagne: String, lectureSeule: Boolean }, template: '<div class="etp-stub" :data-lecture-seule="String(lectureSeule)">{{ exercice }}</div>' } }
const monter = (composant: object, props: object) => mount(composant, { props, global: { plugins: [i18n], components: { Carte }, stubs } })

describe('téléchargement', () => {
  it('décode le base64 en octets', () => {
    expect([...octetsDepuisBase64(btoa('PK\u0003'))]).toEqual([0x50, 0x4b, 3])
  })
  it('crée un lien temporaire nommé, le clique, le retire et révoque l\'URL plus tard (jamais aussitôt : le téléchargement serait annulé)', () => {
    vi.useFakeTimers()
    const cree = vi.fn(() => 'blob:x')
    const revoque = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: cree, revokeObjectURL: revoque }))
    const liens: HTMLAnchorElement[] = []
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { liens.push(this) })
    declencherTelechargement('roadmap.pptx', 'application/octet-stream', new Uint8Array([1]))
    expect(liens[0]?.download).toBe('roadmap.pptx')
    expect(document.querySelector('a[download]')).toBeNull()
    expect(revoque).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(revoque).toHaveBeenCalledWith('blob:x')
    vi.useRealTimers()
    clic.mockRestore()
    vi.unstubAllGlobals()
  })
})

describe('utilitaires de la roadmap', () => {
  it('quatre vues, une vue inconnue n\'en est pas une', () => {
    expect(VUES_ROADMAP).toEqual(['simple', 'detaillee', 'dependances', 'capacitaire'])
    expect(estVueRoadmap('capacitaire')).toBe(true)
    expect(estVueRoadmap('simplifiee')).toBe(false)
  })
  it('rangées des bandes : au moins une par bande, cumulées', () => {
    expect(rangeesDesBandes([2, 0, 1])).toEqual([{ debut: 1, nombre: 2 }, { debut: 3, nombre: 1 }, { debut: 4, nombre: 1 }])
  })
  it('teinte du portefeuille d\'après son rang, 0 si inconnu ; teintes servies par les lignes', () => {
    expect(teintePortefeuille(['digital', 'finance'], 'finance')).toBe(2)
    expect(teintePortefeuille(['digital'], 'x')).toBe(0)
    expect(teintesDesBandes(roadmapAvecBudget.bandes)['digital']).toBe(1)
  })
  it('géométrie du métro : un trimestre = un pas, rang = décalage vertical, hauteur selon les lignes', () => {
    expect(abscisseMetro(T, '2027-T1')).toBe(175)
    expect(abscisseMetro(T, '2027-T3')).toBe(351)
    expect([0, 1, 2, 3, 4].map(decalageRang)).toEqual([-14, 14, -36, 36, -14])
    expect(hauteurMetro(3)).toBe(320)
    expect(courbeLien(10, 20, 100, 50)).toBe('M10 20 C50 20 60 50 100 50')
  })
  it('la rubrique Roadmap reste dans le menu, sans extension', () => {
    expect(rubriquesVisibles([]).map((r) => r.cle)).toContain('roadmap')
  })
})

describe('RoadmapLignes : vues Simple et Détaillée', () => {
  const props = (l: LectureRoadmapApi, detail: boolean) => ({ bandes: l.bandes, trimestres: l.fenetre.trimestres, annee: l.fenetre.annee, detail, libellePortefeuille: libelle, libelleTrimestre: libT })
  it('Simple : une barre par initiative, planifiée pleine, retenue en contour, badge de dépendance, aucun lot', () => {
    const w = monter(RoadmapLignes, props(roadmapAvecBudget, false))
    const nb = roadmapAvecBudget.bandes.reduce((n, b) => n + b.lignes.length, 0)
    expect(w.findAll('.barre-temps')).toHaveLength(nb)
    expect(w.findAll('.barre-temps.retenue').length).toBeGreaterThan(0)
    expect(w.findAll('.barre-temps.planifiee').length).toBeGreaterThan(0)
    expect(w.findAll('.barre.lot')).toHaveLength(0)
    expect(w.find('.badge').attributes('aria-label')).toBe('1 dépendance non tenue')
    expect(w.text()).toContain('Digital')
  })
  it('Détaillée : une barre par lot ; « à la suite » en pointillé, avant démarrage en alerte avec son équipe', () => {
    const w = monter(RoadmapLignes, props(roadmapAvecBudget, true))
    const lots = roadmapAvecBudget.bandes.flatMap((b) => b.lignes.flatMap((l) => l.lots))
    expect(w.findAll('.barre.lot')).toHaveLength(lots.length)
    expect(w.findAll('.barre.lot.suite')).toHaveLength(lots.filter((l) => l.aLaSuite).length)
    const alerte = w.find('.barre.lot.alerte')
    expect(alerte.exists()).toBe(true)
    expect(alerte.attributes('title')).toContain('Socle')
    expect(alerte.attributes('aria-label')).toContain('Avant le démarrage de l\'initiative')
  })
  it('sans Budget : bandes par priorité, barre pleine, portefeuille dans la barre, aucune situation', () => {
    const w = monter(RoadmapLignes, props(roadmapSansBudget, false))
    expect(roadmapSansBudget.bandes.every((b) => b.genre === 'priorite')).toBe(true)
    expect(w.text()).toContain('Priorité 1')
    expect(w.find('.barre-temps').attributes('title') ?? '').not.toMatch(/projetée|non retenue/)
    expect(w.findAll('.barre-temps.retenue')).toHaveLength(0)
  })
  it('non retenues : barre en pointillé', () => {
    const w = monter(RoadmapLignes, props(roadmapAvecBudgetNonRetenues, false))
    expect(w.findAll('.barre-temps.non_retenue').length).toBeGreaterThan(0)
  })
})

describe('ADaterRoadmap', () => {
  it('liste les initiatives sans démarrage avec leur date souhaitée ; rien si aucune', () => {
    const w = monter(ADaterRoadmap, { initiatives: roadmapAvecBudget.aDater, libellePortefeuille: libelle, libelleTrimestre: libT })
    expect(w.find('[data-testid="a-dater"]').exists()).toBe(roadmapAvecBudget.aDater.length > 0)
    expect(w.text()).toContain('À dater')
    expect(monter(ADaterRoadmap, { initiatives: [], libellePortefeuille: libelle, libelleTrimestre: libT }).find('[data-testid="a-dater"]').exists()).toBe(false)
  })
})

describe('RoadmapDependances : métro par lot', () => {
  const props = (l: LectureRoadmapApi) => ({ metro: l.metro, trimestres: l.fenetre.trimestres, teintes: teintesDesBandes(l.bandes), libellePortefeuille: libelle, libelleTrimestre: libT })
  it('un point par nœud, contour rouge avant démarrage, une flèche par lien résolu, tableau dessous', () => {
    const w = monter(RoadmapDependances, props(roadmapAvecBudget))
    const noeuds = roadmapAvecBudget.metro.bandes.flatMap((b) => b.noeuds)
    expect(w.findAll('circle')).toHaveLength(noeuds.length)
    expect(w.findAll('g.rouge').length).toBe(noeuds.filter((n) => n.avantDemarrage || n.nonTenu !== null).length)
    expect(w.findAll('path.lien')).toHaveLength(roadmapAvecBudget.metro.liens.filter((l) => l.fournit !== null).length)
    expect(w.find('details table').exists()).toBe(true)
    expect(w.findAll('button')).toHaveLength(0)
  })
  it('sans point : message explicite', () => {
    const w = monter(RoadmapDependances, { ...props(roadmapAvecBudget), metro: { bandes: [], liens: [] } })
    expect(w.text()).toContain('Aucun lot daté à relier')
  })
})

describe('page de la roadmap', () => {
  const lire = vi.fn()
  // La pastille « équipes » relit le serveur à part : on ne regarde que la dernière lecture de la roadmap.
  const derniereVue = (): string | undefined => lire.mock.calls.map((c) => String(c[0])).filter((c) => c.startsWith('roadmap/vues')).at(-1)
  const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>(async () => ({}))
  let courante: LectureRoadmapApi = roadmapAvecBudget
  let requete: Record<string, unknown> = {}
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); courante = roadmapAvecBudget; requete = {}
    lire.mockImplementation(async () => courante)
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: [], portefeuilles: [] })), charger: async () => undefined, libelle }))
    vi.stubGlobal('useRoute', () => ({ query: requete }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
  const boutons = (w: ReturnType<typeof monter>): string[] => w.findAll('button').map((b) => b.text())

  it('Simple par défaut : titre avec l\'exercice, lecture seule, légende, piste, tableau équivalent, À dater', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('roadmap/vues')
    expect(w.text()).toContain('Roadmap · exercice 2027')
    expect(w.text()).toContain('Lecture seule')
    expect(w.find('h2').text()).toBe('Quand livre-t-on ?')
    expect(w.find('[data-testid="legende-roadmap"]').exists()).toBe(true)
    expect(w.find('[data-testid="tableau-roadmap"]').exists()).toBe(true)
    expect(w.find('[data-testid="a-dater"]').exists()).toBe(true)
    expect(w.text()).toContain('Modifier dans la campagne')
  })
  it('aucun bouton d\'écriture : seuls « Autres vues » et l\'export sont des boutons (hors sélecteurs)', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(boutons(w).filter((b) => b !== '')).toEqual(['Autres vues ▾', 'Exporter en slide : vision simple', 'Exporter en slide : frise mensuelle'])
  })
  it('« Autres vues » propose les quatre questions et change la vue', async () => {
    const w = monter(Page, {})
    await flushPromises()
    await w.find('[data-testid="autres-vues"]').trigger('click')
    expect(w.findAll('[role="menuitemradio"]').map((b) => b.find('strong').text().replace('✓', '').trim())).toEqual(['Quand livre-t-on ?', 'Que contient chaque initiative ?', 'Qu\'est-ce qui bloque ?', 'Les équipes suffisent-elles ?'])
    await w.find('[data-cle="dependances"]').trigger('click')
    expect(w.find('h2').text()).toBe('Qu\'est-ce qui bloque ?')
  })
  it('exercice, année et non retenues passent par la requête ; la case et le compte des masquées sont sous Budget', async () => {
    requete = { exercice: 'EXE-2027' }
    const w = monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('roadmap/vues?exercice=EXE-2027')
    expect(w.text()).toContain('2 non retenues masquées')
    courante = roadmapAvecBudgetNonRetenues
    await w.find('input[type=checkbox]').setValue(true)
    await flushPromises()
    expect(derniereVue()).toBe('roadmap/vues?exercice=EXE-2027&nonRetenues=1')
  })
  it('sans Budget : ni lien vers la campagne, ni case, ni situation ; l\'année change la fenêtre', async () => {
    courante = roadmapSansBudget
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).toContain('Roadmap')
    expect(w.text()).not.toContain('Modifier dans la campagne')
    expect(w.find('input[type=checkbox]').exists()).toBe(false)
    expect(w.find('select').exists()).toBe(true)
    await w.find('select').setValue(String(roadmapSansBudget.fenetre.annees[0]))
    await flushPromises()
    expect(derniereVue()).toBe(`roadmap/vues?annee=${String(roadmapSansBudget.fenetre.annees[0])}`)
  })
  it('vue demandée par l\'URL : Détaillée, Dépendances, Capacitaire ; une vue inconnue se lit comme Simple', async () => {
    requete = { vue: 'detaillee' }
    let w = monter(Page, {})
    await flushPromises()
    expect(w.findAll('.barre.lot').length).toBeGreaterThan(0)
    requete = { vue: 'dependances' }
    w = monter(Page, {})
    await flushPromises()
    expect(w.find('svg').exists()).toBe(true)
    requete = { vue: 'capacitaire' }
    w = monter(Page, {})
    await flushPromises()
    expect(w.find('[data-testid="charge-equipes"]').exists()).toBe(true)
    requete = { vue: 'inconnue' }
    w = monter(Page, {})
    await flushPromises()
    expect(w.find('[data-testid="legende-roadmap"]').exists()).toBe(true)
  })
  it('Capacitaire : ETP repris en lecture seule sur l\'exercice servi ; sans ETP, le tableau des lots seul', async () => {
    requete = { vue: 'capacitaire' }
    let w = monter(Page, {})
    await flushPromises()
    expect(w.find('.etp-stub').attributes('data-lecture-seule')).toBe('true')
    courante = roadmapSansCapacite
    w = monter(Page, {})
    await flushPromises()
    expect(w.find('.etp-stub').exists()).toBe(false)
    expect(w.find('[data-testid="charge-equipes"]').exists()).toBe(true)
  })
  it('l\'export de la vision simple n\'est offert que sur la vue simple (rejeu 19/12, E1)', async () => {
    requete = { vue: 'detaillee' }
    const w = monter(Page, {})
    await flushPromises()
    expect(w.find('[data-testid="exporter-roadmap"]').exists()).toBe(false)
  })
  it('exporter : le seul appel d\'écriture, avec l\'exercice affiché ; le fichier est téléchargé', async () => {
    const telecharge = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(telecharge)
    ecrire.mockResolvedValue({ nom: 'roadmap-2027-01-01.pptx', type: 'application/octet-stream', contenuBase64: btoa('PK') })
    const w = monter(Page, {})
    await flushPromises()
    await w.find('[data-testid="exporter-roadmap"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('commandes/exporterRoadmap', 'POST', { exercice: 'EXE-2027', nonRetenues: false })
    expect(telecharge).toHaveBeenCalled()
    expect(w.text()).toContain('Export prêt')
  })
  it('exporter : une erreur est dite, rien n\'est téléchargé', async () => {
    ecrire.mockRejectedValue({ data: { code: 'rendu_indisponible' } })
    const w = monter(Page, {})
    await flushPromises()
    await w.find('[data-testid="exporter-roadmap"]').trigger('click')
    await flushPromises()
    expect(w.text()).not.toContain('Export prêt')
  })
  it('erreur de lecture : l\'écran d\'erreur, jamais une page vide', async () => {
    lire.mockRejectedValue(new Error('x'))
    const w = monter(Page, {})
    await flushPromises()
    expect(w.findComponent({ name: 'Erreur' }).exists() || w.html().includes('erreur')).toBe(true)
  })
})
