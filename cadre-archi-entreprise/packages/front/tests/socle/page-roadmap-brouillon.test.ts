import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Carte from '~/components/socle/Carte.vue'
import { creerI18n } from '~/i18n/options'
import Page from '~/pages/roadmap-brouillon.vue'

const BROUILLON = { nom: 'Codir', creePar: 'a.durand', creeLe: '2026-12-03T10:00:00Z', modifieLe: '2026-12-03T10:00:00Z', version: 3, curseur: 1, empreinteVigueur: 'h', ecarts: [{ initiative: 'INI-001', debut: '2028-T1', fin: null, annulee: false }], journal: [{ type: 'ecart', groupe: null, date: 'd', auteur: 'a' }], postits: [{ id: 'PI-001', initiative: null, texte: '<b>À voir</b>', x: 10, y: 10, auteur: 'a.durand', date: '2026-12-03T10:00:00Z' }] }
const VUE = { lignes: [{ initiative: 'INI-001', titre: 'Portail', portefeuille: 'digital', vigueur: { debut: '2027-T1', fin: '2027-T4' }, brouillon: { debut: '2028-T1', fin: '2028-T4' }, annulee: false, modifiee: true, notes: 0 }] }
const IMPACT = { nom: 'Codir', dependancesNonTenues: { vigueur: 1, brouillon: 4, ecart: 3 }, adherencesProposees: { vigueur: 2, brouillon: 2, ecart: 0 }, nouvelles: [{ id: 'a>b', a: 'INI-001', b: 'INI-002', niveau: 'rouge', aTitre: 'Portail', bTitre: 'Socle' }], resolues: [], caduques: [], adherencesNouvelles: [], adherencesResolues: [], annulees: [] }
const SELECTEURS = { choix: [{ portefeuille: 'digital', scenarios: [{ id: 'SCN-001', titre: 'A', statut: 'elu' }, { id: 'SCN-002', titre: 'B', statut: 'brouillon' }] }], selection: [{ portefeuille: 'digital', choix: 'SCN-001' }], etat: 'officielle', composition: null, fenetre: { annee: 2027, annees: [2027, 2028] } }
const BASE = { annee: 2027, exercice: null, composition: null, selection: [{ portefeuille: 'digital', choix: 'SCN-001' }], origine: null, maturite: null, priorite: 'p1', vue: 'simplifiee', mode: 'planning' }
const hors = (c: string): unknown => (c.startsWith('roadmap/vues') ? SELECTEURS : c.startsWith('roadmap/brouillon/vue') ? VUE : IMPACT)
const stubs = { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}</a>' }, Chargement: true, Erreur: true, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }

describe('page Roadmap en brouillon', () => {
  const lire = vi.fn()
  const ecrire = vi.fn()
  let extensions: string[] = []
  let query: Record<string, string> = {}
  beforeEach(() => {
    extensions = []
    query = {}
    vi.stubGlobal('useRoute', () => ({ query }))
    lire.mockReset()
    ecrire.mockReset()
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('definirEcran', () => undefined)
    vi.stubGlobal('useExtensions', () => ({ active: (e: string) => extensions.includes(e) }))
    vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, parametrage: ref({ origines: ['metier'] }), libelle: (c: string) => c.charAt(0).toUpperCase() + c.slice(1) }))
    for (const [n, f] of Object.entries({ computed, onMounted, onBeforeUnmount, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const page = () => mount(Page, { global: { plugins: [creerI18n()], components: { Carte }, stubs } })

  it('sans brouillon : propose d\'en ouvrir un, et l\'envoie', async () => {
    lire.mockResolvedValue(null)
    ecrire.mockResolvedValue(BROUILLON)
    lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? null : hors(c)))
    const w = page()
    await flushPromises()
    expect(w.text()).toContain('Aucun brouillon en cours')
    await w.find('input[type="text"]').setValue('Codir')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerBrouillonRoadmap', 'POST', { nom: 'Codir' })
  })
  it('avec brouillon : barre d\'actions, lignes, impact avec écart, post-it en texte brut', async () => {
    lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? BROUILLON : hors(c)))
    const w = page()
    await flushPromises()
    expect(w.find('[role="toolbar"]').text()).toContain('Codir')
    expect(w.findAll('.ligne')).toHaveLength(1)
    expect(w.text()).toContain('4 dépendances non tenues (+3)')
    expect(w.find('.postit .texte-postit').text()).toBe('<b>À voir</b>')
    expect(w.find('.postit b').exists()).toBe(false)
  })
  it('un geste de la grille est envoyé au serveur ; Annuler appelle la commande, puis les lignes sont relues', async () => {
    lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? BROUILLON : hors(c)))
    ecrire.mockResolvedValue(BROUILLON)
    const w = page()
    await flushPromises()
    await w.find('.barre.active').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierEcartBrouillon', 'POST', { initiative: 'INI-001', debut: '2028-T2', fin: '2029-T1' })
    const annuler = w.findAll('[role="toolbar"] button').find((b) => b.text() === 'Annuler')
    await annuler?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/annulerGesteBrouillon', 'POST', {})
  })
  it('jeter demande une confirmation avant d\'écrire', async () => {
    lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? BROUILLON : hors(c)))
    ecrire.mockResolvedValue({})
    const w = page()
    await flushPromises()
    await w.findAll('[role="toolbar"] button').find((b) => b.text() === 'Jeter le brouillon')?.trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('[role="alertdialog"] button.danger').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/jeterBrouillonRoadmap', 'POST', {})
    expect(w.text()).toContain('Aucun brouillon en cours')
  })

  const BUDGET = {
    nom: 'Codir',
    budget: {
      brouillon: {
        exercice: 2027, exercices: [2027], debutExerciceMois: 1, trimestres: [], devise: 'EUR', avecEnveloppes: true,
        global: { capex: 500_000, opex: 0, revex: null, total: 500_000, enveloppe: { capex: 500_000, opex: null, revex: null, total: null }, partCapex: 1, partOpex: null, partTotal: null, ecartCapex: 0, ecartOpex: null, depasseCapex: false, depasseOpex: false, chargeJh: null, coutJourSquad: 300, capexParTrimestre: [], opexParTrimestre: [], revexParTrimestre: [] },
        portefeuilles: [{ portefeuille: 'digital', capex: 500_000, opex: 0, enveloppeCapex: 400_000, enveloppeOpex: null, ecartCapex: 132_000, ecartOpex: null, depasseCapex: true, depasseOpex: false, partCapex: 1.3, partOpex: null, runAnnuel: 0, chargeJh: null, squads: null, capexParTrimestre: [], opexParTrimestre: [], initiatives: [], nonChiffrees: 0 }],
      },
      ecarts: {
        global: { capex: { montant: -40_000, depassement: -40_000 }, opex: { montant: 0, depassement: null }, total: -40_000 },
        portefeuilles: [{ portefeuille: 'digital', capex: { montant: -40_000, depassement: -40_000 }, opex: { montant: 0, depassement: null } }],
        modifie: true,
      },
    },
    capacite: null,
  }
  const lireAvecBudget = (budget: unknown) => async (c: string) => {
    if (c === 'roadmap/brouillon') return BROUILLON
    if (c.startsWith('budget/roadmap/brouillon')) return budget
    return hors(c)
  }
  it('extension Budget active : le budget du brouillon et ses écarts (« dépassement +132 k€ (−40 k€) »), relus après un geste', async () => {
    extensions = ['budget']
    lire.mockImplementation(lireAvecBudget(BUDGET))
    ecrire.mockResolvedValue(BROUILLON)
    const w = page()
    await flushPromises()
    const budget = w.find('[data-testid="budget-brouillon"]')
    expect(budget.exists()).toBe(true)
    expect(budget.find('[data-ecart="digital-capex"]').text()).toMatch(/dépassement \+132\s?k€ \(−40\s?k€\)/)
    const avant = lire.mock.calls.filter((a) => String(a[0]).startsWith('budget/roadmap/brouillon')).length
    await w.findAll('[role="toolbar"] button').find((b) => b.text() === 'Annuler')?.trigger('click')
    await flushPromises()
    expect(lire.mock.calls.filter((a) => String(a[0]).startsWith('budget/roadmap/brouillon')).length).toBe(avant + 1)
    expect(ecrire).toHaveBeenCalledTimes(1)
  })
  it('extension Budget inactive : aucune requête ni trace du budget', async () => {
    lire.mockImplementation(lireAvecBudget(BUDGET))
    const w = page()
    await flushPromises()
    expect(lire.mock.calls.some((a) => String(a[0]).startsWith('budget'))).toBe(false)
    expect(w.find('[data-testid="budget-brouillon"]').exists()).toBe(false)
    expect(w.text()).not.toContain('Budget et capacité du brouillon')
  })
  it('budget en erreur : message et réessai, la roadmap reste éditable', async () => {
    extensions = ['budget']
    lire.mockImplementation(async (c: string) => { if (c.startsWith('budget/roadmap/brouillon')) throw new Error('x'); return lireAvecBudget(null)(c) })
    const w = page()
    await flushPromises()
    expect(w.findAll('.ligne')).toHaveLength(1)
    expect(w.find('erreur-stub').exists()).toBe(true)
  })

  describe('brouillon identique à la roadmap (UX-E03-F07)', () => {
    const AVEC_BASE = { ...BROUILLON, creeLe: '2026-12-03T10:00:00Z', base: BASE, parametres: BASE }
    const lireBase = async (c: string) => (c === 'roadmap/brouillon' ? AVEC_BASE : hors(c))

    it('la base est affichée, avec le retour vers la roadmap d\'origine et ses paramètres', async () => {
      lire.mockImplementation(lireBase)
      const w = page()
      await flushPromises()
      expect(w.find('[data-testid="base-brouillon"]').text()).toMatch(/Base : roadmap 2027.*SCN-001.*au 3 décembre/)
      const retour = w.find('[data-testid="retour-roadmap"]')
      expect(retour.exists()).toBe(true)
    })
    it('à l\'ouverture, la base est celle de la roadmap d\'où l\'on vient (adresse)', async () => {
      query = { annee: '2028', selection: 'digital:SCN-002', priorite: 'p1', vue: 'dependances' }
      lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? null : hors(c)))
      ecrire.mockResolvedValue(AVEC_BASE)
      const w = page()
      await flushPromises()
      expect(w.find('[data-testid="base-proposee"]').text()).toContain('SCN-002')
      await w.find('input[type="text"]').setValue('Codir')
      await w.find('form').trigger('submit')
      await flushPromises()
      expect(ecrire).toHaveBeenCalledWith('commandes/creerBrouillonRoadmap', 'POST', { nom: 'Codir', base: { annee: 2028, exercice: null, composition: null, selection: [{ portefeuille: 'digital', choix: 'SCN-002' }], origine: null, maturite: null, priorite: 'p1', vue: 'dependances', mode: 'planning' } })
    })
    it('mêmes sélecteurs que la roadmap ; un filtre relit les lignes sans écrire', async () => {
      lire.mockImplementation(lireBase)
      const w = page()
      await flushPromises()
      expect(w.find('[aria-label="Composition"], section.composition').exists()).toBe(true)
      const selecteurs = w.findAll('.entete-brouillon select')
      expect(selecteurs.length).toBe(4)
      await selecteurs[1]?.setValue('metier')
      await flushPromises()
      expect(lire).toHaveBeenCalledWith('roadmap/brouillon/vue?origine=metier&priorite=p1')
      expect(ecrire).not.toHaveBeenCalled()
    })
    it('changer de scénario avertit avant de perdre les gestes, puis confirme', async () => {
      lire.mockImplementation(lireBase)
      ecrire.mockRejectedValueOnce({ statusCode: 400, data: { erreur: { code: 'validation', detail: 'gestes_perdus' } } }).mockResolvedValue(AVEC_BASE)
      const w = page()
      await flushPromises()
      await w.find('section.composition select').setValue('SCN-002')
      await flushPromises()
      const corps = { parametres: { composition: null, selection: [{ portefeuille: 'digital', choix: 'SCN-002' }] } }
      expect(ecrire).toHaveBeenLastCalledWith('commandes/modifierParametresBrouillon', 'POST', corps)
      expect(w.find('[role="alertdialog"]').text()).toContain('Changer de scénario')
      await w.find('[role="alertdialog"] button.danger').trigger('click')
      await flushPromises()
      expect(ecrire).toHaveBeenLastCalledWith('commandes/modifierParametresBrouillon', 'POST', { ...corps, confirmer: true })
      expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    })
    it('bascule Planning / Capacité avec les extensions Capacité et Budget : la vue au trimestre remplace la grille', async () => {
      extensions = ['capacite', 'budget']
      lire.mockImplementation(async (c: string) => (c.startsWith('budget/roadmap/brouillon') ? BUDGET : lireBase(c)))
      const w = page()
      await flushPromises()
      expect(w.find('.plan').exists()).toBe(true)
      const radio = w.findAll('[role="radiogroup"] [role="radio"]').find((r) => r.text() === 'Capacité')
      expect(radio?.exists()).toBe(true)
      await radio?.trigger('click')
      await flushPromises()
      expect(w.find('.plan').exists()).toBe(false)
    })
    it('lecteur : sélecteurs de scénario inertes', async () => {
      vi.stubGlobal('useSession', () => ({ aRole: () => false }))
      lire.mockImplementation(lireBase)
      const w = page()
      await flushPromises()
      expect(w.find('section.composition select').attributes('disabled')).toBeDefined()
    })
    it('brouillon antérieur sans base : lisible, paramètres par défaut', async () => {
      lire.mockImplementation(async (c: string) => (c === 'roadmap/brouillon' ? BROUILLON : hors(c)))
      const w = page()
      await flushPromises()
      expect(w.find('[data-testid="base-brouillon"]').text()).toContain('composition par défaut')
      expect(w.findAll('.ligne')).toHaveLength(1)
    })
  })
})
