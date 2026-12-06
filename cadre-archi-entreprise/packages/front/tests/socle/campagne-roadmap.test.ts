import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CampagneBudget from '~/components/budget/roadmap/CampagneBudget.vue'
import CampagneCapacitaire from '~/components/budget/roadmap/CampagneCapacitaire.vue'
import CampagneSimplifiee from '~/components/budget/roadmap/CampagneSimplifiee.vue'
import { creerI18n } from '~/i18n/options'
import { nombreDeRangees, rangerBlocs, trimestreCible, type BlocCampagneApi, type RoadmapBudgetApi, type RoadmapCampagneApi, type RoadmapCapacitaireApi, type SerieChargeApi } from '~/utils/roadmap-campagne'
import { fixerMode } from '../cookies'
import { LIBELLES_PORTEFEUILLES } from './budget-fixtures'

// Roadmap de campagne (UX-E04-F09) : les trois vues, mises en forme de ce que le serveur rend ; le lissage ne s'écrit que sur geste.
const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c
const HORIZON = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ')

const bloc = (initiative: string, surcharge: Partial<BlocCampagneApi> = {}): BlocCampagneApi => ({
  initiative, titre: `Titre ${initiative}`, portefeuille: 'digital', priorite: 'p1', reliquat: false, datee: true, etalee: false, ajustee: false, debut: '2027-T1', fin: '2027-T2', colonne: 0, etendue: 2, coupeAvant: false, coupeApres: false,
  buildExercice: 400_000, totalExercice: 430_000, coutTotalAlloue: 400_000, coutTotalDemande: 400_000, report: 0, chargeInterneJhExercice: 120, dependancesNonTenues: [], annotation: null, empreinte: `emp-${initiative}`, deplacable: true, ...surcharge,
})
const frise = (): RoadmapCampagneApi => ({
  exercice: 'EXE-2027', trimestres: HORIZON,
  bandes: [
    { portefeuille: 'digital', aPlacer: 2, sansDate: 1, blocs: [bloc('INI-001'), bloc('INI-002', { colonne: 1, debut: '2027-T2', fin: '2027-T3' }), bloc('INI-004', { datee: false, colonne: 2, debut: '2027-T3', fin: '2027-T4', deplacable: false })] },
    { portefeuille: 'data', aPlacer: 0, sansDate: 0, blocs: [bloc('INI-009', { portefeuille: 'data', debut: '2027-T1', annotation: 'À revoir', dependancesNonTenues: ['INI-001'] })] },
  ],
})
const installer = (reponses: Record<string, unknown>, ecritures: { chemin: string; corps: unknown }[] = []) => {
  const lire = vi.fn(async (chemin: string): Promise<unknown> => {
    const cle = Object.keys(reponses).find((k) => chemin.includes(k))
    if (cle === undefined) throw new Error(`lecture inattendue : ${chemin}`)
    return reponses[cle]
  })
  const ecrire = vi.fn(async (chemin: string, _m: string, corps?: unknown): Promise<unknown> => {
    ecritures.push({ chemin, corps })
    const r = reponses[`POST ${chemin}`]
    if (r instanceof Error) throw r
    return r ?? {}
  })
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  return { lire, ecrire, ecritures }
}
beforeEach(() => {
  vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle }))
  vi.stubGlobal('useState', (_c: string, init: () => unknown) => ref(init()))
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => ['architecture', 'budget', 'capacite']), charger: async () => undefined, active: () => true }))
})

describe('mise en page de la frise (utils)', () => {
  it('rangerBlocs : un bloc par rangée tant qu\'ils se chevauchent, sinon la même', () => {
    const r = rangerBlocs([{ initiative: 'a', colonne: 0, etendue: 2 }, { initiative: 'b', colonne: 1, etendue: 2 }, { initiative: 'c', colonne: 2, etendue: 1 }, { initiative: 'd', colonne: 4, etendue: 1 }])
    expect([...r.entries()]).toEqual([['a', 0], ['b', 1], ['c', 0], ['d', 0]])
    expect(nombreDeRangees(r)).toBe(2)
    expect(nombreDeRangees(new Map())).toBe(0)
  })
  it('trimestreCible : l\'écart appliqué, jamais hors de la piste', () => {
    expect(trimestreCible(HORIZON, '2027-T4', 1)).toBe('2028-T1')
    expect(trimestreCible(HORIZON, '2027-T1', -1)).toBeNull()
    expect(trimestreCible(HORIZON, '2028-T3', 2)).toBeNull()
    expect(trimestreCible(HORIZON, '2027-T2', 0)).toBeNull()
  })
})

describe('CampagneSimplifiee', () => {
  const monter = async (mode: 'lecture' | 'edition', portefeuille: string | null = null, api = installer({ '/roadmap': frise() })) => {
    fixerMode(mode)
    const w = mount(CampagneSimplifiee, { props: { exercice: 'EXE-2027', portefeuille, libelle, version: 0 }, global, attachTo: document.body })
    await flushPromises()
    return { w, ...api }
  }

  it('lecture : les blocs datés ; les « à placer » (fantômes) par la case ; « N à placer » mène à la grille filtrée', async () => {
    const { w } = await monter('lecture')
    expect(w.findAll('.bloc').map((b) => b.attributes('data-initiative'))).toEqual(['INI-001', 'INI-002', 'INI-009'])
    await w.get('[data-testid="montrer-a-placer"]').setValue(true)
    const fantome = w.get('.bloc[data-initiative="INI-004"]')
    expect(fantome.classes()).toContain('fantome')
    expect(w.get('[data-testid="lien-a-placer"]').attributes('href')).toBe('/arbitrage?exercice=EXE-2027&vue=grille&planification=a_placer&portefeuille=digital')
    expect(w.text()).toContain('Tout est placé')
  })

  it('édition : les fantômes d\'office, pas de case ; la requête porte le portefeuille choisi', async () => {
    const { w, lire } = await monter('edition', 'digital')
    expect(w.find('[data-testid="montrer-a-placer"]').exists()).toBe(false)
    expect(w.find('.bloc[data-initiative="INI-004"]').exists()).toBe(true)
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/roadmap?portefeuille=digital')
  })

  it('le bloc montre le coût en k€ ; l\'infobulle donne les chiffres du serveur, l\'annotation et les dépendances', async () => {
    const { w } = await monter('lecture')
    const b = w.get('.bloc[data-initiative="INI-009"]')
    expect(net(b.text())).toContain('400 k€')
    await b.get('.infobulle').trigger('mouseenter')
    const bulle = net(b.get('[role="tooltip"]').text())
    expect(bulle).toContain('INI-009')
    expect(bulle).toContain('À revoir')
    expect(bulle).toContain('INI-001')
    expect(bulle).toContain('120 j/h')
  })

  it('un clic sur un bloc ouvre la fiche d\'arbitrage', async () => {
    const { w } = await monter('lecture')
    await w.get('.bloc[data-initiative="INI-002"] button.corps').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['INI-002']])
  })

  it('édition : flèche droite = definirDemarrage au trimestre suivant avec l\'empreinte lue ; la vue est relue', async () => {
    const { w, ecritures, lire } = await monter('edition')
    const appels = lire.mock.calls.length
    await w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(ecritures).toEqual([{ chemin: 'commandes/definirDemarrage', corps: { id: 'INI-001', empreinte: 'emp-INI-001', exercice: 'EXE-2027', demarrage: '2027-T2' } }])
    expect(w.emitted('modifie')).toHaveLength(1)
    expect(lire.mock.calls.length).toBeGreaterThan(appels)
  })

  it('lecture, bloc non déplaçable ou hors de la piste : aucun geste', async () => {
    const lecture = await monter('lecture')
    await lecture.w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowRight' })
    expect(lecture.ecritures).toEqual([])
    const edition = await monter('edition')
    await edition.w.get('.bloc[data-initiative="INI-004"] button.corps').trigger('keydown', { key: 'ArrowRight' })
    await edition.w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowLeft' })
    await flushPromises()
    expect(edition.ecritures).toEqual([])
  })

  it('refus du serveur : le message est affiché, rien d\'autre ne change', async () => {
    const erreur = Object.assign(new Error('refus'), { data: { erreur: { code: 'conflit_modification' } } })
    const { w } = await monter('edition', null, installer({ '/roadmap': frise(), 'POST commandes/definirDemarrage': erreur }))
    await w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.emitted('modifie')).toBeUndefined()
  })

  it('échec de lecture : le message de la vue, aucun bloc', async () => {
    fixerMode('lecture')
    vi.stubGlobal('useApi', () => ({ lire: async () => { throw new Error('x') }, ecrire: vi.fn() }))
    const w = mount(CampagneSimplifiee, { props: { exercice: 'EXE-2027', portefeuille: null, libelle, version: 0 }, global })
    await flushPromises()
    expect(w.find('.bloc').exists()).toBe(false)
    expect(w.text()).toContain('La Roadmap n\'a pas pu être lue.')
  })
})

const budget = (): RoadmapBudgetApi => ({
  exercice: 'EXE-2027',
  trimestres: HORIZON.map((q, i) => ({
    trimestre: q, dansExercice: i < 4,
    segments: [
      { cle: 'p-digital', genre: 'portefeuille' as const, portefeuille: 'digital', teinte: 1, valeur: 300_000 },
      { cle: 'r-digital', genre: 'reliquats' as const, portefeuille: 'digital', teinte: 1, valeur: i === 0 ? 100_000 : 0 },
      { cle: 'run', genre: 'run' as const, portefeuille: null, teinte: 0, valeur: i > 1 ? 50_000 : 0 },
    ],
    runInduit: i > 1 ? 50_000 : 0, total: 400_000,
    infobulle: {
      total: 400_000, reference: 775_000, ecart: 375_000,
      groupes: [
        { portefeuille: 'digital', teinte: 1, valeur: 350_000, lignes: [{ initiative: 'INI-001', titre: 'Parcours', valeur: 300_000, reliquat: false, nature: null }, { initiative: 'INI-009', titre: 'Reliquat X', valeur: 50_000, reliquat: true, nature: null }] },
        { portefeuille: 'finance', teinte: 2, valeur: 0, lignes: [] },
      ],
      global: [{ cle: 'run_induit' as const, code: null, valeur: 50_000, compte: true, capacite: null, lignes: i > 1 ? [{ initiative: 'INI-004', titre: 'Facturation', valeur: 50_000, reliquat: false, nature: 'licences' }] : [] }],
    },
  })),
  repere: 775_000,
  legende: [{ portefeuille: 'digital', teinte: 1 }, { portefeuille: 'finance', teinte: 2 }],
  indicateurs: { budgetProjets: 3_100_000, projete: 5_971_250, ecart: -2_871_250, runInduit: 291_250, engageSuivant: 1_553_250 },
  tableau: [{ portefeuille: 'digital', nature: 'nouvelles', parTrimestre: [300_000, 300_000, 300_000, 300_000], total: 1_200_000, enveloppe: 900_000, ecart: -300_000 }],
  suivant: { engages: [{ initiative: 'INI-101', titre: 'Refonte', nature: 'engage_reconduit', montant: 800_000 }], runBasculant: [{ initiative: 'INI-001', titre: 'Parcours', nature: 'tma', montantAnnuel: 30_000 }] },
  capexOpex: { capex: 2_000_000, opex: 500_000, interne: 1, externe: 1, accompagnement: 0, run: 0 },
})

describe('CampagneBudget', () => {
  const monter = async () => {
    installer({ '/roadmap-budget': budget() })
    const w = mount(CampagneBudget, { props: { exercice: 'EXE-2027', libelle, version: 0 }, global, attachTo: document.body })
    await flushPromises()
    return w
  }
  it('cinq indicateurs aux chiffres du serveur, écart négatif en alerte', async () => {
    const w = await monter()
    const textes = w.findAll('[data-testid="indicateurs-budget"] .tuile').map((t) => net(t.text()))
    expect(textes).toHaveLength(5)
    expect(textes[0]).toContain('3 100 k€')
    expect(textes[2]).toContain('-2 871 k€')
    expect(w.get('[data-testid="indicateurs-budget"] .tuile:nth-child(3) .valeur').classes()).toContain('c-ecart')
  })
  it('huit barres, le séparateur après la quatrième, le repère budget ÷ 4, les reliquats hachurés', async () => {
    const w = await monter()
    expect(w.findAll('[data-colonne]')).toHaveLength(8)
    expect(w.find('line.separateur').exists()).toBe(true)
    expect(w.find('line[data-repere="repere"]').exists()).toBe(true)
    expect(w.findAll('rect.voile').length).toBeGreaterThan(0)
    expect(w.findAll('.legende [data-legende]').map((l) => net(l.text()))).toEqual(['Digital', 'Finance', 'Reliquats (hachuré)', 'Run induit'])
    expect(w.get('[data-colonne="2028-T1"]').classes()).toContain('estompee')
  })
  it('infobulle de barre : groupes par portefeuille puis run induit au global, tels que servis', async () => {
    const w = await monter()
    const panneau = (): string => net(w.get('[data-testid="panneau-trimestre"]').text())
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    expect(w.get('[data-testid="panneau-trimestre"]').attributes('aria-live')).toBe('polite')
    expect(panneau()).toContain('T4 27')
    await w.get('[data-colonne="2027-T3"]').trigger('focus')
    const bulle = panneau()
    expect(bulle).toContain('T3 27')
    expect(bulle).toContain('400 k€')
    expect(bulle).toContain('repère 775 k€')
    expect(w.findAll('[data-groupe]').map((g) => net(g.text()))).toEqual(['Digital350 k€', 'Finance0 k€'])
    expect(bulle).toContain('INI-009')
    expect(bulle).toContain('reliquat')
    expect(net(w.get('[data-global="run_induit"]').text())).toContain('Run induit50 k€')
    expect(bulle).toContain('INI-004')
    expect(bulle).toContain('licences')
  })
  it('tableau, « ce qui pèse déjà sur l\'exercice suivant » et capex / opex', async () => {
    const w = await monter()
    expect(net(w.text())).toContain('Digital · nouvelles')
    expect(w.text()).toContain('INI-101')
    expect(w.text()).toContain('Run basculant')
    expect(net(w.get('[data-testid="capex-opex"]').text())).toContain('2 000 k€')
  })
})

const serie = (portefeuille: string | null, besoins: number[], capacite: number | null): SerieChargeApi => ({
  portefeuille, capaciteEtp: capacite,
  trimestres: HORIZON.map((q, i) => ({ trimestre: q, besoin: besoins[i] ?? 0, depasse: capacite !== null && (besoins[i] ?? 0) > capacite, variation: i === 2 ? ('montee' as const) : null })),
  stats: { moyenne: 4, pic: 7, ratioPicMoyenne: 1.75, trimestresAuDessus: 2, plusForteMontee: 3, plusForteDescente: -2, etpTemporaires: 1.5, coutDuPic: 120_000, pente: 0.2, tendance: 'croissance', conseil: 'renfort_temporaire' },
})
const capacitaire = (lisser = true): RoadmapCapacitaireApi => ({
  exercice: 'EXE-2027', selection: null,
  series: [serie('digital', [3, 4, 7, 7, 2, 1, 0, 0], 5), serie('finance', [6, 6, 1, 1, 0, 0, 0, 0], 4)],
  legende: [{ portefeuille: 'digital', teinte: 1 }, { portefeuille: 'finance', teinte: 2 }],
  barres: HORIZON.map((q, i) => {
    const d = [3, 4, 7, 7, 2, 1, 0, 0][i] ?? 0
    const f = [6, 6, 1, 1, 0, 0, 0, 0][i] ?? 0
    return {
      trimestre: q,
      segments: [{ cle: 'p-digital', genre: 'portefeuille' as const, portefeuille: 'digital', teinte: 1, valeur: d }, { cle: 'p-finance', genre: 'portefeuille' as const, portefeuille: 'finance', teinte: 2, valeur: f }],
      infobulle: {
        total: d + f, reference: 9, ecart: 9 - d - f,
        groupes: [{ portefeuille: 'digital', teinte: 1, valeur: d, lignes: [{ initiative: 'INI-001', titre: 'Parcours', valeur: d, reliquat: false, nature: null }] }, { portefeuille: 'finance', teinte: 2, valeur: f, lignes: [] }],
        global: [{ cle: 'transverse' as const, code: 'architecture', valeur: 1.2, compte: false, capacite: 2, lignes: [] }],
      },
    }
  }),
  total: serie(null, [9, 10, 8, 8, 2, 1, 0, 0], 9),
  sansCompensation: [{ trimestre: '2027-T1', surcharges: ['finance'], sousCharges: ['digital'] }, { trimestre: '2027-T2', surcharges: ['finance'], sousCharges: ['digital'] }],
  transverses: [{ code: 'architecture', pourcentage: 10, capaciteEtp: 1, charge: [0.5, 0.5, 1.2, 1.2, 0, 0, 0, 0], depasse: [false, false, true, true, false, false, false, false] }],
  plafondMonteePct: 20, droits: { lisser },
})
const PROPOSITION = {
  proposition: { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-002', de: '2027-T2', a: '2027-T3' }], avant: [serie('digital', [3, 4, 7, 7, 2, 1, 0, 0], 5)], apres: [serie('digital', [3, 3, 5, 5, 4, 1, 0, 0], 5)], restants: [{ portefeuille: 'finance', trimestres: ['2027-T1'], raison: 'aucun_candidat' }] },
  empreintes: { 'INI-002': 'emp-2' }, commentaire: 'Décaler INI-002 apaise le pic.', genereParAssistant: true,
}

describe('CampagneCapacitaire et lissage', () => {
  const monter = async (mode: 'lecture' | 'edition', donnees = capacitaire(), extra: Record<string, unknown> = {}) => {
    fixerMode(mode)
    const api = installer({ '/roadmap-capacitaire': donnees, ...extra })
    const w = mount(CampagneCapacitaire, { props: { exercice: 'EXE-2027', portefeuille: null, libelle, version: 0 }, global, attachTo: document.body })
    await flushPromises()
    return { w, ...api }
  }
  it('indicateurs de la série choisie, dépassements en alerte, « pas de compensation » T1 et T2', async () => {
    const { w } = await monter('lecture')
    expect(w.findAll('[data-testid="indicateurs-capacite"] .tuile')).toHaveLength(5)
    expect(w.text()).toContain('Croissante')
    const accordeon = w.get('[data-testid="alertes-compensation"]')
    expect(accordeon.get('button.entete').attributes('aria-expanded')).toBe('true')
    expect(accordeon.get('.compteur').text()).toBe('2 trimestres')
    expect(accordeon.findAll('li')).toHaveLength(2)
    expect(accordeon.text()).toContain('T1 27')
    expect(w.get('[data-colonne="2027-T2"]').classes()).toContain('alerte')
    expect(w.get('[data-colonne="2028-T1"]').classes()).not.toContain('alerte')
  })
  it('« Tous » : une barre empilée par portefeuille ; un portefeuille : le sélecteur le renvoie à la page, qui relit', async () => {
    const { w } = await monter('lecture')
    expect(w.findAll('[data-colonne="2027-T1"] rect.segment')).toHaveLength(2)
    expect(w.find('[data-testid="panneau-trimestre"]').exists()).toBe(true)
    await w.get('[data-colonne="2027-T3"]').trigger('mouseenter')
    expect(w.findAll('[data-groupe]')).toHaveLength(2)
    expect(net(w.get('[data-global="transverse"]').text())).toContain('1,2 ETP / 2 ETP')
    await w.get('button[data-cle="finance"]').trigger('click')
    expect(w.emitted('portefeuille')).toEqual([['finance']])
    await w.get('button[data-cle=""]').trigger('click')
    expect(w.emitted('portefeuille')).toEqual([['finance']])
  })
  it('tableaux par portefeuille et pools transverses', async () => {
    const { w } = await monter('lecture')
    expect(w.findAll('[data-testid="tableau-besoin"] tbody tr')).toHaveLength(2)
    expect(w.findAll('[data-testid="tableau-transverses"] tbody tr')).toHaveLength(1)
  })
  it('le bouton de lissage : édition et droit annoncé par le serveur seulement', async () => {
    expect((await monter('lecture')).w.find('[data-testid="proposer-lissage"]').exists()).toBe(false)
    expect((await monter('edition', capacitaire(false))).w.find('[data-testid="proposer-lissage"]').exists()).toBe(false)
    expect((await monter('edition')).w.find('[data-testid="proposer-lissage"]').exists()).toBe(true)
  })
  it('la proposition est affichée sans aucune écriture ; « Abandonner » ne change rien', async () => {
    const { w, ecritures } = await monter('edition', capacitaire(), { 'POST commandes/proposerLissageCampagne': PROPOSITION })
    await w.get('[data-testid="proposer-lissage"]').trigger('click')
    await flushPromises()
    expect(ecritures.map((e) => e.chemin)).toEqual(['commandes/proposerLissageCampagne'])
    expect(w.get('[data-testid="lissage-decalages"]').text()).toContain('INI-002')
    expect(w.get('[data-testid="lissage-commentaire"]').text()).toContain('Décaler INI-002 apaise le pic.')
    expect(w.get('[data-testid="lissage-restants"]').text()).toContain('Finance')
    expect(w.get('[data-testid="appliquer-lissage"]').classes()).toEqual(expect.arrayContaining(['bouton', 'principal']))
    await w.findAll('button.bouton').find((b) => b.text() === 'Abandonner')?.trigger('click')
    expect(ecritures).toHaveLength(1)
    expect(w.find('[data-testid="lissage-decalages"]').exists()).toBe(false)
  })
  it('« Appliquer » envoie les décalages avec leurs empreintes ; les refus du serveur sont listés', async () => {
    const { w, ecritures } = await monter('edition', capacitaire(), {
      'POST commandes/proposerLissageCampagne': PROPOSITION,
      'POST commandes/appliquerLissageCampagne': { appliquees: [], refusees: [{ initiative: 'INI-002', code: 'conflit_modification' }] },
    })
    await w.get('[data-testid="proposer-lissage"]').trigger('click')
    await flushPromises()
    await w.get('[data-testid="appliquer-lissage"]').trigger('click')
    await flushPromises()
    expect(ecritures[1]).toEqual({ chemin: 'commandes/appliquerLissageCampagne', corps: { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-002', de: '2027-T2', a: '2027-T3', empreinte: 'emp-2' }] } })
    expect(w.get('[data-testid="lissage-refus"]').text()).toContain('INI-002')
    expect(w.emitted('modifie')).toHaveLength(1)
  })
})
