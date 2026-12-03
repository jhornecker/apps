import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref } from 'vue'
import ParametrageBudget from '~/components/budget/ParametrageBudget.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import PageBudget from '~/pages/budget.vue'
import { creerI18n } from '~/i18n/options'
import { corpsDepuis, periodeExercice, saisieDepuis, type ParametrageBudgetApi } from '~/utils/budget'

const i18n = creerI18n()
const DONNEES: ParametrageBudgetApi = {
  budget: { debutExerciceMois: 4, coutJourSquad: 700, coefficientProjet: 1.8, enveloppesGlobales: [{ exercice: 2027, capex: 5_000_000, opex: null, revex: 800_000 }], seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3 },
  portefeuilles: [{ code: 'digital', libelle: 'Digital', coutJourSquad: 350, enveloppes: [{ exercice: 2027, capex: 2_000_000, opex: null }] }, { code: 'finance', libelle: 'Finance', coutJourSquad: null, enveloppes: [] }],
  erreur: null,
}
const global = { plugins: [i18n], components: { Carte, EtatVide } }

describe('utils budget', () => {
  it('passe de l\'API à la saisie et revient, sans revex par portefeuille et sans ligne vide', () => {
    const s = saisieDepuis(DONNEES)
    expect(s).toMatchObject({ debut: '4', coutJourSquad: '700', coefficientProjet: '1,8', globales: [{ exercice: '2027', capex: '5000000', opex: '', revex: '800000' }] })
    s.portefeuilles[1]?.enveloppes.push({ exercice: '', capex: '', opex: '', revex: '' })
    s.portefeuilles[0]?.enveloppes.push({ exercice: '2028', capex: '1 000', opex: '', revex: '99' })
    const r = corpsDepuis(s)
    expect(r.corps?.portefeuilles).toEqual([
      { code: 'digital', coutJourSquad: 350, enveloppes: [{ exercice: 2027, capex: 2_000_000, opex: null }, { exercice: 2028, capex: 1000, opex: null }] },
      { code: 'finance', coutJourSquad: null, enveloppes: [] },
    ])
    expect(r.corps?.budget.enveloppesGlobales).toEqual([{ exercice: 2027, capex: 5_000_000, opex: null, revex: 800_000 }])
  })
  it('signale les champs invalides au lieu d\'envoyer', () => {
    const s = saisieDepuis(DONNEES)
    s.coutJourSquad = 'abc'
    s.globales[0] = { exercice: '', capex: '1', opex: '', revex: '' }
    expect(corpsDepuis(s)).toEqual({ corps: null, erreurs: ['coutJourSquad', 'globales.0.exercice'] })
  })
  it('période d\'un exercice : avril 2027 à mars 2028, janvier à décembre', () => {
    expect(periodeExercice(4, 2027)).toEqual({ debut: 4, fin: 3, anneeFin: 2028 })
    expect(periodeExercice(1, 2027)).toEqual({ debut: 1, fin: 12, anneeFin: 2027 })
  })
})

describe('ParametrageBudget (composant)', () => {
  it('affiche exercice, coût, enveloppes globales avec revex, portefeuilles sans revex, seuils', () => {
    const w = mount(ParametrageBudget, { props: { donnees: DONNEES, modifiable: true }, global })
    const t = w.text()
    expect(t).toContain('Exercice fiscal')
    expect(t).toContain('FY2027 : Avril 2027 à Mars 2028')
    expect(t).toContain('Enveloppes globales')
    expect(t).toContain('Portefeuille Digital')
    expect(t).toContain('Portefeuille Finance')
    expect(t).toContain('Seuils de la vue capacitaire')
    expect(w.findAll('table')).toHaveLength(2)
    // Revex : une seule colonne, dans les enveloppes globales
    expect(w.findAll('th').filter((h) => h.text() === 'Revex (€)')).toHaveLength(1)
    expect((w.find('select').element as HTMLSelectElement).value).toBe('4')
  })
  it('émet le corps de la commande à l\'enregistrement ; une saisie invalide n\'émet rien', async () => {
    const w = mount(ParametrageBudget, { props: { donnees: DONNEES, modifiable: true }, global })
    await w.find('select').setValue('7')
    await w.find('form').trigger('submit')
    const corps = (w.emitted('enregistrer')?.[0]?.[0] ?? null) as { budget: { debutExerciceMois: number } } | null
    expect(corps?.budget.debutExerciceMois).toBe(7)
    const w2 = mount(ParametrageBudget, { props: { donnees: DONNEES, modifiable: true }, global })
    await w2.find('input[type="text"]').setValue('x')
    await w2.find('form').trigger('submit')
    expect(w2.emitted('enregistrer')).toBeUndefined()
    expect(w2.find('[role="alert"]').text()).toContain('entier positif')
  })
  it('non architecte : lecture seule, aucun bouton ni champ éditable', () => {
    const w = mount(ParametrageBudget, { props: { donnees: DONNEES, modifiable: false }, global })
    expect(w.text()).toContain('Seul un architecte peut modifier')
    expect(w.find('button[type="submit"]').exists()).toBe(false)
    expect(w.findAll('input').every((i) => (i.element as HTMLInputElement).disabled)).toBe(true)
  })
})

describe('page Budget', () => {
  const lire = vi.fn()
  const ecrire = vi.fn()
  const navigateTo = vi.fn()
  let actives: string[] = []
  let roles: string[] = ['architecte']
  beforeEach(() => {
    lire.mockReset(); ecrire.mockReset(); navigateTo.mockReset(); actives = ['architecture', 'budget']; roles = ['architecte']
    lire.mockResolvedValue(DONNEES)
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (r: string) => roles.includes(r) }))
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => actives), charger: async () => undefined, active: (e: string) => actives.includes(e) }))
    vi.stubGlobal('navigateTo', navigateTo)
    vi.stubGlobal('definirEcran', vi.fn())
    for (const [n, f] of Object.entries({ computed, onMounted, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = () => mount(PageBudget, { global: { ...global, stubs: { Chargement: true, Erreur: true } } })

  it('extension inactive : aucune lecture, renvoi au Flash, aucun texte de budget', async () => {
    actives = ['architecture']
    const w = monter()
    await flushPromises()
    expect(lire).not.toHaveBeenCalled()
    expect(navigateTo).toHaveBeenCalledWith('/flash')
    expect(w.text()).not.toMatch(/capex|exercice/i)
  })
  it('extension active : lit le paramétrage et l\'enregistre par la commande', async () => {
    ecrire.mockResolvedValue({ ...DONNEES, budget: { ...DONNEES.budget, debutExerciceMois: 1 } })
    const w = monter()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('budget/parametrage')
    await w.find('select').setValue('1')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/definirParametrageBudget', 'POST', expect.objectContaining({ budget: expect.objectContaining({ debutExerciceMois: 1 }) }))
    expect(w.text()).toContain('Paramétrage du budget enregistré.')
  })
  it('refus du serveur : message traduit, rien d\'enregistré', async () => {
    ecrire.mockRejectedValue({ statusCode: 403, data: { erreur: { code: 'non_autorise' } } })
    const w = monter()
    await flushPromises()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Votre rôle ne permet pas cette action.')
    expect(w.text()).not.toContain('enregistré.')
  })
  it('lecteur : formulaire en lecture seule', async () => {
    roles = ['lecteur']
    const w = monter()
    await flushPromises()
    expect(w.find('button[type="submit"]').exists()).toBe(false)
  })
})
