import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import BudgetInitiative from '~/components/budget/initiative/BudgetInitiative.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { debutOpex, fenetreBudget, fiscalDe, partiesFiscales, placeDansFenetreBudget, type BudgetInitiativeApi } from '~/utils/budget-initiative'
import { formaterMontant } from '~/utils/budget'

const espaces = (s: string) => s.replaceAll(/[\u00a0\u202f]/g, ' ')
const lot = (id: string, titre: string, chargeJh: number, cout: number, debut: string, duree: number) => ({ id, titre, statut: 'a_faire', chargeJh, cout, placement: { debut, duree }, capexParTrimestre: [] })
const BUDGET: BudgetInitiativeApi = {
  initiative: { id: 'INI-001', titre: 'Portail', portefeuille: 'digital' },
  devise: 'EUR', coutJourSquad: 300, estime: false, capex: 420_000, opexAnnuel: 60_000, chargeJh: 1400, coutTroisAns: 600_000,
  periode: { debut: '2027-T1', duree: 4 }, source: 'scenario',
  exercices: [{ exercice: 2027, capex: 420_000, opex: 0, enveloppeCapex: 1_000_000, partEnveloppe: 0.42 }, { exercice: 2028, capex: 0, opex: 60_000, enveloppeCapex: null, partEnveloppe: null }],
  partEnveloppe: { exercice: 2027, part: 0.42, enveloppe: 1_000_000 },
  lots: [lot('INI-001-L1', 'Cadrage', 200, 60_000, '2027-T1', 1), lot('INI-001-L2', 'Portail v1', 600, 180_000, '2027-T2', 2), lot('INI-001-L3', 'CRM', 600, 180_000, '2027-T3', 2)],
  ecartLots: { build: 420_000, sommeLots: 420_000, ecart: 0, lotsNonChiffres: 0, signale: false }, capexParTrimestre: [], opexParTrimestre: [],
}
const PARAM = { budget: { debutExerciceMois: 1 }, portefeuilles: [{ code: 'digital', libelle: 'Digital' }] }

describe('utils budget-initiative', () => {
  it('formate les montants en k€ sous un million, M€ à virgule au-delà', () => {
    expect(espaces(formaterMontant(420_000))).toBe('420 k€')
    expect(espaces(formaterMontant(1_250_000))).toBe('1,3 M€')
    expect(espaces(formaterMontant(60_000))).toBe('60 k€')
  })
  it('trimestres fiscaux, début d\'opex et fenêtre', () => {
    expect(partiesFiscales('2027-T1', 1)).toEqual({ rang: 1, fy: '27' })
    expect(fiscalDe('2027-T1', 4)).toEqual({ exercice: 2026, rang: 4 })
    expect(fiscalDe('2027-T2', 4)).toEqual({ exercice: 2027, rang: 1 })
    expect(debutOpex({ debut: '2027-T1', duree: 4 })).toBe('2028-T1')
    expect(fenetreBudget('2027-T3', 1)[0]).toBe('2027-T1')
    expect(placeDansFenetreBudget(fenetreBudget('2027-T1', 1), { debut: '2027-T2', duree: 2 })).toEqual({ colonne: 2, etendue: 2 })
    expect(placeDansFenetreBudget(fenetreBudget('2027-T1', 1), { debut: '2030-T1', duree: 1 })).toBeNull()
  })
})

describe('BudgetInitiative (composant)', () => {
  const lire = vi.fn()
  beforeEach(() => {
    lire.mockReset()
    vi.stubGlobal('useApi', () => ({ lire }))
    for (const [n, f] of Object.entries({ computed, onMounted, ref, watch })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = () => mount(BudgetInitiative, {
    props: { id: 'INI-001' },
    global: {
      plugins: [creerI18n()],
      components: { Carte, EtatVide, Pill },
      stubs: {
        Chargement: { template: '<p>chargement</p>' },
        Erreur: { emits: ['reessayer'], template: '<button class="erreur" @click="$emit(\'reessayer\')">erreur</button>' },
        IdLink: { props: ['id', 'titre'], template: '<a>{{ id }} {{ titre }}</a>' },
      },
    },
  })
  const repondre = (b: unknown) => lire.mockImplementation(async (c: string) => (c.startsWith('budget/initiatives') ? b : PARAM))

  it('affiche bandeau, planning et tableau fidèles à la maquette', async () => {
    repondre(BUDGET)
    const w = monter()
    expect(w.text()).toContain('chargement')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/initiatives/INI-001')
    const t = espaces(w.text())
    expect(t).toContain('420 k€')
    expect(t).toContain('60 k€/an')
    expect(t).toContain('1 400 j·h')
    expect(t).toContain('600 k€')
    expect(t).toContain('42 %')
    expect(t).toContain('sur 1,0 M€ FY2027')
    expect(t).toContain('dès T1 FY28')
    expect(t).toContain('T1 FY27')
    expect(t).toContain('Total INI-001 · capex')
    expect(t).toContain('INI-001-L2')
    expect(t).toContain('180 k€')
    expect(w.find('[role="img"]').exists()).toBe(true)
    expect(w.text()).not.toContain('Estimé')
  })
  it('le sélecteur d\'exercice change la note d\'opex et la part', async () => {
    repondre(BUDGET)
    const w = monter()
    await flushPromises()
    await w.findAll('.fy button')[1]?.trigger('click')
    expect(espaces(w.text())).toContain('60 k€ sur FY2028')
    expect(w.find('[data-test="part"]').text()).toBe('–')
  })
  it('marque un coût estimé, signale l\'écart et n\'invente pas de planning sans scénario', async () => {
    repondre({ ...BUDGET, estime: true, source: 'souhaite', lots: BUDGET.lots.map((l) => ({ ...l, placement: null })), ecartLots: { build: 420_000, sommeLots: 360_000, ecart: -60_000, lotsNonChiffres: 1, signale: true } })
    const w = monter()
    await flushPromises()
    const t = espaces(w.text())
    expect(t).toContain('Estimé')
    expect(t).toContain('Aucun scénario élu')
    expect(t).toContain('écart de 60 k€')
    expect(t).toContain('1 lot(s) sans charge')
    expect(w.find('[role="img"]').exists()).toBe(false)
  })
  it('état vide sans chiffrage, erreur avec « réessayer »', async () => {
    repondre({ ...BUDGET, capex: null, chargeJh: null, opexAnnuel: null, coutTroisAns: null, lots: [], periode: null, source: null, exercices: [], partEnveloppe: null, ecartLots: null })
    const vide = monter()
    await flushPromises()
    expect(vide.text()).toContain('Aucun chiffrage')
    lire.mockRejectedValue(new Error('x'))
    const w = monter()
    await flushPromises()
    repondre(BUDGET)
    await w.find('.erreur').trigger('click')
    await flushPromises()
    expect(espaces(w.text())).toContain('420 k€')
  })
})
