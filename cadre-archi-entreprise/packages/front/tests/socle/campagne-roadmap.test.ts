import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CampagneBudget from '~/components/budget/roadmap/CampagneBudget.vue'
import CampagneCapacitaire from '~/components/budget/roadmap/CampagneCapacitaire.vue'
import CampagneSimplifiee from '~/components/budget/roadmap/CampagneSimplifiee.vue'
import { creerI18n } from '~/i18n/options'
import { requeteCampagne, trimestreCible } from '~/utils/roadmap-campagne'
import { fixerMode } from '../cookies'
import { LIBELLES_PORTEFEUILLES } from './budget-fixtures'
import { bloc, budget, capacitaire, frise, HORIZON, PROPOSITION } from './roadmap-campagne-fixtures'

// Roadmap de campagne (UX-E04-F09, F18) : les trois vues de l'étape Planifier, mises en forme de ce que le serveur rend ; le lissage ne s'écrit que sur geste.
// Données fictives tirées des règles du serveur (application/tests/roadmap-campagne-planifier.test.ts) : campagne T1 sur Digital (enveloppe 6 000 k€, capacité 16 ETP),
// INI-001 (600 k€) et INI-006 (450 k€) retenues en T1, INI-015 (300 k€) projetée à placer (souhait T2) ; T1 Digital : 1 050 k€ pour une base de 1 500 k€.
const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ')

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
  it('requeteCampagne : la campagne seule (plus de `?portefeuille=`), rien sans elle', () => {
    expect(requeteCampagne(null)).toBe('')
    expect(requeteCampagne('EXE-2027-T1')).toBe('?campagne=EXE-2027-T1')
  })
  it('trimestreCible : l\'écart appliqué, jamais hors de la piste', () => {
    expect(trimestreCible(HORIZON, '2027-T4', 1)).toBe('2028-T1')
    expect(trimestreCible(HORIZON, '2027-T1', -1)).toBeNull()
    expect(trimestreCible(HORIZON, '2028-T3', 2)).toBeNull()
    expect(trimestreCible(HORIZON, '2027-T2', 0)).toBeNull()
  })
})

describe('CampagneSimplifiee (F18)', () => {
  const monter = async (mode: 'lecture' | 'edition', api = installer({ '/roadmap': frise() })) => {
    fixerMode(mode)
    const w = mount(CampagneSimplifiee, { props: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', libelle, version: 0 }, global, attachTo: document.body })
    await flushPromises()
    return { w, ...api }
  }

  it('lit la Roadmap de la campagne ; une rangée par initiative, dans l\'ordre du serveur, son ID et son titre à gauche', async () => {
    const { w, lire } = await monter('lecture')
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/roadmap?campagne=EXE-2027-T1')
    expect(w.findAll('.bloc').map((b) => b.attributes('data-initiative'))).toEqual(['INI-001', 'INI-006', 'INI-015'])
    expect(w.findAll('.bloc').map((b) => b.attributes('style'))).toEqual([expect.stringContaining('grid-row: 2'), expect.stringContaining('grid-row: 3'), expect.stringContaining('grid-row: 4')])
    expect(w.findAll('.ligne-etiquette').map((e) => net(e.text()))).toEqual(['Digital', 'INI-001 Titre INI-001', 'INI-006 Titre INI-006', 'INI-015 Titre INI-015'])
  })

  it('en-tête de la bande aux chiffres du serveur ; les trimestres de la campagne en évidence', async () => {
    const { w } = await monter('lecture')
    const entete = net(w.get('[data-entete="digital"]').text())
    expect(entete).toContain('3 initiatives')
    expect(entete).toContain('enveloppe 6 000')
    expect(entete).toContain('engagé 1 050')
    expect(entete).toContain('projeté 300')
    expect(entete).toContain('atterrissage 6 200 (+200)')
    expect(w.findAll('.trimestre.evidence').map((q) => q.text())).toEqual(['T1'])
  })

  it('plein : retenue ; pointillé : à placer, visible d\'office ; le bloc dit priorité, build et état', async () => {
    const { w } = await monter('lecture')
    expect(w.get('.bloc[data-initiative="INI-001"]').classes()).toContain('plein')
    const aPlacer = w.get('.bloc[data-initiative="INI-015"]')
    expect(aPlacer.classes()).toContain('fantome')
    expect(net(aPlacer.text())).toContain('300 · à placer')
    expect(w.find('.titre').exists()).toBe(false)
  })

  it('l\'infobulle du bloc donne les chiffres du serveur, l\'annotation et les dépendances', async () => {
    const { w } = await monter('lecture')
    const b = w.get('.bloc[data-initiative="INI-001"]')
    await b.get('.infobulle').trigger('mouseenter')
    const bulle = net(b.get('[role="tooltip"]').text())
    expect(bulle).toContain('À revoir')
    expect(bulle).toContain('INI-012')
    expect(bulle).toContain('120 j/h')
  })

  it('un clic sur un bloc ouvre la fiche d\'arbitrage', async () => {
    const { w } = await monter('lecture')
    await w.get('.bloc[data-initiative="INI-006"] button.corps').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['INI-006']])
  })

  it('édition : flèche droite = definirDemarrage au trimestre suivant avec l\'empreinte lue ; un « à placer » se date aussi ; la vue est relue', async () => {
    const { w, ecritures, lire } = await monter('edition')
    const appels = lire.mock.calls.length
    await w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    await w.get('.bloc[data-initiative="INI-015"] button.corps').trigger('keydown', { key: 'ArrowLeft' })
    await flushPromises()
    expect(ecritures).toEqual([
      { chemin: 'commandes/definirDemarrage', corps: { id: 'INI-001', empreinte: 'emp-INI-001', exercice: 'EXE-2027', demarrage: '2027-T2' } },
      { chemin: 'commandes/definirDemarrage', corps: { id: 'INI-015', empreinte: 'emp-INI-015', exercice: 'EXE-2027', demarrage: '2027-T1' } },
    ])
    expect(w.emitted('modifie')).toHaveLength(2)
    expect(lire.mock.calls.length).toBeGreaterThan(appels)
  })

  it('lecture, bloc non déplaçable ou hors de la piste : aucun geste', async () => {
    const lecture = await monter('lecture')
    await lecture.w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowRight' })
    expect(lecture.ecritures).toEqual([])
    const donnees = frise()
    const edition = await monter('edition', installer({ '/roadmap': { ...donnees, bandes: [{ ...donnees.bandes[0], blocs: [bloc('INI-001', { deplacable: false })] }] } }))
    await edition.w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowRight' })
    await edition.w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowLeft' })
    await flushPromises()
    expect(edition.ecritures).toEqual([])
  })

  it('refus du serveur : le message est affiché, rien d\'autre ne change', async () => {
    const erreur = Object.assign(new Error('refus'), { data: { erreur: { code: 'conflit_modification' } } })
    const { w } = await monter('edition', installer({ '/roadmap': frise(), 'POST commandes/definirDemarrage': erreur }))
    await w.get('.bloc[data-initiative="INI-001"] button.corps').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.emitted('modifie')).toBeUndefined()
  })

  it('échec de lecture : le message de la vue, aucun bloc', async () => {
    fixerMode('lecture')
    vi.stubGlobal('useApi', () => ({ lire: async () => { throw new Error('x') }, ecrire: vi.fn() }))
    const w = mount(CampagneSimplifiee, { props: { exercice: 'EXE-2027', campagne: null, libelle, version: 0 }, global })
    await flushPromises()
    expect(w.find('.bloc').exists()).toBe(false)
    expect(w.text()).toContain('La Roadmap n\'a pas pu être lue.')
  })
})


describe('CampagneBudget (F18)', () => {
  const monter = async (annuelle = false) => {
    const { lire } = installer({ '/roadmap-budget': budget(annuelle) })
    const w = mount(CampagneBudget, { props: { exercice: 'EXE-2027', campagne: annuelle ? 'EXE-2027-A' : 'EXE-2027-T1', libelle, version: 0 }, global, attachTo: document.body })
    await flushPromises()
    return { w, lire }
  }
  it('lit avec la campagne ; huit barres, la base de chaque trimestre en repère sur sa colonne ; ni indicateurs ni capex', async () => {
    const { w, lire } = await monter()
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/roadmap-budget?campagne=EXE-2027-T1')
    expect(w.findAll('[data-colonne]')).toHaveLength(8)
    expect(w.findAll('[data-repere-colonne]')).toHaveLength(4)
    expect(w.find('line[data-repere="repere"]').exists()).toBe(false)
    expect(w.find('[data-testid="indicateurs-budget"]').exists()).toBe(false)
    expect(w.find('[data-testid="capex-opex"]').exists()).toBe(false)
    expect(w.findAll('.legende [data-legende]').map((l) => net(l.text()))).toEqual(['Digital', 'Finance', 'Reliquats (hachuré)', 'Run induit', 'base du trimestre'])
  })
  it('écart = total − repère (M4) : T1 1 650 k€ pour un repère de 1 900 k€, écart -250 k€, non coloré', async () => {
    const { w } = await monter()
    const panneau = w.get('[data-testid="panneau-trimestre"]')
    expect(net(panneau.text())).toContain('1 650 k€')
    expect(net(panneau.text())).toContain('-250 k€')
    expect(panneau.find('.audela').exists()).toBe(false)
  })
  it('le panneau s\'ouvre sur le premier trimestre de la campagne ; une initiative ouvre la fiche', async () => {
    const { w } = await monter()
    const panneau = net(w.get('[data-testid="panneau-trimestre"]').text())
    expect(panneau).toContain('T1 27')
    expect(panneau).toContain('1 050 k€')
    expect(panneau).toContain('INI-030')
    await w.get('[data-fiche="INI-006"]').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['INI-006']])
  })
  it('annuelle : projetées en segment clair, légende et « dont projeté » dans le panneau', async () => {
    const { w } = await monter(true)
    expect(w.findAll('[data-colonne="2027-T2"] rect[data-clair]')).toHaveLength(1)
    expect(w.find('[data-legende="projetees"]').exists()).toBe(true)
    await w.get('[data-colonne="2027-T2"]').trigger('click')
    expect(net(w.get('[data-projete]').text())).toContain('300 k€')
  })
  it('tableau portefeuille × trimestre : montant / base, rouge si le serveur dit dépasse, total toujours en bas au tri', async () => {
    const { w } = await monter()
    const lignes = (): string[] => w.findAll('[data-testid="tableau-trimestres"] tbody tr').map((r) => net(r.text()))
    expect(lignes()[0]?.replace(/ /g, '')).toContain('1050/1500')
    expect(w.findAll('[data-testid="tableau-trimestres"] [data-depasse]')).toHaveLength(1)
    expect(lignes()[2]).toContain('Total')
    await w.get('[data-testid="tableau-trimestres"] th button').trigger('click')
    await w.get('[data-testid="tableau-trimestres"] th button').trigger('click')
    expect(lignes()[0]).toContain('Finance')
    expect(lignes()[2]).toContain('Total')
  })
  it('ligne de lecture : pic, moyenne, déjà engagé sur l\'exercice suivant, par trimestre', async () => {
    const { w } = await monter()
    const lecture = net(w.get('[data-testid="lecture-budget"]').text())
    expect(lecture).toContain('Pic T1 27 1 650')
    expect(lecture).toContain('moyenne 413')
    expect(lecture).toContain('déjà engagé sur 2028 0 k€')
    expect(lecture).toContain('T1 1 650 · T2 0')
    const annuelle = net((await monter(true)).w.get('[data-testid="lecture-budget"]').text())
    expect(annuelle).toContain('moyenne 488')
  })
})

describe('CampagneCapacitaire (F18) et lissage', () => {
  const monter = async (mode: 'lecture' | 'edition', donnees = capacitaire(), extra: Record<string, unknown> = {}) => {
    fixerMode(mode)
    const api = installer({ '/roadmap-capacitaire': donnees, ...extra })
    const w = mount(CampagneCapacitaire, { props: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', libelle, version: 0 }, global, attachTo: document.body })
    await flushPromises()
    return { w, ...api }
  }
  it('lit avec la campagne ; capacité totale en repère, dépassement en alerte ; plus d\'indicateurs F09 ni de sélecteur', async () => {
    const { w, lire } = await monter('lecture')
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027/roadmap-capacitaire?campagne=EXE-2027-T1')
    // La capacité suit chaque trimestre (escalier), elle n'est plus une ligne plate
    expect(w.find('path[data-repere="capacite"]').exists()).toBe(true)
    expect(w.find('line[data-repere="capacite"]').exists()).toBe(false)
    expect(w.get('[data-colonne="2027-T1"]').classes()).toContain('alerte')
    expect(w.find('[data-testid="indicateurs-capacite"]').exists()).toBe(false)
    expect(w.find('button[data-cle="digital"]').exists()).toBe(false)
  })
  it('panneau du premier trimestre de la campagne : besoin arrondi / capacité, pastille, message sans compensation, initiatives qui ouvrent la fiche', async () => {
    const { w } = await monter('lecture')
    const panneau = w.get('[data-testid="panneau-capacite"]')
    expect(net(panneau.get('[data-serie="digital"]').text())).toContain('17,5')
    expect(net(panneau.get('[data-serie="digital"]').text())).toContain('/ 16 ETP')
    expect(panneau.get('[data-serie="digital"] .sur').text()).toBe('/ 16 ETP')
    expect(net(panneau.get('[data-serie="digital"] .pill').text())).toBe('+1,5')
    expect(panneau.text()).toContain('Surcharge sans compensation (Digital)')
    expect(panneau.find('[data-testid="dont-projetees"]').exists()).toBe(false)
    await panneau.get('[data-fiche="INI-001"]').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['INI-001']])
  })
  it('panneau : la capacité affichée est celle du trimestre (équipes actives), pas le repère de la série', async () => {
    const donnees = capacitaire()
    const digital = donnees.series[0]
    if (digital === undefined) throw new Error('série Digital')
    const series = [{ ...digital, capaciteEtp: 20, trimestres: digital.trimestres.map((q, i) => (i === 0 ? { ...q, capaciteEtp: 12 } : q)) }, ...donnees.series.slice(1)]
    const { w } = await monter('lecture', { ...donnees, series })
    expect(w.get('[data-testid="panneau-capacite"] [data-serie="digital"] .sur').text()).toBe('/ 12 ETP')
  })
  it('ligne de lecture et tableaux : arrondi en gras, calculé en petit, total en bas', async () => {
    const { w } = await monter('lecture')
    expect(net(w.get('[data-testid="lecture-capacite"]').text())).toContain('Pic T1 27 17,5 ETP')
    expect(w.findAll('[data-testid="tableau-besoin"] tbody tr')).toHaveLength(2)
    const pool = w.get('[data-testid="tableau-transverses"] tbody tr')
    expect(pool.find('b').text()).toBe('1')
    expect(net(pool.find('small').text())).toBe('0,88')
  })
  it('annuelle (M2) : projetées en segment clair, légende, « dont projetées » ; surcharge seulement avec les projetées ; colonne à part au tableau équivalent', async () => {
    const { w } = await monter('lecture', capacitaire(true, true, 4))
    expect(w.findAll('[data-colonne="2027-T2"] rect[data-clair]')).toHaveLength(1)
    expect(w.find('[data-legende="projetees"]').exists()).toBe(true)
    expect(w.findAll('.equivalent thead th').map((t) => net(t.text()))).toContain('Digital (projetées)')
    await w.get('[data-colonne="2027-T2"]').trigger('click')
    const panneau = w.get('[data-testid="panneau-capacite"]')
    expect(net(panneau.get('[data-testid="dont-projetees"]').text())).toBe('dont projetées (segment clair)5 ETP')
    expect(panneau.get('[data-testid="message-capacite"]').text()).toBe('Surcharge seulement si les projetées sont retenues telles quelles.')
    expect(panneau.find('[data-serie="digital"] .pill').exists()).toBe(false)
    expect(net(w.get('[data-testid="lecture-capacite"]').text())).toContain('moyenne 6 ETP')
  })
  it('le bouton de lissage : édition et droit annoncé par le serveur seulement', async () => {
    expect((await monter('lecture')).w.find('[data-testid="proposer-lissage"]').exists()).toBe(false)
    expect((await monter('edition', capacitaire(false))).w.find('[data-testid="proposer-lissage"]').exists()).toBe(false)
    expect((await monter('edition')).w.find('[data-testid="proposer-lissage"]').exists()).toBe(true)
  })
  it('UX-E12-L2 `lectureSeule` : ni lissage, même en édition ; les initiatives du panneau ne sont plus des boutons ; sans la prop, inchangé', async () => {
    fixerMode('edition')
    installer({ '/roadmap-capacitaire': capacitaire() })
    const w = mount(CampagneCapacitaire, { props: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', libelle, version: 0, lectureSeule: true }, global, attachTo: document.body })
    await flushPromises()
    expect(w.find('[data-testid="proposer-lissage"]').exists()).toBe(false)
    const ini = w.get('[data-testid="panneau-capacite"] [data-fiche="INI-001"]')
    expect(ini.element.tagName).toBe('SPAN')
    await ini.trigger('click')
    expect(w.emitted('ouvrir')).toBeUndefined()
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
    expect(ecritures[0]).toEqual({ chemin: 'commandes/proposerLissageCampagne', corps: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1' } })
    expect(ecritures[1]).toEqual({ chemin: 'commandes/appliquerLissageCampagne', corps: { exercice: 'EXE-2027', campagne: 'EXE-2027-T1', decalages: [{ initiative: 'INI-002', de: '2027-T2', a: '2027-T3', empreinte: 'emp-2' }] } })
    expect(w.get('[data-testid="lissage-refus"]').text()).toContain('INI-002')
    expect(w.emitted('modifie')).toHaveLength(1)
  })
})
