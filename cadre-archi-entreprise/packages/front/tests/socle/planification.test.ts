import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import BacPlanification from '~/components/planification/BacPlanification.vue'
import InsightsPlanification from '~/components/planification/InsightsPlanification.vue'
import TimelineSimplifiee from '~/components/planification/TimelineSimplifiee.vue'
import Page from '~/pages/planification.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { creerI18n } from '~/i18n/options'
import { rubriquesVisibles } from '~/utils/menu'
import {
  cheminCoude, ecartEnTrimestres, figerDisposition, fractionAujourdhui, gesteDeTouche, lignesAffichees, tenons, initialesMois, intensite, placeDansFenetre, texteInsight, trimestrePoseClavier, trimestreSousPointeur, vueApresGeste,
  type CarteBacApi, type LigneChaineApi, type VuePlanificationApi,
} from '~/utils/planification'

const i18n = creerI18n()
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const bloc = (initiative: string, debut: string, duree: number, extra: object = {}) => ({
  initiative, titre: `Titre ${initiative}`, origine: 'metier', priorite: 'p1' as const, rang: 1, debut, duree, fin: debut, souhaite: null, ligne: 0, reste: 0, minimum: 1, lots: [{ cle: initiative, debut, duree }], alertes: [], nonTenu: null, horsFenetre: false, ...extra,
})
const vue = (surcharge: Partial<VuePlanificationApi> = {}): VuePlanificationApi => ({
  scenario: { id: 'SCN-001', titre: 'lissé', statut: 'brouillon', portefeuille: 'digital', eluPar: null },
  modifiable: true,
  fenetre: { annee: 2027, trimestres: T, annees: [2026, 2027, 2028, 2029] },
  initiatives: [bloc('INI-001', '2027-T1', 2, { fin: '2027-T2' }), bloc('INI-002', '2027-T3', 1, { ligne: 1, nonTenu: 'rouge' })],
  lots: [], lignes: 2,
  bac: [{ cle: 'INI-003', initiative: 'INI-003', titreInitiative: 'Chatbot', titreLot: null, implicite: true, origine: 'metier', priorite: 'p3', rang: null, souhaite: '2027-T2', duree: 1 }],
  occupation: { initiatives: { enParallele: [1, 1, 1, 0, 0, 0, 0, 0], livraisons: [0, 1, 1, 0, 0, 0, 0, 0] }, lots: { enParallele: [], livraisons: [] } },
  insights: {
    bandeau: [{ code: 'placees', ton: 'neutre', params: { placees: 2, total: 3 } }, { code: 'dependances_non_tenues', ton: 'alerte', params: { n: 1 } }],
    lecture: [{ code: 'pic_parallele', ton: 'neutre', params: { n: 1, trimestres: ['2027-T1'] } }],
  },
  dependances: { lignes: [], liens: [], externes: [], insights: { bandeau: [], lecture: [] } },
  alertes: [], etatRoadmap: 'simulee', election: null,
  ...surcharge,
})

describe('utilitaires de la planification', () => {
  it('place un bloc dans la fenêtre, le tronque aux bords, ignore ce qui est dehors', () => {
    expect(placeDansFenetre(T, '2027-T2', 2)).toEqual({ colonne: 2, etendue: 2, coupeAvant: false, coupeApres: false })
    expect(placeDansFenetre(T, '2026-T4', 3)).toEqual({ colonne: 1, etendue: 2, coupeAvant: true, coupeApres: false })
    expect(placeDansFenetre(T, '2028-T4', 3)).toEqual({ colonne: 8, etendue: 1, coupeAvant: false, coupeApres: true })
    expect(placeDansFenetre(T, '2030-T1', 1)).toBeNull()
    expect(placeDansFenetre(T, '2026-T1', 2)).toBeNull()
  })
  it('convertit une abscisse en trimestre (bornée, nulle hors grille) et un écart en trimestres', () => {
    expect(trimestreSousPointeur(250, 100, 800, 8)).toBe(1)
    expect(trimestreSousPointeur(899, 100, 800, 8)).toBe(7)
    expect(trimestreSousPointeur(50, 100, 800, 8)).toBeNull()
    expect(trimestreSousPointeur(50, 100, 800, 8, 60)).toBe(0)
    expect(ecartEnTrimestres(160, 100)).toBe(2)
    expect(ecartEnTrimestres(-40, 100)).toBe(0)
    expect(ecartEnTrimestres(-60, 100)).toBe(-1)
    expect(ecartEnTrimestres(10, 0)).toBe(0)
  })
  it('gestes clavier : flèches, Maj + flèches, Suppr ; rien pour une autre touche', () => {
    expect(gesteDeTouche({ key: 'ArrowRight', shiftKey: false })).toEqual({ type: 'deplacer', delta: 1 })
    expect(gesteDeTouche({ key: 'ArrowLeft', shiftKey: false })).toEqual({ type: 'deplacer', delta: -1 })
    expect(gesteDeTouche({ key: 'ArrowLeft', shiftKey: true })).toEqual({ type: 'etirer', delta: -1 })
    expect(gesteDeTouche({ key: 'Delete', shiftKey: false })).toEqual({ type: 'retirer' })
    expect(gesteDeTouche({ key: 'a', shiftKey: false })).toBeNull()
  })
  it('pose au clavier : date souhaitée si elle est dans la fenêtre, sinon premier trimestre', () => {
    expect(trimestrePoseClavier(T, '2027-T3')).toBe('2027-T3')
    expect(trimestrePoseClavier(T, '2030-T1')).toBe('2027-T1')
    expect(trimestrePoseClavier(T, null)).toBe('2027-T1')
  })
  it('intensité relative au maximum de la ligne ; 24 initiales de mois', () => {
    expect(intensite(2, [1, 2, 4])).toBe(0.5)
    expect(intensite(0, [0, 0])).toBe(0)
    expect(initialesMois(2027, 'fr')).toHaveLength(24)
    expect(initialesMois(2027, 'fr').slice(0, 3)).toEqual(['J', 'F', 'M'])
  })
  it('retour optimiste : le bloc se déplace ou s’étire (durée minimale 1), rien d’autre ne change', () => {
    const v = vue()
    const d = vueApresGeste(v, 'INI-001', 'deplacer', 2)
    expect(d.initiatives[0]).toMatchObject({ debut: '2027-T3', duree: 2, fin: '2027-T4', lots: [{ cle: 'INI-001', debut: '2027-T3', duree: 2 }] })
    expect(d.initiatives[1]).toEqual(v.initiatives[1])
    expect(vueApresGeste(v, 'INI-001', 'etirer', -5).initiatives[0]?.duree).toBe(1)
    expect(v.initiatives[0]?.debut).toBe('2027-T1')
  })
  it('phrases des insights : pluriel, zéro, trimestres lisibles', () => {
    const tr = { t: (c: string, p?: Record<string, unknown>, n?: number) => (n === undefined ? i18n.global.t(c, p ?? {}) : i18n.global.t(c, p ?? {}, n)), trimestre: (q: string) => `T${q.slice(6)} ${q.slice(0, 4)}` }
    expect(texteInsight({ code: 'dependances_non_tenues', ton: 'ok', params: { n: 0 } }, tr)).toBe('0 dépendance non tenue')
    expect(texteInsight({ code: 'dependances_non_tenues', ton: 'alerte', params: { n: 1 } }, tr)).toBe('1 dépendance non tenue')
    expect(texteInsight({ code: 'dependances_non_tenues', ton: 'alerte', params: { n: 3 } }, tr)).toBe('3 dépendances non tenues')
    expect(texteInsight({ code: 'retard_cumule', ton: 'neutre', params: { trimestres: 0, initiatives: 0 } }, tr)).toBe('Retard cumulé / souhaité : 0')
    expect(texteInsight({ code: 'pic_parallele', ton: 'neutre', params: { n: 4, trimestres: ['2027-T2', '2027-T3'] } }, tr)).toBe('4 initiatives en parallèle (T2 2027, T3 2027) : c\'est le pic')
    expect(texteInsight({ code: 'adherence_chevauchement', ton: 'info', params: { n: 1, a: 'INI-009', b: 'INI-030', trimestre: '2028-T1', elements: ['APP-001'] } }, tr)).toContain('INI-009 et INI-030 se chevauchent au T1 2028 (sur APP-001)')
    expect(texteInsight({ code: 'fin_du_plan', ton: 'neutre', params: { trimestre: '2028-T3' } }, tr)).toBe('Fin du plan : T3 2028')
  })
  it('extension Capacité : aucune rubrique, aucune clé de capacité dans le menu ni dans les libellés de l’écran', () => {
    const rubriques = rubriquesVisibles(['architecture']).map((r) => r.cle)
    expect(rubriques).toContain('planification')
    expect(rubriques.some((c) => /capacit/.test(c) && c !== 'capacites')).toBe(false)
    const valeurs = (n: unknown): string[] => (typeof n === 'string' ? [n] : typeof n === 'object' && n !== null ? Object.values(n).flatMap(valeurs) : [])
    const textes = valeurs((i18n.global.messages.value['fr'] as { planification: object }).planification).join('\n')
    expect(/squad|capacitaire|capacité|occupation/i.test(textes)).toBe(false)
  })
})

const monter = (composant: object, props: object, global: object = {}) =>
  mount(composant, { props, global: { plugins: [i18n], components: { Carte, EtatVide }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, Chargement: true, Erreur: true }, ...global } })

const rect = (largeur: number) => ({ x: 100, y: 0, left: 100, top: 0, right: 100 + largeur, bottom: 400, width: largeur, height: 400, toJSON: () => ({}) })
const evt = (type: string, x: number, y = 10) => new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true })

describe('TimelineSimplifiee : glisser-déposer et alternative clavier', () => {
  beforeEach(() => { vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect(800) as DOMRect) })
  afterEach(() => { vi.restoreAllMocks() })
  const props = (v = vue()) => ({ vue: v, origines: ['metier'], libelleTrimestre: (q: string) => q })

  it('un bloc par initiative, focalisable, étiqueté (ID, titre, période, durée), le bloc non tenu porte son marqueur', () => {
    const w = monter(TimelineSimplifiee, props())
    const blocs = w.findAll('.bloc')
    expect(blocs).toHaveLength(2)
    expect(blocs[0]?.attributes('role')).toBe('group')
    expect(blocs[0]?.attributes('aria-roledescription')).toBe('bloc de planification')
    expect(blocs[0]?.attributes('tabindex')).toBe('0')
    expect(blocs[0]?.attributes('aria-label')).toContain('INI-001 Titre INI-001')
    expect(blocs[0]?.attributes('aria-label')).toContain('2 trimestres')
    expect(blocs[1]?.find('.tenon').attributes('aria-label')).toBe('Dépendance bloquante non tenue')
    expect(w.text()).toContain('En parallèle')
    expect(w.text()).toContain('Mises en prod.')
  })
  it('clavier : flèche = un trimestre, Maj + flèche = durée, Suppr = retour au bac', async () => {
    const w = monter(TimelineSimplifiee, props())
    const premier = w.findAll('.bloc')[0]
    await premier?.trigger('keydown', { key: 'ArrowRight' })
    await premier?.trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
    await premier?.trigger('keydown', { key: 'Delete' })
    await premier?.trigger('keydown', { key: 'x' })
    expect(w.emitted('deplacer')).toEqual([['INI-001', 1]])
    expect(w.emitted('etirer')).toEqual([['INI-001', -1]])
    expect(w.emitted('retirer')).toEqual([['INI-001']])
  })
  it('scénario non modifiable : aucun geste, ni clavier ni pointeur, et aucun mode d’emploi du clavier', async () => {
    const w = monter(TimelineSimplifiee, props(vue({ modifiable: false })))
    const premier = w.findAll('.bloc')[0]
    await premier?.trigger('keydown', { key: 'ArrowRight' })
    premier?.element.dispatchEvent(evt('pointerdown', 150))
    window.dispatchEvent(evt('pointermove', 400))
    window.dispatchEvent(evt('pointerup', 400))
    expect(w.emitted()).not.toHaveProperty('deplacer')
    expect(w.find('.poignee').exists()).toBe(false)
    expect(w.find('#aide-clavier-planification').exists()).toBe(false)
  })
  it('pointeur : glisser de deux colonnes émet un déplacement de +2 ; un simple clic n’émet rien', async () => {
    const w = monter(TimelineSimplifiee, props())
    const el = w.findAll('.bloc')[0]?.element as HTMLElement
    el.dispatchEvent(evt('pointerdown', 150))
    window.dispatchEvent(evt('pointermove', 152))
    window.dispatchEvent(evt('pointerup', 152))
    expect(w.emitted()).not.toHaveProperty('deplacer')
    el.dispatchEvent(evt('pointerdown', 150))
    window.dispatchEvent(evt('pointermove', 360))
    window.dispatchEvent(evt('pointerup', 360))
    expect(w.emitted('deplacer')).toEqual([['INI-001', 2]])
  })
  it('pointeur : lâcher sur le bac remet au bac ; la poignée étire ; un groupe de lots s’étire aussi (c’est son reste à découper qui change)', async () => {
    const w = monter(TimelineSimplifiee, props(vue({ initiatives: [bloc('INI-001', '2027-T1', 2), bloc('INI-002', '2027-T3', 1, { lots: [{ cle: 'a', debut: '2027-T3', duree: 1 }, { cle: 'b', debut: '2027-T4', duree: 1 }] })] })), { attachTo: document.body })
    const bac = document.createElement('div')
    bac.setAttribute('data-depot', 'bac')
    document.body.appendChild(bac)
    vi.spyOn(document, 'elementFromPoint').mockReturnValue(bac)
    const el = w.findAll('.bloc')[0]?.element as HTMLElement
    el.dispatchEvent(evt('pointerdown', 150))
    window.dispatchEvent(evt('pointermove', 200))
    window.dispatchEvent(evt('pointerup', 200))
    expect(w.emitted('retirer')).toEqual([['INI-001']])
    vi.spyOn(document, 'elementFromPoint').mockReturnValue(null)
    w.findAll('.poignee')[0]?.element.dispatchEvent(evt('pointerdown', 150))
    window.dispatchEvent(evt('pointermove', 260))
    window.dispatchEvent(evt('pointerup', 260))
    expect(w.emitted('etirer')).toEqual([['INI-001', 1]])
    expect(w.findAll('.poignee')).toHaveLength(2)
    expect(w.findAll('.groupe')[0]?.text()).toBe('2 lots')
    await w.findAll('.bloc')[1]?.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    expect(w.emitted('etirer')).toEqual([['INI-001', 1], ['INI-002', 1]])
    w.unmount()
    bac.remove()
  })
  it('un bloc hors de la fenêtre n’est pas dessiné', () => {
    const w = monter(TimelineSimplifiee, props(vue({ initiatives: [bloc('INI-001', '2030-T1', 1, { horsFenetre: true })] })))
    expect(w.findAll('.bloc')).toHaveLength(0)
  })
  it('timeline vide : explication, sans bloc', () => {
    const w = monter(TimelineSimplifiee, props(vue({ initiatives: [], lignes: 0 })))
    expect(w.find('.vide').text()).toContain('Aucune initiative posée')
  })
})

describe('BacPlanification', () => {
  beforeEach(() => { vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect(800) as DOMRect) })
  afterEach(() => { vi.restoreAllMocks() })
  const carte = (extra: Partial<CarteBacApi> = {}): CarteBacApi => ({ cle: 'INI-003', initiative: 'INI-003', titreInitiative: 'Chatbot', titreLot: null, implicite: true, origine: 'metier', priorite: 'p3', rang: null, souhaite: '2027-T2', duree: 1, ...extra })
  const zone = document.createElement('div')
  const props = (extra: object = {}) => ({ cartes: [carte()], origines: ['metier'], trimestres: T, modifiable: true, zone: () => zone, ...extra })

  it('titre avec le nombre, date souhaitée lisible, durée par défaut', () => {
    const w = monter(BacPlanification, props())
    expect(w.text()).toContain('Initiatives à placer (1)')
    expect(w.text()).toContain('souh. T2 27')
    expect(w.text()).toContain('1 T')
    expect(w.find('[data-depot="bac"]').exists()).toBe(true)
  })
  it('clavier : Entrée pose au trimestre souhaité ; lecture seule : rien', async () => {
    const w = monter(BacPlanification, props())
    await w.find('.carte-bac').trigger('keydown', { key: 'Enter' })
    expect(w.emitted('poser')).toEqual([['INI-003', '2027-T2']])
    const lecture = monter(BacPlanification, props({ modifiable: false }))
    await lecture.find('.carte-bac').trigger('keydown', { key: 'Enter' })
    expect(lecture.emitted()).not.toHaveProperty('poser')
    expect(lecture.find('.carte-bac').attributes('tabindex')).toBeUndefined()
  })
  it('pointeur : lâcher sur la timeline pose au trimestre sous le pointeur ; hors timeline : rien', () => {
    const w = monter(BacPlanification, props(), { attachTo: document.body })
    const el = w.find('.carte-bac').element
    el.dispatchEvent(evt('pointerdown', 20, 500))
    window.dispatchEvent(evt('pointermove', 360, 100))
    window.dispatchEvent(evt('pointerup', 360, 100))
    expect(w.emitted('poser')).toEqual([['INI-003', '2027-T3']])
    el.dispatchEvent(evt('pointerdown', 20, 500))
    window.dispatchEvent(evt('pointermove', 360, 900))
    window.dispatchEvent(evt('pointerup', 360, 900))
    expect(w.emitted('poser')).toHaveLength(1)
    w.unmount()
  })
  it('bac vide : message explicite', () => {
    expect(monter(BacPlanification, props({ cartes: [] })).text()).toContain('Tout est placé')
  })
})

describe('InsightsPlanification', () => {
  it('rend une puce par insight, avec le ton ; rien quand il n’y en a pas', () => {
    const w = monter(InsightsPlanification, { insights: vue().insights.bandeau, libelleTrimestre: (q: string) => q })
    const puces = w.findAll('li')
    expect(puces.map((p) => p.text())).toEqual(['2 initiatives placées sur 3', '1 dépendance non tenue'])
    expect(puces[1]?.classes()).toContain('ton-alerte')
    expect(monter(InsightsPlanification, { insights: [], libelleTrimestre: (q: string) => q }).find('li').exists()).toBe(false)
  })
})

describe('page de planification', () => {
  const lire = vi.fn()
  const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>(async () => ({}))
  let roles: string[] = ['architecte']
  let courante = vue()
  const PARAM = { origines: ['metier'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }] }
  const SCENARIOS = [
    { id: 'SCN-001', titre: 'lissé', statut: 'brouillon', portefeuille: 'digital', placements: 2, eluPar: null, alertes: 0 },
    { id: 'SCN-002', titre: 'cible', statut: 'elu', portefeuille: 'finance', placements: 0, eluPar: 'DEC-001', alertes: 0 },
  ]
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']; courante = vue()
    lire.mockImplementation(async (chemin: string) => (chemin === 'scenarios' ? SCENARIOS : courante))
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => PARAM), charger: async () => undefined, libelle: (c: string) => PARAM.portefeuilles.find((p) => p.code === c)?.libelle ?? c }))
    vi.stubGlobal('useRoute', () => ({ query: {} }))
    vi.stubGlobal('navigateTo', vi.fn())
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('ouvre le scénario élu d’abord, lit la planification, affiche en-tête, bandeau, lecture, timeline et bac', async () => {
    const w = monter(Page, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('scenarios')
    expect(lire).toHaveBeenCalledWith('planification/SCN-002')
    courante = vue()
    expect(w.text()).toContain('Lecture du scénario')
    expect(w.text()).toContain('2 initiatives placées sur 3')
    expect(w.text()).toContain('Initiatives à placer (1)')
    expect(w.text()).toContain('Roadmap : Simulée')
    expect(w.findAll('.bloc')).toHaveLength(2)
    expect(w.text()).toContain('Dupliquer')
    expect(w.text()).toContain('Soumettre à décision')
    expect(w.text()).not.toMatch(/capacit|squad|Proposer un placement/i)
  })
  it('geste clavier : écrit placerLot avec le nouveau trimestre, puis relit ; une erreur du serveur est dite et l’état serveur revient', async () => {
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('.bloc')[0]?.trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/placerLot', 'POST', { id: 'SCN-002', lot: 'INI-001', debut: '2027-T2', duree: 2 })
    expect(w.find('[role="status"][aria-live]').text()).toContain('INI-001 Titre INI-001 déplacé au T2 2027')
    ecrire.mockRejectedValueOnce({ statusCode: 400, data: { erreur: { code: 'validation', detail: 'valeur_invalide' } } })
    await w.findAll('.bloc')[0]?.trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(w.find('p[role="alert"]').exists()).toBe(true)
  })
  it('bac au clavier : Entrée écrit placerLot au trimestre souhaité, durée 1', async () => {
    const w = monter(Page, {})
    await flushPromises()
    await w.find('.carte-bac').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/placerLot', 'POST', { id: 'SCN-002', lot: 'INI-003', debut: '2027-T2', duree: 1 })
  })
  it('suppr : retire le placement ; groupe : tous les lots se déplacent', async () => {
    courante = vue({ initiatives: [bloc('INI-001', '2027-T1', 2, { lots: [{ cle: 'INI-001-L1', debut: '2027-T1', duree: 1 }, { cle: 'INI-001-L2', debut: '2027-T2', duree: 1 }] })] })
    const w = monter(Page, {})
    await flushPromises()
    await w.find('.bloc').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(ecrire).toHaveBeenNthCalledWith(1, 'commandes/placerLot', 'POST', { id: 'SCN-002', lot: 'INI-001-L1', debut: '2027-T2', duree: 1 })
    expect(ecrire).toHaveBeenNthCalledWith(2, 'commandes/placerLot', 'POST', { id: 'SCN-002', lot: 'INI-001-L2', debut: '2027-T3', duree: 1 })
    ecrire.mockClear()
    await w.find('.bloc').trigger('keydown', { key: 'Delete' })
    await flushPromises()
    expect(ecrire).toHaveBeenNthCalledWith(1, 'commandes/retirerPlacement', 'POST', { id: 'SCN-002', lot: 'INI-001-L1' })
    expect(ecrire).toHaveBeenNthCalledWith(2, 'commandes/retirerPlacement', 'POST', { id: 'SCN-002', lot: 'INI-001-L2' })
  })
  it('scénario élu (non modifiable) : aucune écriture, pas de bouton Soumettre', async () => {
    courante = vue({ modifiable: false, scenario: { id: 'SCN-002', titre: 'cible', statut: 'elu', portefeuille: 'finance', eluPar: 'DEC-001' } })
    const w = monter(Page, {})
    await flushPromises()
    await w.find('.bloc').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.text()).not.toContain('Soumettre à décision')
    expect(w.text()).toContain('Scénario en lecture seule')
  })
  it('lecteur : ni Dupliquer, ni Figer, ni Soumettre ; Comparer reste', async () => {
    roles = ['lecteur']
    courante = vue({ modifiable: false })
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).not.toMatch(/Dupliquer|Figer un cliché|Soumettre à décision/)
    expect(w.text()).toContain('Comparer')
  })
  it('soumettre : brouillon → soumis puis élection proposée (architecte) ; un porteur ne fait que soumettre', async () => {
    ecrire.mockImplementation(async (c: string) => (c === 'commandes/proposerElection' ? { id: 'DEC-005' } : {}))
    courante = vue({ scenario: { id: 'SCN-002', titre: 'cible', statut: 'brouillon', portefeuille: 'finance', eluPar: null } })
    const w = monter(Page, {})
    await flushPromises()
    const bouton = w.findAll('button').find((b) => b.text() === 'Soumettre à décision')
    await bouton?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenNthCalledWith(1, 'commandes/changerStatutScenario', 'POST', { id: 'SCN-002', vers: 'soumis' })
    expect(ecrire).toHaveBeenNthCalledWith(2, 'commandes/proposerElection', 'POST', { scenario: 'SCN-002' })
    expect(w.text()).toContain('DEC-005')
    ecrire.mockClear()
    roles = ['porteur']
    const p = monter(Page, {})
    await flushPromises()
    await p.findAll('button').find((b) => b.text() === 'Soumettre à décision')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('commandes/changerStatutScenario', 'POST', { id: 'SCN-002', vers: 'soumis' })
  })
  it('figer un cliché : motif obligatoire, écrit creerCliche avec le scénario affiché', async () => {
    ecrire.mockResolvedValue({ id: 'CLI-2026-01' })
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Figer un cliché')?.trigger('click')
    await w.find('form input[type="text"]').setValue('Comité de décembre')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerCliche', 'POST', { motif: 'Comité de décembre', selection: [{ portefeuille: 'digital', choix: 'SCN-001' }] })
    expect(w.text()).toContain('Cliché CLI-2026-01 figé.')
  })
  it('comparer mène à l’écran Scénarios, onglet composition', async () => {
    const aller = vi.fn()
    vi.stubGlobal('navigateTo', aller)
    const w = monter(Page, {})
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Comparer')?.trigger('click')
    expect(aller).toHaveBeenCalledWith('/scenarios?onglet=composition')
  })
  it('aucun scénario : état vide avec création proposée à qui peut créer', async () => {
    lire.mockImplementation(async () => [])
    const w = monter(Page, {})
    await flushPromises()
    expect(w.text()).toContain('Aucun scénario à planifier')
    expect(w.text()).toContain('Nouveau scénario')
    roles = ['lecteur']
    const l = monter(Page, {})
    await flushPromises()
    expect(l.text()).not.toContain('Nouveau scénario')
  })
})

describe('vue dépendances : disposition figée, tenons, coudes', () => {
  const serveur = (...lignes: ([string, string[]] | [string, string[], 'chaine' | 'libre'])[]): LigneChaineApi[] => lignes.map(([cle, lots, genre]) => ({ cle, chaine: genre === 'libre' ? '' : cle, genre: genre ?? 'chaine', titre: `Chaîne ${cle}`, initiatives: [], lots, tailleChaine: lots.length }))
  const periodes = { A: { debut: '2027-T1', duree: 1 }, B: { debut: '2027-T2', duree: 1 }, C: { debut: '2027-T3', duree: 1 }, D: { debut: '2027-T1', duree: 2 } }

  it('premier chargement : la disposition du serveur', () => {
    expect(figerDisposition(null, serveur(['A', ['A', 'B']], ['C', ['C']]), periodes)).toEqual([['A', 'B'], ['C']])
  })
  it('ensuite elle est figée : l’ordre des lignes et le rang des lots ne bougent pas quand le serveur range autrement', () => {
    const avant = figerDisposition(null, serveur(['A', ['A', 'B']], ['C', ['C']]), periodes)
    const apres = figerDisposition(avant, serveur(['C', ['C', 'B']], ['A', ['A']]), periodes)
    expect(apres).toEqual([['A', 'B'], ['C']])
  })
  it('un lot qui disparaît quitte sa ligne, une ligne vide disparaît ; un nouveau lot rejoint la ligne de son voisin si les périodes ne se recouvrent pas, sinon une ligne s’ajoute', () => {
    const avant = [['A', 'B'], ['C']]
    expect(figerDisposition(avant, serveur(['A', ['A']]), periodes)).toEqual([['A']])
    expect(figerDisposition([['A']], serveur(['A', ['A', 'C']]), periodes)).toEqual([['A', 'C']])
    expect(figerDisposition([['A']], serveur(['A', ['A', 'D']]), periodes)).toEqual([['A'], ['D']])
  })
  it('sans disposition précédente (ouverture de la vue), on revient à la disposition du serveur', () => {
    expect(figerDisposition(null, serveur(['C', ['C', 'B']], ['A', ['A']]), periodes)).toEqual([['C', 'B'], ['A']])
  })
  it('lignes affichées : titre de la ligne du serveur, initiatives dans l’ordre, titre des lignes libres seulement sur la première', () => {
    const l = lignesAffichees([['A', 'B'], ['C'], ['D']], serveur(['A', ['A', 'B']], ['C', ['C'], 'libre'], ['D', ['D'], 'libre']), (cle) => (cle === 'B' ? 'INI-2' : 'INI-1'))
    expect(l.map((x) => [x.genre, x.initiatives, x.premiereLibre])).toEqual([['chaine', ['INI-1', 'INI-2'], false], ['libre', ['INI-1'], true], ['libre', ['INI-1'], false]])
  })
  it('tenons : fin du prérequis → début du lot qui attend, en fraction de fenêtre ; hors fenêtre ou sans ligne : rien', () => {
    const t = tenons([{ source: 'B', cible: 'A', nonTenu: 'rouge' }, { source: 'C', cible: 'Z', nonTenu: null }], [['A', 'B']], periodes, T)
    expect(t).toEqual([{ cle: 'A>B', x1: 0.125, x2: 0.125, ligne1: 0, ligne2: 0, nonTenu: 'rouge' }])
    expect(tenons([{ source: 'B', cible: 'A', nonTenu: null }], [['A', 'B']], { ...periodes, A: { debut: '2020-T1', duree: 1 } }, T)).toEqual([])
  })
  it('coude : horizontal, vertical, horizontal ; un détour quand la cible finit après le début de la source', () => {
    expect(cheminCoude({ x1: 0.25, x2: 0.5, ligne1: 0, ligne2: 2 })).toBe('M 200 50 H 300 V 250 H 400')
    expect(cheminCoude({ x1: 0.5, x2: 0.25, ligne1: 0, ligne2: 1 })).toBe('M 400 50 H 412 V 150 H 200')
  })
})

describe('TimelineDependances et bascule de vue', () => {
  const dep = (surcharge: object = {}) => ({
    lignes: [
      { cle: 'INI-001-L1', chaine: 'INI-001-L1', genre: 'chaine', titre: 'Socle', initiatives: ['INI-001', 'INI-002'], lots: ['INI-001-L1', 'INI-002-L1'], tailleChaine: 2 },
      { cle: 'INI-003', chaine: '', genre: 'libre', titre: '', initiatives: ['INI-003'], lots: ['INI-003'], tailleChaine: 1 },
    ],
    liens: [{ source: 'INI-002-L1', cible: 'INI-001-L1', nonTenu: 'rouge' }],
    externes: [{ source: 'INI-003', cible: 'INI-009', cibleInitiative: 'INI-009', cibleTitre: 'Compta', portefeuille: 'finance', nonTenu: null }],
    insights: { bandeau: [{ code: 'lots_ranges', ton: 'neutre', params: { lots: 3, lignes: 2, initiatives: 3 } }], lecture: [{ code: 'chaines_critiques', ton: 'neutre', params: { n: 1, chaines: ['Socle'], tailles: ['2'] } }] },
    ...surcharge,
  })
  const lot = (cle: string, initiative: string, debut: string, duree: number, extra: object = {}) => ({ cle, initiative, titreInitiative: `Ini ${initiative}`, titreLot: null, implicite: false, origine: 'metier', debut, duree, fin: debut, alertes: [], nonTenu: null, ...extra })
  const vueDep = () => vue({
    lots: [lot('INI-001-L1', 'INI-001', '2027-T1', 1), lot('INI-002-L1', 'INI-002', '2027-T1', 2, { nonTenu: 'rouge' }), lot('INI-003', 'INI-003', '2027-T3', 1)] as never,
    occupation: { initiatives: { enParallele: [], livraisons: [] }, lots: { enParallele: [2, 1, 1, 0, 0, 0, 0, 0], livraisons: [1, 1, 1, 0, 0, 0, 0, 0] } },
    dependances: dep() as never,
  })
  const propsDep = (v = vueDep()) => ({ vue: v, disposition: [['INI-001-L1', 'INI-002-L1'], ['INI-003']], chaines: v.dependances.lignes, liens: v.dependances.liens, externes: v.dependances.externes, origines: ['metier'], detaillee: false, libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => (c === 'finance' ? 'Finance' : c) })

  it('une ligne par chaîne, titre et initiatives en étiquette, lots libres sous « Sans dépendance », lignes d’occupation des lots', async () => {
    const { default: TimelineDependances } = await import('~/components/planification/TimelineDependances.vue')
    const w = monter(TimelineDependances, propsDep())
    expect(w.text()).toContain('Chaîne Socle')
    expect(w.text()).toContain('INI-001 → INI-002')
    expect(w.text()).toContain('Sans dépendance')
    expect(w.text()).toContain('Lots en parallèle')
    expect(w.text()).toContain('Lots livrés')
    expect(w.findAll('.bloc')).toHaveLength(3)
  })
  it('tenon rouge pour une dépendance non tenue, avec un nom accessible ; étiquette vers un autre portefeuille en bout de ligne', async () => {
    const { default: TimelineDependances } = await import('~/components/planification/TimelineDependances.vue')
    const w = monter(TimelineDependances, propsDep())
    const tenon = w.find('.tenon[role="img"]')
    expect(tenon.classes()).toContain('non-tenu-rouge')
    expect(tenon.attributes('aria-label')).toBe('Dépendance bloquante non tenue : INI-002-L1 attend INI-001-L1')
    expect(w.find('.externe').text()).toBe('→ Finance : INI-009')
  })
  it('un coude relie deux lignes ; densité détaillée : période et durée sur le bloc', async () => {
    const { default: TimelineDependances } = await import('~/components/planification/TimelineDependances.vue')
    const v = vueDep()
    const w = monter(TimelineDependances, { ...propsDep(v), disposition: [['INI-001-L1'], ['INI-002-L1'], ['INI-003']], detaillee: true })
    expect(w.findAll('svg.liens path')).toHaveLength(1)
    expect(w.find('.ligne-2').text()).toContain('2027-T1 → 2027-T1 · 1 T')
  })
  it('timeline sans lot : explication', async () => {
    const { default: TimelineDependances } = await import('~/components/planification/TimelineDependances.vue')
    const w = monter(TimelineDependances, { ...propsDep(vue()), disposition: [], chaines: [], liens: [], externes: [] })
    expect(w.find('.vide').text()).toContain('Aucun lot posé')
  })

  describe('page', () => {
    const lire = vi.fn()
    const ecrire = vi.fn(async (): Promise<unknown> => ({}))
    beforeEach(() => {
      lire.mockReset()
      lire.mockImplementation(async (c: string) => (c === 'scenarios' ? [{ id: 'SCN-001', titre: 'A', statut: 'brouillon', portefeuille: 'digital', placements: 3, eluPar: null, alertes: 0 }] : vueDep()))
      vi.stubGlobal('useApi', () => ({ lire, ecrire }))
      vi.stubGlobal('useSession', () => ({ aRole: () => true }))
      vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: ['metier'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }] })), charger: async () => undefined, libelle: (c: string) => (c === 'finance' ? 'Finance' : c) }))
      vi.stubGlobal('useRoute', () => ({ query: {} }))
      vi.stubGlobal('navigateTo', vi.fn())
      for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
    })
    afterEach(() => { vi.unstubAllGlobals() })

    it('deux vues seulement (Simplifiée, Dépendances) : aucun onglet ni mot de capacité ; la bascule affiche les chaînes et leurs insights, sans bouton Réorganiser', async () => {
      const w = monter(Page, {})
      await flushPromises()
      const radios = w.findAll('[role="radio"]').map((r) => r.text())
      expect(radios).toEqual(['Simplifiée', 'Dépendances'])
      expect(w.text()).not.toMatch(/capacit|squad/i)
      await w.findAll('[role="radio"]')[1]?.trigger('click')
      await flushPromises()
      expect(w.text()).toContain('Chaîne Socle')
      expect(w.text()).toContain('3 lots rangés sur 2 lignes au lieu de 3')
      expect(w.text()).toContain('1 chaîne critique : Socle (2 lots)')
      expect(w.text()).toContain('Vue en lecture seule')
      expect(w.text()).not.toMatch(/capacit|squad/i)
      expect(w.findAll('button').some((b) => b.text() === 'Réorganiser')).toBe(false)
      expect(w.find('[role="separator"]').exists()).toBe(true)
      await w.findAll('[role="radio"]').find((r) => r.text() === 'Détaillée')?.trigger('click')
      expect(w.find('.ligne-2').exists()).toBe(true)
    })
  })
})

describe('« vous êtes ici »', () => {
  it('position du jour dans la fenêtre de 24 mois, au prorata des jours ; hors fenêtre ou illisible : rien', () => {
    expect(fractionAujourdhui(2027, '2027-01-01')).toBe(0)
    expect(fractionAujourdhui(2027, '2028-01-01')).toBe(0.5)
    expect(fractionAujourdhui(2027, '2027-07-01')).toBeCloseTo(0.25, 5)
    expect(fractionAujourdhui(2027, '2027-01-16')).toBeCloseTo(15 / 31 / 24, 5)
    expect(fractionAujourdhui(2027, '2026-12-31')).toBeNull()
    expect(fractionAujourdhui(2027, '2029-01-01')).toBeNull()
    for (const v of ['', 'hier', '2027-13-01', '2027-02-30']) expect(fractionAujourdhui(2027, v)).toBeNull()
  })

  it('la grille trace un filet et une étiquette quand le jour est dans la fenêtre, rien sinon', async () => {
    const { default: GrilleTemps } = await import('~/components/planification/GrilleTemps.vue')
    const base = { annee: 2027, trimestres: T, lignes: 2 }
    const dedans = monter(GrilleTemps, { ...base, aujourdhui: '2028-01-01' })
    expect(dedans.find('.ici').attributes('style')).toContain('left: 50%')
    expect(dedans.find('.ici-etiquette').text()).toBe('Vous êtes ici')
    const dehors = monter(GrilleTemps, { ...base, aujourdhui: '2031-05-05' })
    expect(dehors.find('.ici').exists()).toBe(false)
    expect(dehors.find('.ici-etiquette').exists()).toBe(false)
  })
})

describe('TimelineSimplifiee : reste à découper', () => {
  beforeEach(() => { vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => rect(800) as DOMRect) })
  afterEach(() => { vi.restoreAllMocks() })
  const props = (v = vue()) => ({ vue: v, origines: ['metier'], libelleTrimestre: (q: string) => q })
  const groupe = (extra: object = {}) => bloc('INI-002', '2027-T1', 2, { reste: 2, minimum: 2, lots: [{ cle: 'INI-002-L1', debut: '2027-T1', duree: 1 }, { cle: 'INI-002-L2', debut: '2027-T2', duree: 1 }], ...extra })

  it('le reste est dessiné à la suite du bloc, en pointillé, avec sa durée ; la durée affichée est le total', () => {
    const w = monter(TimelineSimplifiee, props(vue({ initiatives: [groupe()] })))
    expect(w.find('.reste').exists()).toBe(true)
    expect(w.find('.reste .libelle-reste').text()).toBe('reste 2 T')
    expect(w.find('.bloc .duree').text()).toBe('4 T')
    expect(w.findAll('.bloc .poignee'), 'la poignée est au bout du reste').toHaveLength(0)
    expect(w.findAll('.reste .poignee')).toHaveLength(1)
    w.unmount()
  })

  it('sans reste, pas de pointillé ; la poignée reste sur le bloc', () => {
    const w = monter(TimelineSimplifiee, props(vue({ initiatives: [groupe({ reste: 0 })] })))
    expect(w.find('.reste').exists()).toBe(false)
    expect(w.findAll('.bloc .poignee')).toHaveLength(1)
    w.unmount()
  })

  it('raccourcir ne descend pas sous la somme des lots : l\'aperçu s\'arrête à zéro reste', async () => {
    const w = monter(TimelineSimplifiee, props(vue({ initiatives: [groupe()] })))
    w.get('.reste .poignee').element.dispatchEvent(evt('pointerdown', 400))
    window.dispatchEvent(evt('pointermove', -600))
    await w.vm.$nextTick()
    expect(w.find('.reste').exists(), 'plus de reste, pas de durée sous les lots').toBe(false)
    expect(w.find('.bloc .duree').text()).toBe('2 T')
    window.dispatchEvent(evt('pointerup', -600))
    expect(w.emitted('etirer')?.[0]?.[0]).toBe('INI-002')
    w.unmount()
  })
})
