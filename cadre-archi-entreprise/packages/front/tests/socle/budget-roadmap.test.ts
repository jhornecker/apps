import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BandeauBudget from '~/components/budget/roadmap/BandeauBudget.vue'
import EnteteBudgetPortefeuille from '~/components/budget/roadmap/EnteteBudgetPortefeuille.vue'
import LignesBudgetTrimestre from '~/components/budget/roadmap/LignesBudgetTrimestre.vue'
import SelecteurExercice from '~/components/budget/roadmap/SelecteurExercice.vue'
import CartesBudgetPortefeuille from '~/components/budget/portefeuille/CartesBudgetPortefeuille.vue'
import TableauInitiativesBudget from '~/components/budget/portefeuille/TableauInitiativesBudget.vue'
import RoadmapSimplifiee from '~/components/roadmap/RoadmapSimplifiee.vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import { depassementCourt, largeurJauge, tonBudget, trimestreFiscal, type BudgetPortefeuilleApi, type BudgetRoadmapApi } from '~/utils/budget-roadmap'
import { formaterMontant, pourcentEntier } from '~/utils/budget'
import type { BarreRoadmapApi, VueRoadmapApi } from '~/utils/roadmap'

const i18n = creerI18n()
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const espaces = (s: string): string => s.replaceAll(/\s/g, ' ')
const serie = (valeurs: number[]) => valeurs.map((montant, i) => ({ trimestre: T[i] ?? '', montant }))

const digital: BudgetPortefeuilleApi = {
  portefeuille: 'digital', capex: 1_132_000, opex: 9_000, enveloppeCapex: 1_000_000, enveloppeOpex: 20_000, ecartCapex: 132_000, ecartOpex: -11_000, depasseCapex: true, depasseOpex: false,
  partCapex: 1.132, partOpex: 0.45, runAnnuel: 185_000, chargeJh: 4300, squads: { nombre: 4, dev: 16 },
  capexParTrimestre: serie([105_000, 382_000, 382_000, 262_000, 0, 0, 0, 0]), opexParTrimestre: serie([0, 0, 0, 9_000, 24_000, 46_000, 46_000, 46_000]),
  initiatives: [
    { initiative: 'INI-001', titre: 'Portail', portefeuille: 'digital', priorite: 'p1', periode: { debut: '2027-T1', duree: 4 }, estime: false, chargeJh: 1400, capex: 420_000, runAnnuel: 60_000, capexExercice: 420_000, opexExercice: 0, coutTroisAns: 600_000 },
    { initiative: 'INI-009', titre: 'Sans coût', portefeuille: 'digital', priorite: 'p2', periode: { debut: '2027-T2', duree: 1 }, estime: false, chargeJh: null, capex: null, runAnnuel: null, capexExercice: null, opexExercice: null, coutTroisAns: null },
  ],
  nonChiffrees: 1,
}
const finance: BudgetPortefeuilleApi = { ...digital, portefeuille: 'finance', capex: 450_000, opex: 10_000, enveloppeCapex: null, enveloppeOpex: null, ecartCapex: null, ecartOpex: null, depasseCapex: false, depasseOpex: false, partCapex: null, partOpex: null, squads: null, initiatives: [] }
const budget = (extra: Partial<BudgetRoadmapApi> = {}): BudgetRoadmapApi => ({
  exercice: 2027, exercices: [2027, 2028], debutExerciceMois: 1, trimestres: T, devise: 'EUR', avecEnveloppes: true,
  global: {
    capex: 1_582_000, opex: 19_000, revex: 600_000, total: 2_201_000, enveloppe: { capex: 1_000_000, opex: 20_000, revex: 600_000, total: 1_620_000 }, partCapex: 1.582, partOpex: 0.95, partTotal: 1.36,
    ecartCapex: 582_000, ecartOpex: -1_000, depasseCapex: true, depasseOpex: false, chargeJh: 9300, coutJourSquad: 300,
    capexParTrimestre: serie([475_000, 872_000, 0, 0, 0, 0, 0, 0]), opexParTrimestre: serie([0, 0, 18_000, 36_000, 0, 0, 0, 0]),
    revexParTrimestre: T.map((trimestre, i) => ({ trimestre, montant: i < 4 ? 150_000 : null })),
  },
  portefeuilles: [digital, finance], ...extra,
})

describe('formats du budget', () => {
  it('montants courts à virgule, dépassement signé, jauge plafonnée', () => {
    expect(espaces(formaterMontant(420_000))).toBe('420 k€')
    expect(espaces(formaterMontant(1_300_000))).toBe('1,3 M€')
    expect(espaces(formaterMontant(0))).toBe('0 k€')
    expect(espaces(depassementCourt(132_000))).toBe('+132 k€')
    expect(pourcentEntier(1.13)).toBe(113)
    expect(largeurJauge(1.13)).toBe(100)
    expect(largeurJauge(null)).toBe(0)
    expect(tonBudget(true, 1)).toBe('depasse')
    expect(tonBudget(false, null)).toBe('neutre')
  })
  it('trimestre fiscal selon le mois de début', () => {
    expect(trimestreFiscal('2027-T1', 1)).toEqual({ exercice: 2027, rang: 1 })
    expect(trimestreFiscal('2027-T1', 4)).toEqual({ exercice: 2026, rang: 4 })
    expect(trimestreFiscal('2027-T2', 4)).toEqual({ exercice: 2027, rang: 1 })
  })
})

describe('BandeauBudget', () => {
  it('global : capex, opex, revex, total, charge, avec enveloppe et pourcentage', () => {
    const w = mount(BandeauBudget, { props: { budget: budget() }, global: { plugins: [i18n] } })
    expect(w.findAll('[data-case]').map((c) => c.attributes('data-case'))).toEqual(['capex', 'opex', 'revex', 'total', 'charge'])
    expect(espaces(w.find('[data-case="capex"]').text())).toContain('1,6 M€')
    expect(w.find('[data-case="capex"]').text()).toContain('158 %')
    expect(w.find('[data-case="revex"]').text()).toContain('estimé globalement')
    expect(espaces(w.find('[data-case="charge"]').text())).toContain('9 300 j·h')
    expect(w.find('[data-case="capex"]').classes()).toContain('ton--alerte')
  })
  it('portefeuille : dépassement capex, run annuel, jamais de revex', () => {
    const w = mount(BandeauBudget, { props: { budget: budget(), portefeuille: 'digital' }, global: { plugins: [i18n] } })
    expect(w.findAll('[data-case]').map((c) => c.attributes('data-case'))).toEqual(['capex', 'depassement', 'opex', 'run', 'charge'])
    expect(espaces(w.find('[data-case="depassement"]').text())).toContain('132 k€')
  })
  it('sans enveloppe : montant seul, ni pourcentage ni dépassement', () => {
    const w = mount(BandeauBudget, { props: { budget: budget(), portefeuille: 'finance' }, global: { plugins: [i18n] } })
    expect(w.find('[data-case="capex"]').text()).not.toContain('%')
    expect(w.find('[data-case="depassement"]').exists()).toBe(false)
  })
})

describe('EnteteBudgetPortefeuille', () => {
  it('capex / enveloppe, dépassement en rouge, opex, squads et charge', () => {
    const w = mount(EnteteBudgetPortefeuille, { props: { budget: budget(), portefeuille: 'digital' }, global: { plugins: [i18n] } })
    const texte = espaces(w.text())
    expect(texte).toContain('1,1 M€')
    expect(texte).toContain('/ 1,0 M€')
    expect(espaces(w.find('.depasse').text())).toBe('+132 k€')
    expect(texte).toContain('Squads 4 · 16 dev')
    expect(texte).toContain('4 300 j·h')
  })
  it('sans enveloppe ni squads : aucune comparaison, aucun dépassement', () => {
    const w = mount(EnteteBudgetPortefeuille, { props: { budget: budget(), portefeuille: 'finance' }, global: { plugins: [i18n] } })
    expect(w.find('.depasse').exists()).toBe(false)
    expect(w.text()).not.toContain('/ ')
    expect(w.find('[data-agregat="squads"]').exists()).toBe(false)
  })
})

describe('LignesBudgetTrimestre', () => {
  const monter = (portefeuille?: string) => mount({ components: { LignesBudgetTrimestre }, props: ['budget', 'portefeuille'], template: '<div><LignesBudgetTrimestre :budget="budget" :portefeuille="portefeuille" /></div>' }, { props: { budget: budget(), portefeuille }, global: { plugins: [i18n] } })
  it('roadmap : capex, opex et revex par trimestre, « — » sans montant', () => {
    const w = monter()
    expect(w.findAll('[data-ligne]').map((l) => l.attributes('data-ligne'))).toEqual(['capex', 'opex', 'revex'])
    const capex = w.findAll('.valeurs')[0]?.findAll('.valeur').map((v) => espaces(v.text())) ?? []
    expect(capex.slice(0, 3)).toEqual(['475 k€', '872 k€', '—'])
    expect(capex).toHaveLength(8)
    const revex = w.findAll('.valeurs')[2]?.findAll('.valeur').map((v) => espaces(v.text())) ?? []
    expect(revex.slice(3, 5)).toEqual(['150 k€', '—'])
  })
  it('portefeuille : pas de ligne revex', () => {
    expect(monter('digital').findAll('[data-ligne]').map((l) => l.attributes('data-ligne'))).toEqual(['capex', 'opex'])
  })
})

describe('SelecteurExercice', () => {
  it('propose les exercices et émet le choix', async () => {
    const w = mount(SelecteurExercice, { props: { exercices: [2027, 2028], modelValue: 2027 }, global: { plugins: [i18n] } })
    expect(w.findAll('button').map((b) => b.text())).toEqual(['FY2027', 'FY2028'])
    await w.findAll('button')[1]?.trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual([2028])
  })
})

describe('CartesBudgetPortefeuille', () => {
  const monter = (portefeuille: string, b = budget()) => mount(CartesBudgetPortefeuille, { props: { budget: b, portefeuille }, global: { plugins: [i18n], components: { Carte } } })
  it('capex dépassé : jauge pleine, 113 % et dépassement ; opex dans l\'enveloppe ; revex non réparti ; squads', () => {
    const w = monter('digital')
    const capex = w.find('[data-carte="capex"]')
    expect(espaces(capex.text())).toContain('dépassement 132 k€')
    expect(capex.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('100')
    expect(capex.find('i').classes()).toContain('depasse')
    const opex = w.find('[data-carte="opex"]')
    expect(espaces(opex.text())).toContain('45 % · reste 11 k€')
    expect(opex.find('i').classes()).not.toContain('depasse')
    expect(w.find('[data-carte="revex"]').text()).toContain('non réparti')
    expect(espaces(w.find('[data-carte="revex"]').text())).toContain('600 k€')
    expect(w.find('[data-carte="squads"]').text()).toContain('4 squads · 16 dev')
  })
  it('sans enveloppe : ni jauge ni dépassement', () => {
    const w = monter('finance')
    expect(w.find('[role="progressbar"]').exists()).toBe(false)
    expect(w.find('[data-carte="capex"]').text()).toContain('Aucune enveloppe')
    expect(w.find('[data-carte="squads"]').exists()).toBe(false)
  })
})

describe('TableauInitiativesBudget', () => {
  it('période fiscale, charge, capex, run, opex, coût sur 3 ans, non chiffrée hors totaux', () => {
    const w = mount(TableauInitiativesBudget, { props: { budget: budget(), portefeuille: 'digital', libelle: 'Digital' }, global: { plugins: [i18n], components: { Carte }, stubs: { IdLink: { props: ['id', 'titre'], template: '<a>{{ id }} {{ titre }}</a>' } } } })
    const lignes = w.findAll('tbody tr')
    expect(lignes).toHaveLength(2)
    const premiere = espaces(lignes[0]?.text() ?? '')
    expect(premiere).toContain('T1 FY27 → T4 FY27')
    expect(premiere).toContain('1 400 j·h')
    expect(premiere).toContain('420 k€')
    expect(premiere).toContain('60 k€/an')
    expect(premiere).toContain('600 k€')
    expect(espaces(lignes[1]?.text() ?? '')).toContain('non chiffré')
    const total = espaces(w.find('tfoot').text())
    expect(total).toContain('Total Digital')
    expect(total).toContain('420 k€')
  })
})

const barre = (initiative: string, debut: string, duree: number): BarreRoadmapApi => ({
  initiative, titre: `Titre ${initiative}`, origine: 'metier', maturite: 'indicative', priorite: 'p2', rang: null, debut, duree, fin: debut, reste: 0, ligne: 0, ligneMetro: 0, horsFenetre: false, pointille: false,
  nonTenu: null, adherences: 0, enRelation: false, losanges: [],
})
const vue: VueRoadmapApi = {
  etat: 'officielle', raisons: { simules: [], nonArbitres: [] }, composition: null, choix: [], selection: [], fenetre: { annee: 2027, trimestres: T, annees: [2027, 2028] },
  filtres: { origine: null, maturite: null, priorite: null }, affichees: 1, total: 1, masquees: 0,
  bandes: [{ portefeuille: 'digital', source: { type: 'scenario', id: 'SCN-001', statut: 'elu', titre: 'référence' }, elu: 'SCN-001', alerte: null, lignes: 1, lignesMetro: 1, horsFenetre: 0, barres: [barre('INI-001', '2027-T1', 4), barre('INI-009', '2027-T2', 1)] }],
  insights: { simplifiee: { bandeau: [], lecture: [] }, dependances: { bandeau: [], lecture: [] } }, correspondances: [], noeuds: [], flux: { portefeuilles: [], cellules: [], centre: null },
}
const monterRoadmap = (extra: object = {}) => mount(RoadmapSimplifiee, {
  props: { vue, origines: ['metier'], libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => c, ...extra },
  global: { plugins: [i18n], components: { Carte }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
})

describe('RoadmapSimplifiee et budget', () => {
  it('avec le budget : bulle sur la barre, bande de portefeuille et lignes par trimestre', () => {
    const w = monterRoadmap({ budget: budget() })
    const bulle = w.find('[data-initiative-cout="INI-001"]')
    expect(espaces(bulle.find('.cout-complet').text())).toBe('420 k€ · 1 400 j·h')
    expect(espaces(bulle.find('.cout-compact').text())).toBe('420 k€')
    expect(espaces(bulle.attributes('aria-label') ?? '')).toBe('Capex 420 k€, charge 1 400 j·h')
    expect(w.find('[data-testid="entete-budget"]').exists()).toBe(true)
    expect(w.findAll('[data-ligne]').map((l) => l.attributes('data-ligne'))).toEqual(['capex', 'opex', 'revex'])
    expect(w.find('a[href="/portefeuille/digital"]').exists()).toBe(true)
  })
  it('bande de portefeuille : libellé à gauche, agrégats à droite, dans un contenu collant ; plus de run annuel', () => {
    const w = monterRoadmap({ budget: budget() })
    const bande = w.find('[data-bande="digital"]')
    expect(bande.exists()).toBe(true)
    expect(bande.find('.bande-contenu').element.children[0]?.className).toBe('bande-nom')
    expect(bande.find('.bande-nom').text()).toBe('Portefeuille digital')
    expect(bande.find('[data-testid="entete-budget"]').exists()).toBe(true)
    expect(bande.find('[data-agregat="capex"]').text()).toMatch(/Capex/)
    expect(bande.find('[data-agregat="run"]').exists()).toBe(false)
    expect(bande.find('[data-agregat="squads"]').exists()).toBe(true)
    // Le nom du portefeuille n'est pas répété dans l'étiquette de la bande quand la bande le porte.
    expect(w.find('.etiquette-bande strong').exists()).toBe(false)
  })
  it('initiative non chiffrée : « non chiffré » (compact « — »), jamais 0', () => {
    const w = monterRoadmap({ budget: budget() })
    const bulle = w.find('[data-initiative-cout="INI-009"]')
    expect(bulle.exists()).toBe(true)
    expect(bulle.classes()).toContain('non-chiffre')
    expect(bulle.find('.cout-complet').text()).toBe('non chiffré')
    expect(bulle.find('.cout-compact').text()).toBe('—')
    expect(bulle.attributes('aria-label')).toBe('Initiative non chiffrée')
    expect(bulle.text()).not.toMatch(/\b0 /)
  })
  it('sans le budget (extension inactive) : aucune trace', () => {
    const w = monterRoadmap()
    expect(w.find('[data-initiative-cout]').exists()).toBe(false)
    expect(w.find('[data-testid="entete-budget"]').exists()).toBe(false)
    expect(w.find('[data-bande]').exists()).toBe(false)
    expect(w.find('[data-ligne]').exists()).toBe(false)
    expect(w.find('a[href^="/portefeuille/"]').exists()).toBe(false)
    expect(w.html()).not.toMatch(/capex|opex|revex/i)
    expect(w.find('.etiquette-bande strong').exists()).toBe(true)
  })
})
