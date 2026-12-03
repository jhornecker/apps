import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BudgetCapaciteBrouillon from '~/components/roadmap/BudgetCapaciteBrouillon.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { lignesEcartBudget, montantSigne, nombreSigne, type BudgetCapaciteBrouillonApi } from '~/utils/budget-brouillon'
import type { PortefeuilleVueApi } from '~/utils/capacite-trimestre'

type Donnees = NonNullable<BudgetCapaciteBrouillonApi>
const espaces = (s: string): string => s.replaceAll(/\s/g, ' ')
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const portefeuilleVue: PortefeuilleVueApi = {
  portefeuille: 'digital', enveloppe: { squads: 4, developpeurs: 16, composition: [4, 4, 4, 4] },
  trimestres: T.map((trimestre, i) => ({ trimestre, besoin: i === 1 ? 29 : 8, ecart: 0, auDessus: i === 1, depassement: i === 1 ? 13 : 0, engagement: 'engagee' as const })),
  besoinSoutenu: 12, ecartSoutenu: 4, trimestresAuDessus: 1, suiteAuDessus: 1, pic: 13, verdict: 'allonger', coutSquads: 3_520_000,
}
const ligneBudget = (portefeuille: string, capex: number, enveloppeCapex: number | null, ecartCapex: number | null) => ({
  portefeuille, capex, opex: 0, enveloppeCapex, enveloppeOpex: null, ecartCapex, ecartOpex: null, depasseCapex: ecartCapex !== null && ecartCapex > 0, depasseOpex: false,
  partCapex: null, partOpex: null, runAnnuel: 0, chargeJh: null, squads: null, capexParTrimestre: [], opexParTrimestre: [], initiatives: [], nonChiffrees: 0,
})
const donnees = (): Donnees => ({
  nom: 'Codir',
  budget: {
    brouillon: {
      exercice: 2027, exercices: [2027], debutExerciceMois: 1, trimestres: T, devise: 'EUR', avecEnveloppes: true,
      global: {
        capex: 500_000, opex: 0, revex: null, total: 500_000, enveloppe: { capex: 400_000, opex: null, revex: null, total: null }, partCapex: 1.25, partOpex: null, partTotal: null,
        ecartCapex: 100_000, ecartOpex: null, depasseCapex: true, depasseOpex: false, chargeJh: null, coutJourSquad: 300, capexParTrimestre: [], opexParTrimestre: [], revexParTrimestre: [],
      },
      portefeuilles: [ligneBudget('digital', 500_000, 400_000, 100_000), ligneBudget('finance', 100_000, null, null)],
    },
    ecarts: {
      global: { capex: { montant: -300_000, depassement: -300_000 }, opex: { montant: 0, depassement: null }, total: -300_000 },
      portefeuilles: [
        { portefeuille: 'digital', capex: { montant: -300_000, depassement: -300_000 }, opex: { montant: 0, depassement: null } },
        { portefeuille: 'finance', capex: { montant: -50_000, depassement: null }, opex: { montant: 0, depassement: null } },
      ],
      modifie: true,
    },
  },
  capacite: {
    brouillon: {
      exercice: 2027, fenetre: { annee: 2027, trimestres: T }, seuils: { seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3 }, portefeuilles: [portefeuilleVue],
      bandeau: { portefeuilles: [{ portefeuille: 'digital', squads: 4, developpeurs: 16, besoinSoutenu: 12, ecartSoutenu: 4, trimestresAuDessus: 1, verdict: 'allonger', coutSquads: 3_520_000 }], squads: 4, developpeurs: 16, coutSquads: 3_520_000 },
    },
    ecarts: {
      portefeuilles: [{ portefeuille: 'digital', trimestresAuDessus: -2, suiteAuDessus: -2, besoinSoutenu: -3, pic: 0, verdictVigueur: 'staffer_ou_supprimer', verdictBrouillon: 'allonger', verdictChange: true }],
      modifie: true,
    },
  },
})
const libP = (c: string): string => c.charAt(0).toUpperCase() + c.slice(1)
const monter = (d: BudgetCapaciteBrouillonApi | undefined, etat: 'chargement' | 'erreur' | 'pret' = 'pret') =>
  mount(BudgetCapaciteBrouillon, {
    props: { etat, donnees: d, libelleTrimestre: (q: string) => q, libellePortefeuille: libP },
    global: { plugins: [creerI18n()], components: { Carte }, stubs: { Chargement: true, Erreur: true, HistogrammeCapacite: true } },
  })

describe('utils/budget-brouillon', () => {
  it('écarts signés', () => {
    expect(espaces(montantSigne(132_000))).toBe('+132 k€')
    expect(espaces(montantSigne(-40_000))).toBe('−40 k€')
    expect(espaces(montantSigne(0))).toBe('0 k€')
    expect(nombreSigne(-1)).toBe('−1')
    expect(nombreSigne(2)).toBe('+2')
    expect(nombreSigne(0)).toBe('0')
  })
  it('lignes d\'écart : dépassement avec enveloppe, montant sans enveloppe, rien quand rien ne bouge', () => {
    const l = lignesEcartBudget(donnees(), 'EUR')
    expect(l.map((x) => x.cle)).toEqual(['digital-capex', 'finance-capex'])
    expect(l[0]).toMatchObject({ depasse: true, avecEnveloppe: true })
    expect(espaces(l[0]?.valeur ?? '')).toBe('+100 k€')
    expect(espaces(l[0]?.variation ?? '')).toBe('−300 k€')
    expect(l[1]).toMatchObject({ avecEnveloppe: false })
    expect(espaces(l[1]?.valeur ?? '')).toBe('100 k€')
  })
})

describe('BudgetCapaciteBrouillon', () => {
  it('montre le bandeau budget, les écarts de budget et les écarts de capacité avec le changement de verdict', () => {
    const w = monter(donnees())
    expect(w.find('[data-testid="bandeau-budget"]').exists()).toBe(true)
    expect(espaces(w.find('[data-ecart="digital-capex"]').text())).toBe('capex Digital : dépassement +100 k€ (−300 k€)')
    expect(espaces(w.find('[data-ecart="finance-capex"]').text())).toBe('capex Finance : 100 k€ (−50 k€)')
    const cap = espaces(w.find('[data-ecart="capacite-digital"]').text())
    expect(cap).toContain('1 trimestre au-dessus de l\'enveloppe (−2)')
    expect(cap).toContain('Staffer ou supprimer → Allonger l\'initiative')
    expect(w.find('[data-verdict="allonger"]').exists()).toBe(true)
  })
  it('aucun écart : le dit ; sans capacité (extension inactive) : aucune partie capacité', () => {
    const d = donnees()
    const w = monter({ ...d, capacite: null, budget: { ...d.budget, ecarts: { global: d.budget.ecarts.global, portefeuilles: [], modifie: false } } })
    expect(w.find('[data-testid="budget-aucun-ecart"]').exists()).toBe(true)
    expect(w.find('[data-testid="capacite-aucun-ecart"]').exists()).toBe(false)
    expect(w.find('.vue-trimestre').exists()).toBe(false)
  })
  it('chargement, erreur et absence de données', () => {
    expect(monter(undefined, 'chargement').find('chargement-stub').exists()).toBe(true)
    expect(monter(undefined, 'erreur').find('erreur-stub').exists()).toBe(true)
    expect(monter(null).text()).toContain('Aucun budget à montrer')
  })
})
