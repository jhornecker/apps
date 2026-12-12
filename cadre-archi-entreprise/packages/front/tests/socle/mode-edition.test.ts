import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import ParametresExercice from '~/components/budget/ParametresExercice.vue'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import { useModeEdition } from '~/composables/useModeEdition'
import { creerI18n } from '~/i18n/options'
import { COOKIE_MODE_CAMPAGNE, MODE_PAR_DEFAUT, modeValide } from '~/utils/mode-edition'
import { fixerMode } from '../cookies'
import { exercice2027, FICHE_INI, LIBELLES_PORTEFEUILLES, montantsIni012, RESUME_EXERCICE } from './budget-fixtures'

const i18n = creerI18n()
const monter = (composant: object, props: object = {}) => mount(composant, { props, global: { plugins: [i18n] } })

describe('mode lecture / édition de la campagne (V3-1) : un masque d\'affichage', () => {
  it('cookie `cadre_mode_campagne`, lecture par défaut, valeur hors liste = lecture', () => {
    expect(COOKIE_MODE_CAMPAGNE).toBe('cadre_mode_campagne')
    expect(MODE_PAR_DEFAUT).toBe('lecture')
    expect(modeValide(undefined)).toBe('lecture')
    expect(modeValide('admin')).toBe('lecture')
    expect(modeValide('edition')).toBe('edition')
  })
  it('useModeEdition : défaut lecture, valeur hors liste ignorée, bascule', () => {
    fixerMode('lecture')
    const m = useModeEdition()
    expect(m.mode.value).toBe('lecture')
    expect(m.edition.value).toBe(false)
    m.basculer()
    expect(m.mode.value).toBe('edition')
    expect(m.edition.value).toBe(true)
    m.basculer()
    expect(m.mode.value).toBe('lecture')
    fixerMode('n_importe_quoi')
    expect(useModeEdition().mode.value).toBe('lecture')
  })
  it('l\'état est partagé : la bascule d\'une vue change toutes les autres', () => {
    fixerMode('lecture')
    const a = useModeEdition()
    const b = useModeEdition()
    a.basculer()
    expect(b.edition.value).toBe(true)
  })
  it('BasculeEdition : segmenté « Lecture | ✎ Édition », le mode courant est pressé', async () => {
    fixerMode('lecture')
    const w = monter(BasculeEdition)
    const boutons = w.findAll('button')
    expect(boutons.map((b) => b.text())).toEqual(['Lecture', '✎ Édition'])
    expect(boutons[0]?.attributes('aria-pressed')).toBe('true')
    await boutons[1]?.trigger('click')
    expect(boutons[1]?.attributes('aria-pressed')).toBe('true')
    expect(useModeEdition().edition.value).toBe(true)
  })
})

const monterExercice = (mode: 'lecture' | 'edition', modifiable: boolean) => {
  fixerMode(mode)
  // Signal « équipes » des enveloppes : aucune équipe, donc aucune pastille.
  vi.stubGlobal('useApi', () => ({ lire: vi.fn().mockResolvedValue({ trimestre: '2027-T1', portefeuilles: [], horsTrimestre: [] }), ecrire: vi.fn() }))
  return monter(ParametresExercice, { lecture: exercice2027({ capacite: true, modifiable }), modifiable, libelle: (c: string) => LIBELLES_PORTEFEUILLES[c] ?? c, avecCapacite: true })
}

describe('masque d\'édition des paramètres de l\'exercice', () => {
  it('en lecture, même si le serveur annonce `modifiable` : aucun champ, aucune commande', async () => {
    const w = monterExercice('lecture', true)
    expect(w.findAll('input')).toHaveLength(0)
    expect(w.findAll('button[aria-haspopup="menu"]')).toHaveLength(0)
    expect(w.findAll('button').map((b) => b.text()).join(' ')).not.toContain('Fonction')
    expect(w.findAllComponents({ name: 'FonctionsTransverses' })[0]?.emitted('saisir')).toBeUndefined()
  })
  it('en édition avec le droit : les champs sont proposés et la saisie est émise', async () => {
    const w = monterExercice('edition', true)
    const champ = w.findAll('input').find((i) => i.attributes('aria-label')?.startsWith(i18n.global.t('budget.param.enveloppe_globale')))
    expect(champ).toBeDefined()
    await champ?.setValue('7 500 000')
    await champ?.trigger('blur')
    expect(w.emitted('saisir')?.[0]).toEqual(['definirParametresExercice', { enveloppe: 7_500_000 }])
  })
  it('en édition sans le droit (exercice clos, lecteur) : le mode n\'ajoute aucun droit', () => {
    expect(monterExercice('edition', false).findAll('input')).toHaveLength(0)
  })
  it('basculer en cours de route masque puis montre les champs', async () => {
    const w = monterExercice('lecture', true)
    expect(w.findAll('input')).toHaveLength(0)
    useModeEdition().basculer()
    await flushPromises()
    expect(w.findAll('input').length).toBeGreaterThan(0)
  })
})

const installerApi = (droits = { chiffrer: true, statuer: true }) => {
  const lire = vi.fn(async (chemin: string): Promise<unknown> => {
    if (chemin === 'budget/exercices') return { exercices: [RESUME_EXERCICE], peutCreer: false, campagneParDefaut: RESUME_EXERCICE.id }
    // Ajustement du coût (F20) : hors sujet ici, sa lecture échoue et la carte ne s'affiche pas.
    if (chemin.includes('/fiche-arbitrage')) throw new Error('hors sujet')
    if (chemin.startsWith('budget/initiatives/')) return montantsIni012({ capacite: true, droits })
    if (chemin.startsWith('objets/')) return FICHE_INI
    return []
  })
  const ecrire = vi.fn(async () => ({}))
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle: (c: string) => LIBELLES_PORTEFEUILLES[c] ?? c }))
  vi.stubGlobal('useState', (_cle: string, init: () => unknown) => ref(init()))
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => ['budget']), charger: async () => undefined, active: (e: string) => e === 'budget' }))
  return { lire, ecrire }
}
const monterOnglet = async () => {
  const w = mount(OngletBudget, { props: { id: 'INI-012' }, global: { plugins: [i18n] } })
  await flushPromises()
  return w
}

describe('masque d\'édition de l\'onglet Budget de la fiche initiative (A3-1)', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('en lecture, le serveur annonçant chiffrer et statuer : aucun champ ni menu, bascule compacte au-dessus', async () => {
    fixerMode('lecture')
    const { ecrire } = installerApi()
    const w = await monterOnglet()
    expect(w.findAll('input')).toHaveLength(0)
    expect(w.findAll('button[aria-haspopup="menu"]')).toHaveLength(0)
    expect(w.find('[data-testid="bascule-edition"]').exists()).toBe(true)
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('en édition : les champs reviennent et une saisie envoie sa commande', async () => {
    fixerMode('edition')
    const { ecrire } = installerApi()
    const w = await monterOnglet()
    const champ = w.findAll('input').find((i) => i.attributes('aria-label')?.startsWith(i18n.global.t('budget.initiative.run_montant')))
    expect(champ).toBeDefined()
    await champ?.setValue('50')
    await champ?.trigger('blur')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
  })
  it('en édition sans droit annoncé : aucun champ', async () => {
    fixerMode('edition')
    installerApi({ chiffrer: false, statuer: false })
    const w = await monterOnglet()
    expect(w.findAll('input')).toHaveLength(0)
  })
  it('le bouton de la bascule passe l\'onglet de la lecture à l\'édition', async () => {
    fixerMode('lecture')
    installerApi()
    const w = await monterOnglet()
    await w.get('[data-mode="edition"]').trigger('click')
    await flushPromises()
    expect(w.findAll('input').length).toBeGreaterThan(0)
  })
})
