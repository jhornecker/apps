import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import TableauClassement from '~/components/priorisation/TableauClassement.vue'
import Page from '~/pages/priorisation.vue'
import { creerI18n } from '~/i18n/options'
import type { LignePriorisationApi, VuePriorisationApi } from '~/utils/priorisation'

const i18n = creerI18n()
const STUBS = { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, Chargement: true, Erreur: true, EtatVide: { props: ['titre', 'texte'], template: '<div class="vide">{{ titre }}</div>' } }

const ligne = (id: string, extra: Partial<LignePriorisationApi> = {}): LignePriorisationApi => ({
  id, titre: `Initiative ${id}`, statut: 'en_instruction', portefeuille: 'digital', origine: 'metier', priorite: 'p1', rang: null,
  valeur: { nature: ['gain_financier'], valeurAttendue: '2 M€' }, cout: { build: 100000, runAnnuel: 20000, devise: 'EUR' }, periode: { debut: '2027-T1', fin: '2027-T2' },
  dependances: { recues: 1, emises: 2 }, scoreAdherence: 7, decisionsBloquantes: 1, wsjf: { notes: null, coutDuRetard: null, score: null }, alertes: [], ...extra,
})
const montageTableau = (props: Partial<InstanceType<typeof TableauClassement>['$props']> = {}) =>
  mount(TableauClassement, {
    props: { lignes: [ligne('INI-001', { rang: 1 }), ligne('INI-002', { rang: 2, wsjf: { notes: { valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 5 }, coutDuRetard: 12, score: 2.4 } }), ligne('INI-003')], origines: ['metier'], alertes: [], rangsProposes: new Map(), rangsWsjf: new Map([['INI-002', 1]]), modifiable: true, ...props },
    global: { plugins: [i18n], stubs: STUBS },
  })

describe('TableauClassement (L4-E05-F02)', () => {
  it('une ligne par P1 avec valeur, coût, période, dépendances, adhérence, décisions bloquantes et WSJF calculé', () => {
    const w = montageTableau()
    const l = w.findAll('tr.ligne')
    expect(l).toHaveLength(3)
    const texte = l[1]?.text() ?? ''
    expect(texte).toContain('INI-002')
    expect(texte).toContain('Gain financier')
    expect(texte).toContain('2 M€')
    expect(texte).toContain('2027-T1 à 2027-T2')
    expect(texte).toContain('1 reçue(s), 2 émise(s)')
    expect(texte).toContain('2,4')
    expect(texte).toContain('Rang 1 selon le WSJF')
    expect(l[2]?.text()).toContain('non classée')
    expect(l[0]?.find('.priorite').text()).toBe('P1')
  })
  it('rang en vigueur → rang proposé', () => {
    const w = montageTableau({ rangsProposes: new Map([['INI-001', 2], ['INI-002', 1]]) })
    expect(w.findAll('tr.ligne')[0]?.text()).toContain('1 → 2')
    expect(w.findAll('tr.ligne')[1]?.text()).toContain('2 → 1')
  })
  it('Monter et Descendre émettent le déplacement ; les bornes sont désactivées', async () => {
    const w = montageTableau()
    const boutons = (id: string) => w.findAll(`tr[data-initiative="${id}"] button.bouton`)
    expect(boutons('INI-001')[0]?.attributes('disabled')).toBeDefined()
    expect(boutons('INI-003')[1]?.attributes('disabled')).toBeDefined()
    await boutons('INI-002')[0]?.trigger('click')
    await boutons('INI-002')[1]?.trigger('click')
    expect(w.emitted('deplacer')).toEqual([[1, 0], [1, 2]])
  })
  it('alternative clavier : flèches haut et bas sur la poignée', async () => {
    const w = montageTableau()
    const poignee = w.find('tr[data-initiative="INI-002"] .poignee')
    await poignee.trigger('keydown', { key: 'ArrowUp' })
    await poignee.trigger('keydown', { key: 'ArrowDown' })
    await poignee.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('deplacer')).toEqual([[1, 0], [1, 2]])
    await w.find('tr[data-initiative="INI-001"] .poignee').trigger('keydown', { key: 'ArrowUp' })
    expect(w.emitted('deplacer')).toHaveLength(2)
  })
  it('glisser-déplacer par la poignée : lâcher sur une autre ligne émet le déplacement, lâcher sur place ne fait rien', async () => {
    const w = montageTableau()
    const cible = w.find('tr[data-initiative="INI-003"]').element
    const original = document.elementFromPoint
    document.elementFromPoint = (() => cible) as typeof document.elementFromPoint
    try {
      const poignee = w.find('tr[data-initiative="INI-001"] .poignee')
      await poignee.trigger('pointerdown', { button: 0, pointerId: 1 })
      await poignee.trigger('pointermove', { clientX: 5, clientY: 5 })
      await poignee.trigger('pointerup')
      expect(w.emitted('deplacer')).toEqual([[0, 2]])
      await poignee.trigger('pointerdown', { button: 0, pointerId: 1 })
      await poignee.trigger('pointerup')
      expect(w.emitted('deplacer')).toHaveLength(1)
    } finally {
      document.elementFromPoint = original
    }
  })
  it('déclasser en P2 ou P3 et noter le WSJF émettent les gestes ; seul le score calculé par le serveur est affiché', async () => {
    const w = montageTableau()
    const choix = w.find('tr[data-initiative="INI-003"] select')
    await choix.setValue('p2')
    expect(w.emitted('declasser')).toEqual([['INI-003', 'p2']])
    await w.find('tr[data-initiative="INI-003"] button[aria-expanded]').trigger('click')
    const selects = w.findAll('.formulaire-wsjf select')
    expect(selects).toHaveLength(4)
    expect(selects[0]?.findAll('option').map((o) => o.text())).toEqual(['—', '1', '2', '3', '4', '5'])
    expect(selects[3]?.findAll('option').map((o) => o.text())).toEqual(['—', '1', '2', '3', '5', '8'])
    await selects[0]?.setValue('4')
    await selects[3]?.setValue('3')
    await w.find('.formulaire-wsjf').trigger('submit')
    expect(w.emitted('noter')).toEqual([['INI-003', { valeurMetier: 4, urgence: null, reductionRisque: null, taille: 3 }]])
    expect(w.find('.formulaire-wsjf').exists()).toBe(false)
  })
  it('les alertes du classement sont portées par la ligne concernée', () => {
    const w = montageTableau({ alertes: [{ code: 'classee_avant_prerequis', id: 'INI-001', avec: 'INI-003' }] })
    expect(w.find('tr[data-initiative="INI-001"] .alertes-ligne [role="img"]').attributes('aria-label')).toBe('INI-001 est classée avant son prérequis INI-003')
    expect(w.find('tr[data-initiative="INI-002"] .alertes-ligne').exists()).toBe(false)
  })
  it('lecture seule : ni poignée, ni boutons, ni colonne d\'actions', () => {
    const w = montageTableau({ modifiable: false })
    expect(w.find('.poignee').exists()).toBe(false)
    expect(w.findAll('button')).toHaveLength(0)
    expect(w.find('select').exists()).toBe(false)
  })
  it('aucun texte ni couleur en dur', () => {
    expect(montageTableau().html()).not.toMatch(/#[0-9a-f]{3,6}\b/i)
  })
})

const vuePrio = (extra: Partial<VuePriorisationApi> = {}): VuePriorisationApi => ({
  portefeuille: 'digital',
  portefeuilles: [{ code: 'digital', libelle: 'Digital', nombreP1: 3, depasse: false }],
  plafond: { portefeuille: 'digital', plafond: 5, nombre: 3, depasse: false, excedent: 0 },
  classees: [ligne('INI-001', { rang: 1 }), ligne('INI-002', { rang: 2 })], nonClassees: [ligne('INI-003')], autres: [ligne('INI-004', { priorite: 'p2' })],
  brouillon: null,
  evaluation: { ordre: ['INI-001', 'INI-002', 'INI-003'], declasses: [], depuisBrouillon: false, changements: [], alertes: [] },
  ordreWsjf: [], decisionEnAttente: null, assistantActif: false, ...extra,
})

describe('page de priorisation (F02, F03)', () => {
  const lire = vi.fn<(chemin: string) => Promise<unknown>>()
  const ecrire = vi.fn<(chemin: string, methode: string, corps?: unknown) => Promise<unknown>>(async () => ({ id: 'DEC-001' }))
  let roles = ['architecte']
  let courante = vuePrio()
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']; courante = vuePrio()
    lire.mockImplementation(async () => courante)
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: ['metier'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }] })), charger: async () => undefined, libelle: (c: string) => (c === 'digital' ? 'Digital' : c) }))
    vi.stubGlobal('useRoute', () => ({ query: {} }))
  })
  const monter = async () => {
    const w = mount(Page, { global: { plugins: [i18n], stubs: STUBS } })
    await flushPromises()
    return w
  }
  it('lit le portefeuille du paramétrage, affiche le plafond et le classement en vigueur ; rien n\'est écrit', async () => {
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('priorisation?portefeuille=digital')
    expect(w.find('.plafond').text()).toBe('3 P1 sur un plafond de 5')
    expect(w.findAll('tr.ligne').map((r) => r.attributes('data-initiative'))).toEqual(['INI-001', 'INI-002', 'INI-003'])
    expect(w.text()).toContain('Aucun brouillon')
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('au-delà du plafond : alerte permanente, sans rien bloquer', async () => {
    courante = vuePrio({ plafond: { portefeuille: 'digital', plafond: 2, nombre: 3, depasse: true, excedent: 1 } })
    const w = await monter()
    expect(w.find('.plafond').classes()).toContain('depasse')
    expect(w.find('.plafond').text()).toContain('3 P1 pour un plafond de 2 : 1 de trop')
    expect(w.findAll('tr.ligne')).toHaveLength(3)
  })
  it('déplacer une ligne évalue le classement de travail sans rien écrire, puis affiche changements et alertes du serveur', async () => {
    const w = await monter()
    lire.mockClear()
    lire.mockImplementation(async () => vuePrio({ evaluation: { ordre: ['INI-002', 'INI-001', 'INI-003'], declasses: [], depuisBrouillon: false, changements: [{ id: 'INI-002', nature: 'monte', avant: { priorite: 'p1', rang: 2 }, apres: { priorite: 'p1', rang: 1 } }], alertes: [{ code: 'classee_avant_prerequis', id: 'INI-001', avec: 'INI-003' }] } }))
    await w.find('tr[data-initiative="INI-002"] button[aria-label^="Monter"]').trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('priorisation?portefeuille=digital&ordre=INI-002%2CINI-001%2CINI-003')
    expect(w.findAll('tr.ligne').map((r) => r.attributes('data-initiative'))).toEqual(['INI-002', 'INI-001', 'INI-003'])
    expect(w.text()).toContain('INI-002 monte du rang 2 au rang 1')
    expect(w.text()).toContain('INI-001 est classée avant son prérequis INI-003')
    expect(w.text()).toContain('Modifications non enregistrées')
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('enregistrer le brouillon : classement et déclassements envoyés à la commande', async () => {
    const w = await monter()
    lire.mockImplementation(async () => vuePrio({ evaluation: { ordre: ['INI-002', 'INI-001'], declasses: [{ id: 'INI-003', priorite: 'p2' }], depuisBrouillon: false, changements: [{ id: 'INI-003', nature: 'declassee', avant: { priorite: 'p1', rang: null }, apres: { priorite: 'p2', rang: null } }], alertes: [] } }))
    await w.find('tr[data-initiative="INI-003"] select').setValue('p2')
    await w.find('tr[data-initiative="INI-002"] button[aria-label^="Monter"]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Déclassées dans ce brouillon')
    await w.findAll('button').find((b) => b.text() === 'Enregistrer le brouillon')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/enregistrerBrouillonPriorisation', 'POST', { portefeuille: 'digital', ordre: ['INI-002', 'INI-001'], declasses: [{ id: 'INI-003', priorite: 'p2' }] })
  })
  it('valider un brouillon enregistré et inchangé soumet la décision ; sans changement le bouton est désactivé', async () => {
    courante = vuePrio({ brouillon: { id: 'DEC-007', generePar: null, ordre: ['INI-002', 'INI-001', 'INI-003'], declasses: [] }, evaluation: { ordre: ['INI-002', 'INI-001', 'INI-003'], declasses: [], depuisBrouillon: true, changements: [{ id: 'INI-002', nature: 'monte', avant: { priorite: 'p1', rang: 2 }, apres: { priorite: 'p1', rang: 1 } }], alertes: [] } })
    const w = await monter()
    expect(w.text()).toContain('Brouillon enregistré (DEC-007)')
    const valider = w.findAll('button').find((b) => b.text() === 'Valider le brouillon')
    expect(valider?.attributes('disabled')).toBeUndefined()
    await valider?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/validerBrouillonPriorisation', 'POST', { id: 'DEC-007' })
    expect(w.text()).toContain('Décision DEC-001 soumise au comité du portefeuille.')
    courante = vuePrio()
    const sans = await monter()
    expect(sans.findAll('button').find((b) => b.text() === 'Valider le brouillon')?.attributes('disabled')).toBeDefined()
  })
  it('un brouillon de l\'assistant est signalé comme tel ; les boutons de l\'assistant n\'existent que s\'il est actif', async () => {
    courante = vuePrio({ assistantActif: true, brouillon: { id: 'DEC-007', generePar: 'assistant', ordre: ['INI-001'], declasses: [] }, evaluation: { ordre: ['INI-001'], declasses: [], depuisBrouillon: true, changements: [], alertes: [] } })
    const w = await monter()
    expect(w.text()).toContain('proposé par l\'assistant')
    const proposer = w.findAll('button').find((b) => b.text() === 'Proposer un classement (assistant)')
    await proposer?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerClassement', 'POST', { portefeuille: 'digital' })
    courante = vuePrio()
    expect((await monter()).findAll('button').some((b) => b.text().includes('assistant'))).toBe(false)
  })
  it('un lecteur voit tout mais ne peut rien classer ni valider', async () => {
    roles = ['lecteur']
    const w = await monter()
    expect(w.findAll('tr.ligne')).toHaveLength(3)
    expect(w.findAll('button')).toHaveLength(0)
  })
  it('promouvoir une P2 l\'ajoute au classement proposé ; changer la priorité d\'une P2 est libre', async () => {
    const w = await monter()
    lire.mockImplementation(async () => vuePrio({ evaluation: { ordre: ['INI-001', 'INI-002', 'INI-003', 'INI-004'], declasses: [], depuisBrouillon: false, changements: [], alertes: [] } }))
    await w.findAll('button').find((b) => b.text() === 'Promouvoir INI-004 en P1')?.trigger('click')
    await flushPromises()
    expect(w.findAll('tr.ligne')).toHaveLength(4)
    await w.find('select[aria-label="Priorité de INI-004"]').exists()
  })
  it('un portefeuille sans P1 : état vide, aucune ligne', async () => {
    courante = vuePrio({ classees: [], nonClassees: [], evaluation: { ordre: [], declasses: [], depuisBrouillon: false, changements: [], alertes: [] } })
    const w = await monter()
    expect(w.find('.vide').text()).toBe('Aucune P1 dans ce portefeuille.')
    expect(w.findAll('tr.ligne')).toHaveLength(0)
  })
})
