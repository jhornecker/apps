import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { creerI18n } from '~/i18n/options'
import PageBudget from '~/pages/budget.vue'
import { actionOuvrirExercice, anneeSuivante } from '~/utils/budget'
import { construireCorps } from '~/utils/actions'
import { fixerMode } from '../cookies'
import { exercice2027, LIBELLES_PORTEFEUILLES, RESUME_EXERCICE, synthesesSansCampagne } from './budget-fixtures'

const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { Onglets: false } }
const NOUVEAU = { ...RESUME_EXERCICE, id: 'EXE-2028', titre: 'Budget 2028', annee: 2028 }

/** API de test : `exercices` change après la création ; `refus` fait échouer la commande. */
const installerApi = (opts: { exercices?: readonly (typeof RESUME_EXERCICE)[]; peutCreer: boolean; budgetActif?: boolean; refus?: { code: string } }) => {
  fixerMode('edition')
  let liste = opts.exercices ?? [RESUME_EXERCICE]
  const ecritures: { chemin: string; corps: unknown }[] = []
  const lire = vi.fn(async (chemin: string): Promise<unknown> => {
    if (chemin === 'budget/exercices') return { exercices: liste, peutCreer: opts.peutCreer, campagneParDefaut: liste[0]?.id ?? null }
    if (/\/snapshots$/.test(chemin)) return { snapshots: [], dernier: null, depuisDernierSnapshot: 0 }
    if (chemin.endsWith('/syntheses-campagnes')) return synthesesSansCampagne()
    if (chemin.startsWith('budget/exercices/')) return exercice2027({ capacite: false, modifiable: true })
    return []
  })
  const ecrire = vi.fn(async (chemin: string, _methode: string, corps?: unknown) => {
    ecritures.push({ chemin, corps })
    if (opts.refus) throw Object.assign(new Error('refus'), { data: { erreur: opts.refus } })
    liste = [NOUVEAU, ...liste]
    return NOUVEAU
  })
  const navigateTo = vi.fn(async () => undefined)
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  vi.stubGlobal('useRoute', () => ({ query: {} }))
  vi.stubGlobal('navigateTo', navigateTo)
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => []), charger: async () => undefined, active: (e: string) => e !== 'budget' || opts.budgetActif !== false }))
  vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle: (c: string) => LIBELLES_PORTEFEUILLES[c] ?? c }))
  vi.stubGlobal('useState', (_cle: string, init: () => unknown) => ref(init()))
  return { lire, ecritures }
}
const monterPage = async () => {
  const w = mount(PageBudget, { global, attachTo: document.body })
  await flushPromises()
  return w
}
const remplirEtEnvoyer = async (valeurs: { annee?: string; titre: string; mois?: string }) => {
  const saisir = (id: string, v: string): void => {
    const champ = document.querySelector(id) as HTMLInputElement
    champ.value = v
    champ.dispatchEvent(new Event(champ.tagName === 'SELECT' ? 'change' : 'input'))
  }
  if (valeurs.annee !== undefined) saisir('#f-annee', valeurs.annee)
  saisir('#f-titre', valeurs.titre)
  if (valeurs.mois !== undefined) saisir('#f-debutMois', valeurs.mois)
  ;(document.querySelector('dialog button[type="submit"]') as HTMLButtonElement).click()
  await flushPromises()
}

describe('Ouvrir un exercice (page Budget)', () => {
  beforeEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

  it('état vide : le serveur annonce peutCreer, le bouton apparaît et le texte ne renvoie plus à l\'API', async () => {
    installerApi({ exercices: [], peutCreer: true })
    const w = await monterPage()
    expect(w.get('[data-testid="ouvrir-exercice"]').text()).toBe('Ouvrir un exercice')
    expect(w.text()).not.toContain('API')
    w.unmount()
  })

  it('état vide sans droit : pas de bouton, le texte demande à l\'architecte ou au décideur', async () => {
    installerApi({ exercices: [], peutCreer: false })
    const w = await monterPage()
    expect(w.find('[data-testid="ouvrir-exercice"]').exists()).toBe(false)
    expect(w.text()).toContain('Demandez à l\'architecte ou au décideur')
    w.unmount()
  })

  it('en-tête : le bouton apparaît quand un exercice existe et que le serveur l\'annonce, pas sinon', async () => {
    installerApi({ peutCreer: true })
    const avec = await monterPage()
    expect(avec.find('.tete [data-testid="ouvrir-exercice"]').exists()).toBe(true)
    avec.unmount()
    vi.unstubAllGlobals()
    installerApi({ peutCreer: false })
    const sans = await monterPage()
    expect(sans.find('[data-testid="ouvrir-exercice"]').exists()).toBe(false)
    sans.unmount()
  })

  it('extension Budget inactive : rien n\'apparaît', async () => {
    const { lire } = installerApi({ peutCreer: true, budgetActif: false })
    const w = await monterPage()
    expect(w.find('[data-testid="ouvrir-exercice"]').exists()).toBe(false)
    expect(lire).not.toHaveBeenCalledWith('budget/exercices')
    w.unmount()
  })

  it('création : année proposée = suivante, commande creerExercice, puis la page se recharge sur le nouvel exercice', async () => {
    const { ecritures, lire } = installerApi({ peutCreer: true })
    const w = await monterPage()
    await w.get('[data-testid="ouvrir-exercice"]').trigger('click')
    // Depuis le menu « … » le geste demande d'abord confirmation (C6).
    expect(w.find('[data-testid="confirmer-ouvrir-exercice"]').exists()).toBe(true)
    await w.get('[data-testid="continuer-ouvrir-exercice"]').trigger('click')
    await flushPromises()
    expect((document.querySelector('#f-annee') as HTMLInputElement).value).toBe('2028')
    await remplirEtEnvoyer({ titre: 'Budget 2028', mois: '4' })
    expect(ecritures).toEqual([{ chemin: 'commandes/creerExercice', corps: { annee: 2028, titre: 'Budget 2028', debutMois: 4 } }])
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2028')
    expect(document.querySelector('dialog')).toBeNull()
    w.unmount()
  })

  it('le mois de début est facultatif : absent du corps (le serveur prend janvier)', async () => {
    const { ecritures } = installerApi({ exercices: [], peutCreer: true })
    const w = await monterPage()
    await w.get('[data-testid="ouvrir-exercice"]').trigger('click')
    await flushPromises()
    await remplirEtEnvoyer({ titre: 'Budget 2028', annee: '2028' })
    expect(ecritures[0]?.corps).toEqual({ annee: 2028, titre: 'Budget 2028' })
    w.unmount()
  })

  it('exercice déjà existant : message traduit dans le dialogue, rien n\'est rechargé', async () => {
    const { lire } = installerApi({ peutCreer: true, refus: { code: 'objet_deja_existant' } })
    const w = await monterPage()
    const lecturesAvant = lire.mock.calls.length
    await w.get('[data-testid="ouvrir-exercice"]').trigger('click')
    await w.get('[data-testid="continuer-ouvrir-exercice"]').trigger('click')
    await flushPromises()
    await remplirEtEnvoyer({ titre: 'Doublon', annee: '2027' })
    expect(document.querySelector('dialog')?.textContent).toContain('Un exercice existe déjà pour cette année.')
    expect(lire.mock.calls.length).toBe(lecturesAvant)
    w.unmount()
  })
})

describe('utils : actionOuvrirExercice', () => {
  it('l\'année proposée suit le dernier exercice, sinon l\'année de l\'horloge + 1', () => {
    expect(anneeSuivante([RESUME_EXERCICE, NOUVEAU], new Date('2026-12-05'))).toBe(2029)
    expect(anneeSuivante([], new Date('2026-12-05'))).toBe(2027)
  })
  it('l\'année de l\'horloge se lit en UTC, pas en heure locale', () => {
    expect(anneeSuivante([], new Date('2026-12-31T23:30:00Z'))).toBe(2027)
    expect(anneeSuivante([], new Date('2027-01-01T00:30:00Z'))).toBe(2028)
  })
  it('le corps porte l\'année et le mois en nombres', () => {
    const { corps, erreurs } = construireCorps(actionOuvrirExercice(2028), { annee: '2028', titre: ' Budget ', debutMois: '7' })
    expect(erreurs).toEqual([])
    expect(corps).toEqual({ annee: 2028, titre: 'Budget', debutMois: 7 })
  })
})
