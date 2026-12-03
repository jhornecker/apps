import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HistogrammeCapacite from '~/components/capacite/HistogrammeCapacite.vue'
import TaillesCharges from '~/components/capacite/TaillesCharges.vue'
import VueCapacitaireTrimestre from '~/components/capacite/VueCapacitaireTrimestre.vue'
import { creerI18n } from '~/i18n/options'
import type { SaisieInitiativeApi } from '~/utils/capacite'
import type { VueCapacitaireTrimestreApi } from '~/utils/capacite-trimestre'

// UX-E03-F06 : champs « Développeurs par trimestre » avec coût induit, dépassement converti en budget (aucun texte en dur).
const i18n = creerI18n()
const Carte = { props: ['titre'], template: '<section><slot /></section>' }
const EtatVide = { props: ['titre', 'texte'], template: '<p>{{ texte }}</p>' }
const IdLink = { props: ['id', 'titre'], template: '<a>{{ id }}</a>' }
const Pill = { props: ['libelle'], template: '<span class="pill">{{ libelle }}</span>' }
const global = { plugins: [i18n], components: { Carte, EtatVide, IdLink, Pill }, stubs: { Chargement: true, Erreur: true } }

const SAISIES: SaisieInitiativeApi[] = [{
  id: 'INI-001', titre: 'Portail', statut: 'en_instruction', priorite: 'p1', taille: null, chargeJh: null, devParTrimestre: 2, confiance: null, accompagnementPct: null, modifiable: true,
  lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier', taille: 'L', chargeJh: null, devParTrimestre: 4, confiance: null }],
}]

describe('saisie des développeurs par trimestre', () => {
  it('émet la commande pour l\'initiative et pour le lot, et affiche le coût induit du serveur', async () => {
    const w = mount(TaillesCharges, { props: { saisies: SAISIES, lots: [], occupe: false, coutDevTrimestre: 75_600 }, global })
    await w.get('input[aria-label="Développeurs par trimestre INI-001-L1"]').setValue('5')
    expect(w.emitted('lot')).toEqual([['INI-001-L1', { devParTrimestre: 5 }]])
    await w.get('input[aria-label="Développeurs par trimestre INI-001"]').setValue('')
    expect(w.emitted('initiative')).toEqual([['INI-001', { devParTrimestre: null }]])
    const aides = w.findAll('[data-test="cout-induit"]').map((a) => a.text())
    expect(aides).toHaveLength(2)
    expect(aides[0]).toContain('151')
    expect(aides[1]).toContain('302')
  })
  it('extension Budget inactive : aucun coût induit', () => {
    const w = mount(TaillesCharges, { props: { saisies: SAISIES, lots: [], occupe: false, coutDevTrimestre: null }, global })
    expect(w.find('[data-test="cout-induit"]').exists()).toBe(false)
  })
})

const trimestre = (t: string, besoin: number, depassement: number, cout: number | null) => ({ trimestre: t, besoin, ecart: besoin - 16, auDessus: depassement > 0, depassement, coutDepassement: cout, engagement: 'engagee' as const })
const PORTEFEUILLE = {
  portefeuille: 'digital', enveloppe: { squads: 4, developpeurs: 16, composition: [4, 4, 4, 4] },
  trimestres: [trimestre('2027-T1', 20, 4, 303_000), trimestre('2027-T2', 16, 0, 0)],
  besoinSoutenu: 18, ecartSoutenu: -2, trimestresAuDessus: 1, suiteAuDessus: 1, pic: 4, coutDepassement: 303_000, verdict: 'allonger' as const, coutSquads: null,
}
const VUE: VueCapacitaireTrimestreApi = {
  exercice: 2027, fenetre: { annee: 2027, trimestres: ['2027-T1', '2027-T2'] }, seuils: { seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3 }, portefeuilles: [PORTEFEUILLE],
  bandeau: {
    portefeuilles: [{ portefeuille: 'digital', squads: 4, developpeurs: 16, besoinSoutenu: 18, ecartSoutenu: -2, trimestresAuDessus: 1, pic: 4, coutDepassement: 303_000, verdict: 'allonger', coutSquads: null }],
    squads: 4, developpeurs: 16, coutSquads: null, coutDepassement: 303_000,
  },
}

describe('dépassement converti en budget', () => {
  it('bandeau et en-tête du portefeuille : « 4 dev · 303 k€ »', () => {
    const w = mount(VueCapacitaireTrimestre, { props: { etat: 'pret', vue: VUE, libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => c }, global })
    expect(w.get('[data-test="depassement-bandeau"]').text()).toContain('4 dev')
    expect(w.get('[data-test="depassement-bandeau"]').text()).toContain('303')
    expect(w.get('[data-test="depassement-portefeuille"]').text()).toContain('dépassement : 4 dev')
  })
  it('l\'histogramme donne le budget du dépassement par trimestre dans son tableau', () => {
    const w = mount(HistogrammeCapacite, { props: { portefeuille: PORTEFEUILLE, libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => c }, global })
    expect(w.text()).toContain('Budget du dépassement')
  })
  it('sans conversion (extension Budget inactive) : aucune trace', () => {
    const vue = { ...VUE, portefeuilles: [{ ...PORTEFEUILLE, coutDepassement: null }], bandeau: { ...VUE.bandeau, coutDepassement: null } }
    const w = mount(VueCapacitaireTrimestre, { props: { etat: 'pret', vue, libelleTrimestre: (q: string) => q, libellePortefeuille: (c: string) => c }, global })
    expect(w.find('[data-test="depassement-bandeau"]').exists()).toBe(false)
    expect(w.find('[data-test="depassement-portefeuille"]').exists()).toBe(false)
  })
})
