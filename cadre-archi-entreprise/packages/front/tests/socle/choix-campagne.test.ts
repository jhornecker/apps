import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ChoixCampagne from '~/components/budget/exercice/ChoixCampagne.vue'
import { creerI18n } from '~/i18n/options'
import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'
import { exercice2027 } from './budget-fixtures'

// Premier écran de l'exercice budgétaire (PNG 02) : liste des campagnes, « + Créer une campagne », stylo, Ouvrir et Consulter.
const K = 1_000
const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
const libelle = (code: string): string => ({ digital: 'Digital', data: 'Data', socle: 'Socle' })[code] ?? code

const syntheses = (surcharge: Partial<SynthesesCampagnesApi> = {}): SynthesesCampagnesApi => ({
  exercice: 'EXE-2027',
  disponible: 2_205 * K,
  budget: { disponible: 2_205 * K, enveloppes: 0, retenu: 0, projete: 0, arbitre: 0, ecart: { etat: 'dedans', depassement: 0, reste: 2_205 * K }, portefeuilles: [], portefeuillesEnDepassement: 0, nonRetenues: 0, entete: { initiatives: 0, enveloppe: null, engage: 0, projete: 0, atterrissage: 0, ecart: null } },
  campagnes: [
    { campagne: 'EXE-2027-A', periode: 'annuelle', nature: 'annuelle', etat: 'en_cours', trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4'], base: 2_205 * K, retenu: 1_900 * K, ecart: -305 * K,
      annuelle: { retenu: 1_200 * K, projete: 700 * K, resteAAffecter: 305 * K }, portefeuilles: [] },
    { campagne: 'EXE-2027-T1', periode: 't1', nature: 'periode', etat: 'cloturee', trimestres: ['2027-T1'], base: 500 * K, retenu: 650 * K, ecart: 150 * K, annuelle: null,
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_000 * K, passe: 0, base: 500 * K, retenu: 650 * K, ecart: 150 * K }] },
    { campagne: 'EXE-2027-T2', periode: 't2', nature: 'periode', etat: 'en_cours', trimestres: ['2027-T2'], base: 120 * K, retenu: 100 * K, ecart: -20 * K, annuelle: null,
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_000 * K, passe: 650 * K, base: 120 * K, retenu: 100 * K, ecart: -20 * K }] },
  ],
  atterrissage: { disponible: 2_205 * K, engage: 750 * K, restant: 1_400 * K, sansEnveloppe: 0, reserve: 305 * K, reserveComptee: 305 * K, total: 2_455 * K, ecart: 250 * K, ecartPart: 0.1134, projection: 1_900 * K },
  aOuvrir: [{ campagne: 'EXE-2027-T3', periode: 't3', trimestres: ['2027-T3'], portefeuilles: [{ portefeuille: 'digital', base: 125 * K }], base: 125 * K }],
  portefeuilles: [
    { portefeuille: 'digital', enveloppe: 1_000 * K, campagne: 'EXE-2027-T2', periode: 't2', base: 120 * K, retenu: 750 * K, ecart: 630 * K, projete: 400 * K, atterrissage: 1_100 * K, ecartAtterrissage: 100 * K },
    { portefeuille: 'data', enveloppe: 900 * K, campagne: null, periode: null, base: null, retenu: 0, ecart: null, projete: 300 * K, atterrissage: 1_050 * K, ecartAtterrissage: 150 * K },
  ],
  dernierTraite: 2,
  ordre: ['EXE-2027-A', 'EXE-2027-T1', 'EXE-2027-T2', 'EXE-2027-T3'],
  ...surcharge,
})

const montes: { unmount: () => void }[] = []
let ecritures: unknown[][] = []
afterEach(() => { for (const w of montes.splice(0)) w.unmount() })
const monter = async (modifiable: boolean) => {
  ecritures = []
  vi.stubGlobal('useApi', () => ({ lire: vi.fn(async () => syntheses()), ecrire: vi.fn(async (...a: unknown[]) => { ecritures.push(a); return { campagne: 'EXE-2027-A' } }) }))
  const w = mount(ChoixCampagne, { props: { lecture: exercice2027({ capacite: false, modifiable }), annee: 2027, modifiable, libelle }, global, attachTo: document.body })
  montes.push(w)
  await flushPromises()
  return w
}

describe('choix de la campagne : premier écran', () => {
  it('liste les campagnes en cours, clôturée et prévue avec leurs gestes, sans mode caché', async () => {
    const w = await monter(true)
    expect(w.find('[data-testid="creer-campagne"]').text()).toContain('Créer une campagne')
    expect(w.find('[data-ouvrir-campagne="EXE-2027-A"]').exists()).toBe(true)
    expect(w.find('[data-consulter-campagne="EXE-2027-T1"]').exists()).toBe(true)
    expect(w.find('[data-ouvrir-periode="t3"]').exists()).toBe(true)
    expect(w.findAll('button.crayon')).toHaveLength(4)
  })
  it('Ouvrir et Consulter annoncent la campagne, le stylo ouvre la fenêtre de modification', async () => {
    const w = await monter(true)
    await w.get('[data-ouvrir-campagne="EXE-2027-A"]').trigger('click')
    await w.get('[data-consulter-campagne="EXE-2027-T1"]').trigger('click')
    expect(w.emitted('arbitrer')?.[0]).toEqual(['EXE-2027-A'])
    expect(w.emitted('consulter')?.[0]).toEqual(['EXE-2027-T1'])
  })
  it('sans droit de saisie : ni création, ni stylo, ni ouverture de période prévue', async () => {
    const w = await monter(false)
    expect(w.find('[data-testid="creer-campagne"]').exists()).toBe(false)
    expect(w.findAll('button.crayon')).toHaveLength(0)
    expect(w.find('[data-ouvrir-periode="t3"]').exists()).toBe(false)
  })
})

describe('choix de la campagne : fenêtre à trois champs', () => {
  it('le stylo ouvre la même fenêtre, prérempli, et envoie modifierCampagne', async () => {
    const w = await monter(true)
    await w.get('button.crayon').trigger('click')
    await flushPromises()
    const dlg = document.body.querySelector('[data-testid="dialogue-campagne"]')
    expect(dlg).not.toBeNull()
    expect(dlg?.querySelector('[data-testid="note-simule"]')).toBeNull()
    ;(document.body.querySelector('[data-testid="valider-campagne"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(ecritures.at(-1)?.[0]).toBe('commandes/modifierCampagne')
    expect(w.emitted('change')?.[0]?.[0]).toContain('modifiée')
  })
  it('M10 : sans période à ouvrir et annuelle déjà ouverte, la fenêtre ne s\'ouvre pas sur « Annuelle »', async () => {
    ecritures = []
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(async () => syntheses({ aOuvrir: [] })), ecrire: vi.fn() }))
    const w = mount(ChoixCampagne, { props: { lecture: exercice2027({ capacite: false, modifiable: true }), annee: 2027, modifiable: true, libelle }, global, attachTo: document.body })
    montes.push(w)
    await flushPromises()
    await w.get('[data-testid="creer-campagne"]').trigger('click')
    await flushPromises()
    expect((document.body.querySelector('[data-testid="champ-nature"]') as HTMLSelectElement).value).not.toBe('annuelle')
  })
  it('« + Ouvrir une campagne » ouvre nature, période et portefeuilles', async () => {
    const w = await monter(true)
    await w.get('[data-testid="creer-campagne"]').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('[data-testid="champ-nature"]')).not.toBeNull()
    expect(document.body.querySelector('[data-testid="champ-periode"]')).not.toBeNull()
    expect(document.body.querySelector('fieldset')?.textContent).toContain('Portefeuilles concernés')
  })
})
