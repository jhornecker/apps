import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import RoadmapSimplifiee from '~/components/roadmap/RoadmapSimplifiee.vue'
import Page from '~/pages/roadmap.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { rubriquesVisibles } from '~/utils/menu'
import { texteInsight, type InsightApi } from '~/utils/planification'
import { estVueRoadmap, pourcentMois, pourcentTrimestre, rangeesDesBandes, teintePortefeuille, VUES_ROADMAP, type BarreRoadmapApi, type VueRoadmapApi } from '~/utils/roadmap'

const i18n = creerI18n()
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const barre = (initiative: string, debut: string, duree: number, extra: Partial<BarreRoadmapApi> = {}): BarreRoadmapApi => ({
  initiative, titre: `Titre ${initiative}`, origine: 'metier', maturite: 'indicative', debut, duree, fin: debut, ligne: 0, ligneMetro: 0, horsFenetre: false, pointille: false,
  nonTenu: null, adherences: 0, enRelation: false, losanges: [], ...extra,
})
const vue = (surcharge: Partial<VueRoadmapApi> = {}): VueRoadmapApi => ({
  etat: 'simulee', raisons: { simules: ['digital'], nonArbitres: ['data'] }, composition: null,
  choix: [
    { portefeuille: 'digital', scenarios: [{ id: 'SCN-001', titre: 'scénario B', statut: 'brouillon' }] },
    { portefeuille: 'finance', scenarios: [{ id: 'SCN-002', titre: 'référence', statut: 'elu' }] },
    { portefeuille: 'data', scenarios: [] },
  ],
  selection: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'SCN-002' }, { portefeuille: 'data', choix: 'souhaite' }],
  fenetre: { annee: 2027, trimestres: T, annees: [2026, 2027, 2028, 2029] },
  filtres: { origine: null, maturite: null }, affichees: 4, total: 4, masquees: 0,
  bandes: [
    {
      portefeuille: 'digital', source: { type: 'scenario', id: 'SCN-001', statut: 'brouillon', titre: 'scénario B' }, elu: null, alerte: null, lignes: 2, lignesMetro: 2, horsFenetre: 0,
      barres: [
        barre('INI-022', '2027-T1', 4, { fin: '2027-T4' }),
        barre('INI-009', '2027-T3', 2, { fin: '2027-T4', ligne: 1, nonTenu: 'rouge', adherences: 1, losanges: [{ porte: 'a', etat: 'franchie', date: '2027-03-15', mois: 2.45 }, { porte: 'b', etat: 'prevue', date: '2027-09-01', mois: 8 }] }),
      ],
    },
    { portefeuille: 'finance', source: { type: 'scenario', id: 'SCN-002', statut: 'elu', titre: 'référence' }, elu: 'SCN-002', alerte: null, lignes: 1, lignesMetro: 1, horsFenetre: 0, barres: [barre('INI-041', '2027-T2', 5, { fin: '2028-T2', origine: 'technique' })] },
    { portefeuille: 'data', source: { type: 'souhaite' }, elu: null, alerte: null, lignes: 1, lignesMetro: 1, horsFenetre: 0, barres: [barre('INI-050', '2027-T1', 2, { fin: '2027-T2', pointille: true })] },
  ],
  insights: {
    simplifiee: {
      bandeau: [
        { code: 'roadmap_initiatives', ton: 'neutre', params: { n: 4, portefeuilles: 3 } },
        { code: 'roadmap_non_tenues', ton: 'alerte', params: { n: 1 } },
        { code: 'roadmap_non_arbitres', ton: 'info', params: { portefeuilles: ['data'] } },
      ],
      lecture: [{ code: 'roadmap_attend', ton: 'alerte', params: { attend: 'INI-009', attendTitre: 'Portail', attendPortefeuille: 'digital', fournit: 'INI-041', fournitTitre: 'Migration ERP', fournitPortefeuille: 'finance', fin: '2028-T2' } }],
    },
    dependances: { bandeau: [], lecture: [] },
  },
  correspondances: [], noeuds: [], flux: { portefeuilles: [], cellules: [], centre: null },
  ...surcharge,
})

const monter = (composant: object, props: object, global: object = {}) =>
  mount(composant, { props, global: { plugins: [i18n], components: { Carte }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, Chargement: true, Erreur: true }, ...global } })

describe('utilitaires de la roadmap', () => {
  it('rangées des bandes : au moins une par bande, cumulées', () => {
    expect(rangeesDesBandes([2, 0, 1])).toEqual([{ debut: 1, nombre: 2 }, { debut: 3, nombre: 1 }, { debut: 4, nombre: 1 }])
  })
  it('positions en pourcentage de la fenêtre', () => {
    expect(pourcentMois(6)).toBe(25)
    expect(pourcentMois(24)).toBe(100)
    expect(pourcentTrimestre(T, '2027-T3')).toBe(25)
    expect(pourcentTrimestre(T, '2027-T3', true)).toBe(37.5)
    expect(pourcentTrimestre(T, '2026-T4')).toBeNull()
    expect(pourcentTrimestre(T, '2029-T2')).toBeNull()
  })
  it('teinte du portefeuille d\'après son rang, 0 si inconnu', () => {
    expect(teintePortefeuille(['digital', 'finance'], 'finance')).toBe(2)
    expect(teintePortefeuille(['digital'], 'x')).toBe(0)
    expect(teintePortefeuille(Array.from({ length: 7 }, (_, i) => `p${String(i)}`), 'p6')).toBe(1)
  })
  it('la vue capacitaire n\'est pas offerte : aucune vue ni libellé de capacité', () => {
    expect(VUES_ROADMAP).not.toContain('capacitaire')
    expect(estVueRoadmap('capacitaire')).toBe(false)
    const valeurs = (n: unknown): string[] => (typeof n === 'string' ? [n] : typeof n === 'object' && n !== null ? Object.values(n).flatMap(valeurs) : [])
    const textes = valeurs((i18n.global.messages.value['fr'] as { roadmap: object }).roadmap).join('\n')
    expect(/squad|capacitaire|capacité|occupation/i.test(textes)).toBe(false)
  })
  it('la rubrique Roadmap est entre Flash et Planification, sans extension', () => {
    const cles = rubriquesVisibles([]).map((r) => r.cle)
    expect(cles.slice(0, 3)).toEqual(['flash', 'roadmap', 'planification'])
  })
  it('compose les phrases de la roadmap depuis les codes et les paramètres', () => {
    const tr = { t: (cle: string, params?: Record<string, unknown>, plural?: number) => (plural === undefined ? i18n.global.t(cle, params ?? {}) : i18n.global.t(cle, params ?? {}, plural)), trimestre: (q: string) => q, portefeuille: (c: string) => c.toUpperCase() }
    const phrase = (i: InsightApi): string => texteInsight(i, tr)
    expect(phrase({ code: 'roadmap_initiatives', ton: 'neutre', params: { n: 16, portefeuilles: 3 } })).toBe('16 initiatives sur 3 portefeuilles')
    expect(phrase({ code: 'roadmap_non_tenues', ton: 'alerte', params: { n: 2 } })).toBe('2 dépendances entre portefeuilles non tenues')
    expect(phrase({ code: 'roadmap_non_arbitres', ton: 'info', params: { portefeuilles: ['data'] } })).toBe('DATA non arbitré : dates souhaitées affichées')
    expect(phrase({ code: 'roadmap_demarrages', ton: 'neutre', params: { n: 5, trimestre: '2027-T1' } })).toBe('2027-T1 : 5 initiatives démarrent, tous portefeuilles confondus')
    expect(phrase({ code: 'correspondances_non_tenues', ton: 'alerte', params: { n: 2, mois: 15 } })).toBe('2 non tenues · cumul 15 mois d\'écart')
    expect(phrase({ code: 'flux_centre', ton: 'neutre', params: { portefeuille: 'digital', attend: ['finance', 'data'], attendu: ['data'] } })).toContain('DIGITAL est au centre')
    expect(phrase({ code: 'inconnu' as never, ton: 'neutre', params: {} })).toBe('inconnu')
  })
})

describe('RoadmapSimplifiee', () => {
  const props = (v = vue()) => ({ vue: v, origines: ['metier', 'architecture', 'technique'], libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => (c === 'finance' ? 'Finance' : c === 'data' ? 'Data' : 'Digital') })
  it('une bande par portefeuille, avec son scénario et son statut à gauche', () => {
    const w = monter(RoadmapSimplifiee, props())
    const bandes = w.findAll('.etiquette-bande')
    expect(bandes.map((b) => b.find('strong').text())).toEqual(['Digital', 'Finance', 'Data'])
    expect(bandes[0]?.text()).toContain('Scénario scénario B')
    expect(bandes[0]?.text()).toContain('Brouillon')
    expect(bandes[1]?.text()).toContain('Élu')
    expect(bandes[2]?.text()).toContain('non arbitré')
    expect(bandes[2]?.text()).toContain('Dates souhaitées')
  })
  it('barres rangées par le serveur : la ligne décide de la rangée dans la bande', () => {
    const w = monter(RoadmapSimplifiee, props())
    const rangee = (id: string) => (w.find(`[data-initiative="${id}"]`).element as HTMLElement).style.gridRow
    expect(rangee('INI-022')).toBe('1')
    expect(rangee('INI-009')).toBe('2')
    expect(rangee('INI-041')).toBe('3')
    expect(rangee('INI-050')).toBe('4')
  })
  it('lecture seule : aucune poignée, aucun geste, aucun glisser', async () => {
    const w = monter(RoadmapSimplifiee, props())
    const b = w.find('[data-initiative="INI-022"]')
    expect(w.find('.poignee').exists()).toBe(false)
    await b.trigger('keydown', { key: 'ArrowRight' })
    expect(Object.keys(w.emitted()).filter((k) => !/^(key|click|focus|pointer|mouse)/.test(k))).toEqual([])
    expect(w.html()).not.toContain('draggable')
  })
  it('dates souhaitées en pointillé ; badges ⛓ et ⚠ lisibles par le clavier et les lecteurs d\'écran', () => {
    const w = monter(RoadmapSimplifiee, props())
    expect(w.find('[data-initiative="INI-050"]').classes()).toContain('pointille')
    expect(w.find('[data-initiative="INI-022"]').classes()).not.toContain('pointille')
    const b = w.find('[data-initiative="INI-009"]')
    expect(b.find('.badge.nontenu').attributes('aria-label')).toBe('dépendance bloquante non tenue entre portefeuilles')
    expect(b.find('.badge.nontenu').classes()).toContain('rouge')
    expect(b.find('.badge.adherence').exists()).toBe(true)
    expect(b.attributes('tabindex')).toBe('0')
    expect(b.attributes('aria-label')).toContain('maturité du chiffrage indicative')
    expect(b.attributes('aria-label')).toContain('porte A franchie le')
    expect(b.attributes('aria-label')).toContain('porte B prévue le')
    expect(w.find('[data-initiative="INI-050"]').attributes('aria-label')).toContain('dates souhaitées, non arbitrées')
  })
  it('losanges de porte : plein si franchie, vide si prévue, positionnés dans la fenêtre ; hors fenêtre : non dessiné', () => {
    const w = monter(RoadmapSimplifiee, props())
    const l = w.findAll('.losange')
    expect(l.map((x) => x.classes().filter((c) => c === 'plein' || c === 'vide')[0])).toEqual(['plein', 'vide'])
    expect((l[0]?.element as HTMLElement).style.left).toBe('10.21%')
    const hors = vue()
    const b = hors.bandes[0]
    const sans = vue({ bandes: [{ ...(b as NonNullable<typeof b>), barres: [barre('INI-009', '2027-T3', 1, { losanges: [{ porte: 'a', etat: 'franchie', date: '2031-01-01', mois: null }] })] }] })
    expect(monter(RoadmapSimplifiee, props(sans)).find('.losange').exists()).toBe(false)
  })
  it('une barre hors fenêtre n\'est pas dessinée ; lien vers la planification du scénario, pas pour les dates souhaitées', () => {
    const base = vue()
    const b = base.bandes[0]
    const v = vue({ bandes: [{ ...(b as NonNullable<typeof b>), horsFenetre: 1, barres: [...(b?.barres ?? []), barre('INI-099', '2031-T1', 1, { horsFenetre: true, ligne: -1 })] }, ...base.bandes.slice(1)] })
    const w = monter(RoadmapSimplifiee, props(v))
    expect(w.find('[data-initiative="INI-099"]').exists()).toBe(false)
    const liens = w.findAll('a[href^="/planification"]')
    expect(liens.map((a) => a.attributes('href'))).toEqual(['/planification?scenario=SCN-001', '/planification?scenario=SCN-002'])
  })
  it('rien à afficher : message explicite', () => {
    const v = vue({ bandes: vue().bandes.map((b) => ({ ...b, barres: [], lignes: 0 })) })
    expect(monter(RoadmapSimplifiee, props(v)).text()).toContain('Aucune initiative n\'est placée')
  })
})

describe('page de la roadmap', () => {
  const lire = vi.fn()
  const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>(async () => ({}))
  let roles: string[] = ['architecte']
  let courante = vue()
  let requete: Record<string, unknown> = {}
  const PARAM = { origines: ['metier', 'technique'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }] }
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']; courante = vue(); requete = {}
    lire.mockImplementation(async () => courante)
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => PARAM), charger: async () => undefined, libelle: (c: string) => PARAM.portefeuilles.find((p) => p.code === c)?.libelle ?? c }))
    vi.stubGlobal('useRoute', () => ({ query: requete }))
    vi.stubGlobal('navigateTo', vi.fn())
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('lit la roadmap, affiche la barre de composition, l\'état, le bandeau, la lecture et les bandes', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('roadmap/vues')
    expect(lire).toHaveBeenCalledTimes(1)
    expect(w.text()).toContain('Composition')
    expect(w.text()).toContain('Roadmap simulée')
    expect(w.text()).toContain('4 initiatives sur 3 portefeuilles')
    expect(w.text()).toContain('1 dépendance entre portefeuilles non tenue')
    expect(w.text()).toContain('Data non arbitré : dates souhaitées affichées')
    expect(w.text()).toContain('Lecture de la roadmap')
    expect(w.text()).toContain('INI-009 Portail (Digital) attend INI-041 Migration ERP (Finance), prévue jusqu\'au T2 2028')
    expect(w.findAll('.etiquette-bande')).toHaveLength(3)
    expect(w.findAll('.composition select')).toHaveLength(3)
  })
  it('un sélecteur de portefeuille relit la roadmap avec la sélection complète ; rien n\'est écrit', async () => {
    const w = monter(Page, {})
    await flushPromises()
    lire.mockClear()
    const sel = w.findAll('.composition select')[2]
    await sel?.setValue('souhaite')
    await w.findAll('.composition select')[0]?.setValue('souhaite')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('roadmap/vues?selection=digital%3Asouhaite%2Cfinance%3ASCN-002%2Cdata%3Asouhaite&annee=2027')
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('filtres : origine et maturité passent par la requête ; le décompte « affichées sur » le dit', async () => {
    const w = monter(Page, {})
    await flushPromises()
    lire.mockClear()
    courante = vue({ filtres: { origine: null, maturite: 'macro' }, affichees: 1, total: 4 })
    const [, origine, maturite] = w.findAll('.entete select')
    await maturite?.setValue('macro')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith(expect.stringContaining('maturite=macro'))
    expect(w.text()).toContain('1 initiative affichée sur 4')
    await origine?.setValue('technique')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith(expect.stringMatching(/origine=technique.*maturite=macro|maturite=macro.*origine=technique/))
  })
  it('paramètres de l\'URL : sélection, composition, filtres', async () => {
    requete = { selection: 'digital:souhaite', maturite: 'fermee', origine: 'technique' }
    monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('roadmap/vues?selection=digital%3Asouhaite&origine=technique&maturite=fermee')
    lire.mockClear()
    requete = { composition: 'CMP-2026-01' }
    monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('roadmap/vues?composition=CMP-2026-01')
  })
  it('un choix invalide est dit, le défaut s\'affiche', async () => {
    const v = vue()
    courante = vue({ bandes: [{ ...(v.bandes[0] as NonNullable<(typeof v.bandes)[0]>), alerte: 'choix_invalide' }, ...v.bandes.slice(1)] })
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).toContain('Le choix demandé pour Digital est inutilisable')
  })
  it('lecture seule : aucune action d\'écriture de placement ; seul l\'architecte fige un cliché', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).toContain('Comparer à un cliché')
    expect(w.text()).toContain('Figer un cliché')
    expect(w.text()).not.toMatch(/Dupliquer|Soumettre|Proposer un placement/)
    roles = ['lecteur']
    const l = monter(Page, {})
    await flushPromises()
    expect(l.text()).not.toContain('Figer un cliché')
    expect(l.text()).toContain('Comparer à un cliché')
  })
  it('figer un cliché : motif obligatoire, écrit creerCliche avec la sélection affichée', async () => {
    ecrire.mockResolvedValue({ id: 'CLI-2026-01' })
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Figer un cliché')?.trigger('click')
    await w.find('form input[type="text"]').setValue('Comité de décembre')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerCliche', 'POST', {
      motif: 'Comité de décembre', selection: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'SCN-002' }, { portefeuille: 'data', choix: 'souhaite' }],
    })
    expect(w.text()).toContain('Cliché CLI-2026-01 figé.')
  })
  it('comparer mène à l\'écran Scénarios, onglet composition', async () => {
    const aller = vi.fn()
    vi.stubGlobal('navigateTo', aller)
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Comparer à un cliché')?.trigger('click')
    expect(aller).toHaveBeenCalledWith('/scenarios?onglet=composition')
  })
  it('extension Capacité inactive : aucune trace (ni onglet, ni libellé)', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).not.toMatch(/capacit|squad|plafond|nominal/i)
    expect(w.find('[role="radio"]').exists()).toBe(false)
  })
  it('erreur de lecture : l\'écran d\'erreur, jamais une page vide', async () => {
    lire.mockRejectedValue(new Error('x'))
    const w = monter(Page, {})
    await flushPromises()
    expect(w.findComponent({ name: 'Erreur' }).exists() || w.html().includes('erreur')).toBe(true)
  })
})
