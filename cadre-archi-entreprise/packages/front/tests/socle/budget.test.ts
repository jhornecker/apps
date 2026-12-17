import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ChargesInitiative from '~/components/budget/ChargesInitiative.vue'
import EnteteBudgetInitiative from '~/components/budget/EnteteBudgetInitiative.vue'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import ParametresExercice from '~/components/budget/ParametresExercice.vue'
import PhasageInitiative from '~/components/budget/PhasageInitiative.vue'
import RunInitiative from '~/components/budget/RunInitiative.vue'
import Cartouche from '~/components/socle/Cartouche.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { creerI18n } from '~/i18n/options'
import PageBudget from '~/pages/budget.vue'
import { formaterK, formaterMontant, formaterMontantK, formaterNombre, trimestresDemarrage, type Formateur } from '~/utils/budget'
import { fixerMode } from '../cookies'
import { exercice2027, FICHE_INI, LIBELLES_PORTEFEUILLES, montantsIni012, RESUME_EXERCICE, synthesesSansCampagne } from './budget-fixtures'
import { lireTrimestre } from '~/utils/trimestres'

const i18n = creerI18n()
const monter = (composant: object, props: object) => mount(composant, { props, global: { plugins: [i18n] } })
const sansEspaceInsecable = (s: string): string => s.replace(new RegExp('[\\u00a0\\u202f]', 'g'), ' ')
const texte = (w: { html: () => string }): string => sansEspaceInsecable(w.html().replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;|&#8239;/g, ' ')).replace(/\s+/g, ' ').trim()
const formateur: Formateur = { n: (v, f) => i18n.global.n(v, f), t: (c, p) => i18n.global.t(c, p ?? {}) }

describe('utils budget : formats par vue-i18n et conversions, aucune règle de gestion', () => {
  it('montants lisibles : M€ dès un million, k€ dès mille, € en dessous, unités de la locale', () => {
    expect(sansEspaceInsecable(formaterMontant(2_210_000, formateur))).toBe('2,21 M€')
    expect(sansEspaceInsecable(formaterMontant(7_200_000, formateur))).toBe('7,2 M€')
    expect(sansEspaceInsecable(formaterMontant(895_000, formateur))).toBe('895 k€')
    expect(sansEspaceInsecable(formaterMontant(850, formateur))).toBe('850 €')
    expect(sansEspaceInsecable(formaterMontant(-240_000, formateur))).toBe('-240 k€')
  })
  it('k€ seul pour les tableaux (séparateur de milliers), avec unité à la demande, décimales bornées', () => {
    expect(sansEspaceInsecable(formaterK(1_250_000, formateur))).toBe('1 250')
    expect(sansEspaceInsecable(formaterMontantK(1_250_000, formateur))).toBe('1 250 k€')
    expect(formaterNombre(4.456, formateur, 1)).toBe('4,5')
    expect(formaterNombre(4.456, formateur)).toBe('4,46')
    expect(formaterNombre(4.6, formateur, 0)).toBe('5')
  })
  it('trimestres : lecture, trimestres proposés au démarrage, corps de saisie', () => {
    expect(lireTrimestre('2027-T3')).toEqual({ annee: 2027, rang: 3 })
    expect(lireTrimestre('2027')).toBeUndefined()
    expect(trimestresDemarrage(2027)).toHaveLength(16)
    expect(trimestresDemarrage(2027)[0]).toBe('2026-T1')
  })
})

describe('Cartouche : l\'unité est séparée de la valeur', () => {
  it('« 22 ETP », pas « 22ETP »', () => {
    const w = monter(Cartouche, { etiquette: 'x', chiffres: [{ cle: 'capacite', libelle: 'Capacité', valeur: '22', unite: 'ETP' }] })
    expect(w.get('dd').text()).toBe('22 ETP')
  })
})

/** Les paramètres de l'exercice se saisissent en mode édition : ces tests le règlent (le mode lecture a ses propres tests, `mode-edition.test.ts`). */
const monterExercice = (avecCapacite: boolean, modifiable: boolean) => {
  fixerMode('edition')
  // Le signal « équipes » des enveloppes lit le serveur : ici, aucune équipe, donc aucune pastille.
  vi.stubGlobal('useApi', () => ({ lire: vi.fn().mockResolvedValue({ trimestre: '2027-T1', portefeuilles: [], horsTrimestre: [] }), ecrire: vi.fn() }))
  return monter(ParametresExercice, { lecture: exercice2027({ capacite: avecCapacite, modifiable }), modifiable, libelle: (c: string) => LIBELLES_PORTEFEUILLES[c] ?? c, avecCapacite })
}

describe('Paramètres de l\'exercice (maquette 30)', () => {
  it('cartouche conforme au seed : 7,2 M€, 4,1 M€, 895 k€, 2,21 M€ et 22 ETP', () => {
    const w = monterExercice(true, false)
    const dd = (cle: string): string => texte(w.get(`[data-chiffre="${cle}"] dd`))
    expect(dd('enveloppe')).toBe('7,2 M€')
    expect(dd('charges')).toBe('4,1 M€')
    expect(dd('reliquats')).toBe('895 k€')
    expect(dd('disponible')).toBe('2,21 M€')
    expect(dd('capacite')).toBe('22 ETP')
    expect(texte(w.get('[data-chiffre="charges"] .precision'))).toBe('structure 1,5 M€ · run existant 2,6 M€')
  })
  it('extension Capacité inactive : aucun chiffre ni colonne en ETP', () => {
    const sans = monterExercice(false, false)
    const avec = monterExercice(true, false)
    expect(sans.findComponent(Cartouche).text()).not.toMatch(/ETP/)
    expect(avec.findComponent(Cartouche).text()).toMatch(/ETP/)
    expect(sans.text()).not.toContain(i18n.global.t('budget.param.capacite_titre'))
    expect(avec.text()).toContain(i18n.global.t('budget.param.capacite_titre'))
  })
  it('lecture seule : aucun champ éditable ; modifiable : les champs de saisie sont proposés', () => {
    expect(monterExercice(false, false).findAll('input').length).toBe(0)
    expect(monterExercice(false, true).findAll('input').length).toBeGreaterThan(0)
  })
  it('les tableaux sont des `Tableau` du socle, aucune table écrite à la main', () => {
    expect(monterExercice(true, true).findAll('.tableau').length).toBe(3)
  })
  it('enveloppes par portefeuille : niveau annoncé par le serveur, barre grise de la réserve pour Socle, réserve 305', () => {
    const w = monterExercice(true, false)
    const ligne = (code: string) => w.findAll('tr').find((r) => r.text().includes(LIBELLES_PORTEFEUILLES[code] ?? code) && r.find('.barre').exists())
    expect(texte(ligne('digital') as never)).toContain('+280 k€ au-delà')
    expect(ligne('digital')?.get('.barre i').classes()).toContain('niveau-depasse')
    expect(ligne('finance')?.get('.barre i').classes()).toContain('niveau-ok')
    expect(ligne('data')?.get('.barre i').classes()).toContain('niveau-attention')
    expect(ligne('socle')?.get('.barre i').classes()).toContain('niveau-reserve')
    expect(texte(ligne('socle') as never)).toContain('79 % de la réserve')
    expect(w.get('[data-testid="reserve"]').text()).toBe('305 k€')
  })
  it('une enveloppe non fixée montre « — » (locale) et un « + » ; une fixée montre le stylo, la fenêtre s\'ouvre avec le voyant', async () => {
    const w = monterExercice(true, true)
    const socle = w.findAll('tr').find((r) => r.text().includes('Socle') && r.find('[aria-label^="Fixer l\'enveloppe"]').exists())
    expect(socle?.text()).toContain(i18n.global.t('socle.cellule.vide'))
    const digital = w.findAll('tr').find((r) => r.text().includes('Digital') && r.find('[aria-label^="Modifier l\'enveloppe"]').exists())
    await digital?.get('[aria-label^="Modifier l\'enveloppe"]').trigger('click')
    await flushPromises()
    expect(w.find('[data-testid="voyant-enveloppe"]').exists()).toBe(true)
  })
  it('fonctions transverses : l\'état oui/non est une pastille éditable, « dépasse » pour DevOps', async () => {
    const w = monterExercice(true, true)
    const devops = w.get('[data-fonction="devops"]').element.closest('tr') as HTMLElement
    expect(devops.textContent).toContain('dépasse')
    const declencheur = devops.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement
    expect(declencheur).not.toBeNull()
    declencheur.click()
    await flushPromises()
    const non = [...devops.querySelectorAll('[role="menuitem"]')].find((b) => b.innerHTML.includes('libelle="non"')) as HTMLButtonElement
    non.click()
    const emis = w.findComponent({ name: 'FonctionsTransverses' }).emitted('saisir')
    expect(emis?.[0]).toEqual(['definirFonctionTransverse', { code: 'devops', active: false }])
  })
  it('lecture seule : les pastilles oui/non n\'ouvrent aucun menu', () => {
    const w = monterExercice(true, false)
    expect(w.findAll('button[aria-haspopup="menu"]').length).toBe(0)
  })
})

describe('ChampSaisie', () => {
  it('lecture seule : la valeur seule, avec séparateur de milliers ; modifiable : un champ qui valide à la sortie', async () => {
    const lecture = monter(ChampSaisie, { modelValue: 7200, modifiable: false, etiquette: 'Enveloppe' })
    expect(lecture.find('input').exists()).toBe(false)
    expect(texte(lecture)).toBe('7 200')
    const edition = monter(ChampSaisie, { modelValue: 7200, modifiable: true, etiquette: 'Enveloppe', effacable: true })
    const champ = edition.get('input')
    expect(sansEspaceInsecable((champ.element as HTMLInputElement).value)).toBe('7 200')
    await champ.setValue('15,5')
    await champ.trigger('blur')
    await champ.setValue('7 800')
    await champ.trigger('blur')
    await champ.setValue('')
    await champ.trigger('blur')
    expect(edition.emitted('valider')).toEqual([[15.5], [7800], [null]])
  })
  it('un champ non modifié n\'annonce rien', async () => {
    const edition = monter(ChampSaisie, { modelValue: 7200, modifiable: true, etiquette: 'Enveloppe' })
    await edition.get('input').trigger('blur')
    expect(edition.emitted('valider')).toBeUndefined()
  })
})

describe('Onglet Budget de l\'initiative (maquette 31) : composants', () => {
  const lecture = montantsIni012()
  it('phasage : huit trimestres annoncés par le serveur, run hors exercice, total de l\'exercice', () => {
    const w = monter(PhasageInitiative, { montants: lecture.montants, complements: lecture.complements, annee: 2027 })
    expect(w.findAll('[data-trimestre]')).toHaveLength(8)
    expect(texte(w.get('[data-trimestre="2028-T3"]'))).toBe('T3 2028 run 11')
    expect(texte(w.get('[data-trimestre="2027-T3"]'))).toBe('T3 2027 166')
    expect(texte(w)).toContain('166 k€ par trimestre')
    expect(texte(w.get('[data-testid="total-exercice"]'))).toBe('332')
  })
  it('phasage : sans chiffrage, un message plutôt qu\'un tableau vide', () => {
    const w = monter(PhasageInitiative, { montants: { ...lecture.montants, chiffree: false }, complements: lecture.complements, annee: 2027 })
    expect(w.findAll('[data-trimestre]')).toHaveLength(0)
    expect(w.find('dl').exists()).toBe(false)
  })
  const monterCharges = (modifiable: boolean) => monter(ChargesInitiative, { montants: lecture.montants, complements: lecture.complements, annee: 2027, libelle: 'Digital', modifiable })
  it('charge interne : « 480 + 24 = 504 k€ », 720 j/h, 360 j/h sur l\'exercice, 180 j/h · 3,6 ETP par trimestre', () => {
    const w = monterCharges(false)
    expect(texte(w.get('[data-testid="charge-euros"]'))).toBe('480 + 24 = 504 k€')
    expect(texte(w)).toContain('720 j/h au total')
    expect(texte(w.get('[data-testid="charge-exercice"]'))).toBe('360 j/h')
    expect(texte(w.get('[data-testid="charge-trimestre"]'))).toBe('180 j/h · 3,6 ETP')
  })
  it('UX-E34 : l\'aide de la charge interne nomme l\'origine du TJ quand il vient de l\'équipe', () => {
    expect(texte(monterCharges(false).get('small.aide'))).toBe('ce que l\'initiative consomme de la capacité Digital (TJ 700 €, 50 j par trimestre)')
    const w = monter(ChargesInitiative, { montants: lecture.montants, complements: { ...lecture.complements, tj: 500, tjOrigine: 'equipe' }, annee: 2027, libelle: 'Digital', modifiable: false })
    expect(texte(w.get('small.aide'))).toBe('ce que l\'initiative consomme de la capacité Digital (TJ 500 € propre à son équipe, 50 j par trimestre)')
  })
  it('charge transverse : une ligne architecture, une ligne sécurité surchargée, « DevOps · Production · Data · PMO » regroupés, total 25 %', () => {
    const w = monterCharges(false)
    const lignes = w.findAll('tbody tr').map((r) => texte(r))
    expect(lignes).toEqual(['Architecture 5 33 47', 'Sécurité 5 33 47', 'DevOps · Production · Data · PMO 15 100 143', 'Total 25 166 237'])
    expect(w.find('input').exists()).toBe(false)
  })
  it('charge transverse modifiable : on détaille par fonction, vider un % rétablit celui de l\'exercice', async () => {
    const w = monterCharges(true)
    // Les lignes seules sont éditables ; le groupe se détaille d'abord.
    expect(w.findAllComponents(ChampSaisie)).toHaveLength(2)
    await w.get('button.lien').trigger('click')
    expect(w.findAll('tbody tr')).toHaveLength(7)
    const champs = w.findAllComponents(ChampSaisie)
    expect(champs).toHaveLength(6)
    champs[1]?.vm.$emit('valider', null)
    expect(w.emitted('surcharger')?.[0]).toEqual(['securite', null])
  })
  it('run nouveau : sans run, un seul champ ; un run affiche début et nature', () => {
    const sans = monter(RunInitiative, { run: null, modifiable: true })
    expect(sans.findAllComponents(ChampSaisie)).toHaveLength(1)
    const avec = monter(RunInitiative, { run: { annuel: 120_000, debut: 'livraison', nature: 'licences' }, modifiable: false })
    expect(avec.text()).toContain('120')
    expect(avec.find('button').exists()).toBe(false)
  })
  it('run nouveau : saisir un montant sans run annonce un run complet en euros ; vider retire le run', () => {
    const w = monter(RunInitiative, { run: null, modifiable: true })
    const champ = w.getComponent(ChampSaisie)
    champ.vm.$emit('valider', 30_000)
    champ.vm.$emit('valider', null)
    expect(w.emitted('changer')?.[0]).toEqual([{ debut: 'livraison', nature: 'autre', annuel: 30_000 }])
    expect(w.emitted('changer')?.[1]).toEqual([null])
  })
})

/** API fictive : lectures d'un exercice 2027 et d'INI-012 conformes au seed, écritures enregistrées. */
const installerApi = (opts: { mode?: 'lecture' | 'edition'; capacite?: boolean; budgetActif?: boolean; modifiable?: boolean; droits?: { chiffrer: boolean; statuer: boolean }; chiffree?: boolean; atterrissage?: Record<string, unknown>; exercices?: readonly (typeof RESUME_EXERCICE)[]; parDefaut?: string; query?: Record<string, string> } = {}) => {
  const capacite = opts.capacite ?? true
  fixerMode(opts.mode ?? 'edition')
  const lire = vi.fn(async (chemin: string): Promise<unknown> => {
    if (chemin === 'budget/exercices') return { exercices: opts.exercices ?? [RESUME_EXERCICE], peutCreer: false, campagneParDefaut: opts.parDefaut ?? RESUME_EXERCICE.id }
    if (chemin.endsWith('/syntheses-campagnes')) return synthesesSansCampagne()
    if (chemin.startsWith('budget/exercices/')) return exercice2027({ capacite, modifiable: opts.modifiable ?? true })
    // Ajustement du coût (F20) : sa lecture échoue ici, la carte ne s'affiche pas (testé dans fiche-arbitrage.test.ts).
    if (chemin.includes('/fiche-arbitrage')) throw new Error('hors sujet')
    if (chemin.startsWith('budget/initiatives/')) {
      const l = montantsIni012({ capacite, ...(opts.droits ? { droits: opts.droits } : {}) })
      const avecAtt = opts.atterrissage === undefined ? l : { ...l, complements: { ...l.complements, atterrissage: opts.atterrissage } }
      return opts.chiffree === false ? { ...avecAtt, montants: { ...avecAtt.montants, chiffree: false } } : avecAtt
    }
    if (chemin.startsWith('objets/')) return FICHE_INI
    return []
  })
  const ecrire = vi.fn(async () => ({}))
  const navigateTo = vi.fn(async () => undefined)
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  vi.stubGlobal('useRoute', () => ({ query: opts.query ?? {} }))
  vi.stubGlobal('navigateTo', navigateTo)
  vi.stubGlobal('useExtensions', () => ({
    actives: computed(() => []), charger: async () => undefined, active: (e: string) => (e === 'budget' ? opts.budgetActif !== false : e === 'capacite' && capacite),
  }))
  vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle: (c: string) => LIBELLES_PORTEFEUILLES[c] ?? c }))
  vi.stubGlobal('useState', (_cle: string, init: () => unknown) => ref(init()))
  return { lire, ecrire, navigateTo }
}
const monterAvecApi = async (composant: object, props: object = {}) => {
  const w = mount(composant, { props, global: { plugins: [i18n], stubs: { Onglets: false } } })
  await flushPromises()
  return w
}

/** La page s'ouvre sur « Exercice et campagnes » (F16) : les paramètres sont sur leur onglet. */
const allerParametres = async (w: Awaited<ReturnType<typeof monterAvecApi>>) => {
  await w.findAll('[role="tab"]').find((x) => x.text() === i18n.global.t('budget.onglet.parametres'))?.trigger('click')
  await flushPromises()
  return w
}

describe('Page Budget (pages/budget.vue) avec les chiffres du seed', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('affiche l\'exercice : 7,2 M€, 4,1 M€, 895 k€, 2,21 M€, réserve 305, 22 ETP, champs « 7 200 000 »', async () => {
    const { lire } = installerApi()
    const w = await allerParametres(await monterAvecApi(PageBudget))
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027')
    const cartouche = texte(w.getComponent(Cartouche))
    for (const attendu of ['7,2 M€', '4,1 M€', '895 k€', '2,21 M€', '22 ETP']) expect(cartouche).toContain(attendu)
    expect(w.get('[data-testid="reserve"]').text()).toBe('305 k€')
    expect(texte(w.get('[data-testid="reliquats-aide"]') )).toContain('2 initiatives')
    const valeurs = w.findAll('input').map((i) => sansEspaceInsecable((i.element as HTMLInputElement).value))
    expect(valeurs).toContain('7 200')
    expect(valeurs).toContain('1 500')
    expect(valeurs).toContain('2 600')
  })

  const EXERCICE_2028 = { ...RESUME_EXERCICE, id: 'EXE-2028', titre: 'Budget 2028', annee: 2028 }
  it('sans exercice dans l\'URL : l\'exercice que le serveur désigne (campagneParDefaut), inscrit dans l\'URL ; sélecteur visible avec deux exercices', async () => {
    const { lire, navigateTo } = installerApi({ exercices: [EXERCICE_2028, RESUME_EXERCICE], parDefaut: 'EXE-2027' })
    const w = await monterAvecApi(PageBudget)
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2027')
    expect(lire).not.toHaveBeenCalledWith('budget/exercices/EXE-2028')
    expect(navigateTo).toHaveBeenCalledWith({ path: '/budget', query: { exercice: 'EXE-2027' } }, { replace: true })
    expect(w.get('[data-testid="selecteur-exercice"]').element).toHaveProperty('value', 'EXE-2027')
  })
  it('choisir un exercice le met dans l\'URL (entrée d\'historique) et recharge la page ; un seul exercice : pas de sélecteur', async () => {
    const { lire, navigateTo } = installerApi({ exercices: [RESUME_EXERCICE, EXERCICE_2028], parDefaut: 'EXE-2027', query: { exercice: 'EXE-2027' } })
    const w = await monterAvecApi(PageBudget)
    await w.get('[data-testid="selecteur-exercice"]').setValue('EXE-2028')
    await flushPromises()
    expect(navigateTo).toHaveBeenLastCalledWith({ path: '/budget', query: { exercice: 'EXE-2028' } }, { replace: false })
    expect(lire).toHaveBeenCalledWith('budget/exercices/EXE-2028')
    installerApi()
    expect((await monterAvecApi(PageBudget)).find('[data-testid="selecteur-exercice"]').exists()).toBe(false)
  })

  it('exercice ouvert et rôle autorisé (annoncé par le serveur) : saisie possible ; sinon aucun champ', async () => {
    installerApi({ modifiable: false })
    const w = await allerParametres(await monterAvecApi(PageBudget))
    expect(w.findAll('input')).toHaveLength(0)
  })

  it('extension Budget inactive : la page est redirigée vers le Flash, rien n\'est lu ni affiché', async () => {
    const { lire, navigateTo } = installerApi({ budgetActif: false })
    const w = await monterAvecApi(PageBudget)
    expect(navigateTo).toHaveBeenCalledWith('/flash')
    expect(lire).not.toHaveBeenCalledWith('budget/exercices')
    expect(w.find('.budget').exists()).toBe(false)
  })

  it('une saisie : commande avec l\'empreinte de la lecture, puis relecture de l\'exercice', async () => {
    const { lire, ecrire } = installerApi()
    const w = await allerParametres(await monterAvecApi(PageBudget))
    const lecturesAvant = lire.mock.calls.filter(([c]) => c === 'budget/exercices/EXE-2027').length
    const champ = w.findAll('input').find((i) => i.attributes('aria-label')?.startsWith(i18n.global.t('budget.param.enveloppe_globale')))
    expect(champ).toBeDefined()
    await champ?.setValue('7 500')
    await champ?.trigger('blur')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/definirParametresExercice', 'POST', { id: 'EXE-2027', empreinte: 'emp-exe', enveloppe: 7_500_000 })
    expect(lire.mock.calls.filter(([c]) => c === 'budget/exercices/EXE-2027').length).toBe(lecturesAvant + 1)
  })
})

describe('Fiche initiative : en-tête et onglet Budget avec les chiffres du seed (INI-012, 664 k€)', () => {
  beforeEach(() => vi.unstubAllGlobals())

  it('l\'en-tête porte quatre tuiles : 664 k€, 332 k€ (report en précision), 45 k€/an, 3,6 ETP', async () => {
    installerApi()
    const w = await monterAvecApi(EnteteBudgetInitiative, { id: 'INI-012', objet: FICHE_INI.objet })
    const dd = (cle: string): string => texte(w.get(`[data-chiffre="${cle}"] dd`))
    expect(dd('cout')).toBe('664 k€')
    expect(dd('part')).toBe('332 k€')
    expect(w.find('[data-chiffre="report"]').exists()).toBe(false)
    expect(dd('run')).toBe('45 k€/an')
    expect(dd('run')).not.toContain('k€k€')
    expect(dd('charge')).toBe('3,6 ETP')
    expect(texte(w.get('[data-chiffre="part"] .precision'))).toBe('T3 2027 → T4 2027 · build · report 2028 : 332 k€')
    expect(texte(w.get('[data-chiffre="run"] .precision'))).toBe('licences dès T3 2028 · 0 € sur 2027')
    expect(texte(w.get('[data-chiffre="cout"] .precision'))).toBe('4 sous-enveloppes + accompagnement · alloué 664 k€')
  })

  it('une modulation au-dessus du budget : part projetée, prévu en précision, ligne rouge de dépassement sous le demandé', async () => {
    installerApi({ atterrissage: { enDepassement: true, ecart: 200_000, atterrissage: 864_000, projeteExercice: 532_000 } })
    const w = await monterAvecApi(EnteteBudgetInitiative, { id: 'INI-012', objet: FICHE_INI.objet })
    expect(texte(w.get('[data-chiffre="part"] dt'))).toBe('Part 2027 projetée')
    expect(texte(w.get('[data-chiffre="part"] dd'))).toBe('532 k€')
    expect(texte(w.get('[data-chiffre="part"] .precision'))).toBe('prévu au budget 332 k€')
    expect(texte(w.get('[data-chiffre="part"] .alerte'))).toBe('200 k€ au-dessus du prévu')
    expect(texte(w.get('[data-chiffre="cout"] .alerte'))).toBe('Dépassement projeté 200 k€ · atterrissage 864 k€')
  })

  it('sans modulation ni dépassement : ni part projetée ni ligne rouge', async () => {
    installerApi({ atterrissage: { enDepassement: false, ecart: 0, atterrissage: 664_000, projeteExercice: 332_000 } })
    const w = await monterAvecApi(EnteteBudgetInitiative, { id: 'INI-012', objet: FICHE_INI.objet })
    expect(texte(w.get('[data-chiffre="part"] dt'))).toBe('Part 2027')
    expect(w.find('.alerte').exists()).toBe(false)
  })

  it('sans exercice demandé, le chiffrage s\'ouvre sur l\'exercice désigné par le serveur (campagneParDefaut)', async () => {
    const { lire } = installerApi({ exercices: [{ ...RESUME_EXERCICE, id: 'EXE-2028', titre: 'Budget 2028', annee: 2028 }, RESUME_EXERCICE], parDefaut: 'EXE-2027' })
    await monterAvecApi(EnteteBudgetInitiative, { id: 'INI-012', objet: FICHE_INI.objet })
    expect(lire).toHaveBeenCalledWith('budget/initiatives/INI-012/montants?exercice=EXE-2027')
    expect(lire).not.toHaveBeenCalledWith('budget/initiatives/INI-012/montants?exercice=EXE-2028')
  })

  it('un exercice demandé inconnu (lien périmé) : repli sur l\'exercice du serveur, pas d\'en-tête vide', async () => {
    const { lire } = installerApi()
    const w = await monterAvecApi(EnteteBudgetInitiative, { id: 'INI-012', objet: FICHE_INI.objet, exerciceId: 'EXE-1999' })
    expect(lire).toHaveBeenCalledWith('budget/initiatives/INI-012/montants?exercice=EXE-2027')
    expect(w.find('[data-testid="entete-budget"]').exists()).toBe(true)
  })
  it('l\'exercice demandé (celui de la page Arbitrage) est celui du cartouche', async () => {
    const { lire } = installerApi({ exercices: [RESUME_EXERCICE, { ...RESUME_EXERCICE, id: 'EXE-2028', titre: 'Budget 2028', annee: 2028 }], parDefaut: 'EXE-2027' })
    await monterAvecApi(EnteteBudgetInitiative, { id: 'INI-012', objet: FICHE_INI.objet, exerciceId: 'EXE-2028' })
    expect(lire).toHaveBeenCalledWith('budget/initiatives/INI-012/montants?exercice=EXE-2028')
  })

  it('sans l\'extension Capacité, la charge se lit en j/h', async () => {
    installerApi({ capacite: false })
    const w = await monterAvecApi(EnteteBudgetInitiative, { id: 'INI-012', objet: FICHE_INI.objet })
    expect(texte(w.get('[data-chiffre="charge"] dd'))).toBe('360 j/h')
  })

  it('une initiative non chiffrée n\'a pas d\'en-tête budget', async () => {
    installerApi({ chiffree: false })
    const w = await monterAvecApi(EnteteBudgetInitiative, { id: 'INI-012', objet: FICHE_INI.objet })
    expect(w.find('[data-testid="entete-budget"]').exists()).toBe(false)
  })

  it('l\'onglet n\'a plus de cartouche : coût total 664, ligne d\'accompagnement 24, phasage et charges', async () => {
    installerApi()
    const w = await monterAvecApi(OngletBudget, { id: 'INI-012' })
    expect(w.findComponent(Cartouche).exists()).toBe(false)
    // Tableau des sous-enveloppes (F20, RV6) : lignes et colonnes du serveur ; sans part antérieure, la colonne « années précédentes » n'existe pas (Q3).
    const tableau = w.get('[data-testid="tableau-sous-enveloppes"]')
    expect(tableau.findAll('th[scope="col"]').map((c) => texte(c))).toEqual(['Ligne', 'Total', 'dont 2027', 'dont années suivantes (report)'])
    const ligne = (n: number): string => texte(tableau.findAll('tbody tr')[n] ?? tableau)
    expect([ligne(0), ligne(1), ligne(2)]).toEqual(['Capex 624 312 312', 'Opex 40 20 20', 'Total par nature 664 332 332'])
    expect([ligne(3), ligne(4), ligne(5), ligne(6)]).toEqual(['Interne 504 252 252', 'Externe 160 80 80', 'Total par réalisation 664 332 332', 'dont accompagnement (15 % de l\'externe) 24 12 12'])
    expect(texte(w.get('[data-testid="charge-transverse-note"]'))).toContain('664 k€')
    expect(w.findAll('[data-trimestre]')).toHaveLength(8)
    expect(texte(w.get('[data-testid="charge-euros"]'))).toBe('480 + 24 = 504 k€')
    expect(w.findAll('tbody tr').length).toBeGreaterThan(5)
    expect(w.find('[data-testid="initiative-sans-budget"]').exists()).toBe(false)
  })

  it('droits annoncés par le serveur : sans eux, aucun champ de saisie', async () => {
    installerApi({ droits: { chiffrer: false, statuer: false } })
    const w = await monterAvecApi(OngletBudget, { id: 'INI-012' })
    expect(w.findAll('input')).toHaveLength(0)
    const avec = installerApi()
    const w2 = await monterAvecApi(OngletBudget, { id: 'INI-012' })
    expect(avec.lire).toHaveBeenCalled()
    expect(w2.findAll('input').length).toBeGreaterThan(0)
  })

  it('mise en page : la fiche complète suit la fenêtre (70 rem), seul le tiroir de la fiche d\'arbitrage suit sa propre largeur', async () => {
    installerApi()
    const complete = await monterAvecApi(OngletBudget, { id: 'INI-012' })
    expect(complete.get('.budget-initiative').classes()).not.toContain('en-tiroir')
    const tiroir = await monterAvecApi(OngletBudget, { id: 'INI-012', tiroir: true })
    expect(tiroir.get('.budget-initiative').classes()).toContain('en-tiroir')
    const source = readFileSync(join(import.meta.dirname, '../../app/components/budget/OngletBudget.vue'), 'utf8')
    expect(source).toContain('@media (min-width: 70rem) { .budget-initiative:not(.en-tiroir) .bloc')
    expect(source).toMatch(/\.budget-initiative\.en-tiroir \{ container-type: inline-size; \}/)
  })

  it('la fiche d\'arbitrage peut fermer les saisies (`modifiable` faux, exercice clos) malgré le droit annoncé par le serveur', async () => {
    const { ecrire } = installerApi({ droits: { chiffrer: true, statuer: false } })
    const w = await monterAvecApi(OngletBudget, { id: 'INI-012', modifiable: false })
    expect(w.findAll('input')).toHaveLength(0)
    expect(w.findAll('button[aria-haspopup="menu"]')).toHaveLength(0)
    expect(ecrire).not.toHaveBeenCalled()
  })

  it('une saisie : commande de l\'initiative avec l\'empreinte, relecture de l\'onglet, fiche prévenue', async () => {
    const { lire, ecrire } = installerApi()
    const w = await monterAvecApi(OngletBudget, { id: 'INI-012' })
    const lecturesAvant = lire.mock.calls.filter(([c]) => c.startsWith('budget/initiatives/') && !c.includes('fiche-arbitrage')).length
    const champ = w.findAll('input').find((i) => i.attributes('aria-label')?.startsWith(i18n.global.t('budget.initiative.run_montant')))
    expect(champ).toBeDefined()
    await champ?.setValue('50 000')
    await champ?.trigger('blur')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/definirRunInitiative', 'POST', { id: 'INI-012', empreinte: 'emp-ini', exercice: 'EXE-2027', run: { annuel: 50_000, debut: 'livraison', nature: 'licences' } })
    expect(lire.mock.calls.filter(([c]) => c.startsWith('budget/initiatives/') && !c.includes('fiche-arbitrage')).length).toBe(lecturesAvant + 1)
    expect(w.emitted('change')).toHaveLength(1)
  })
})

describe('Saisie des montants en euros (TECH-E02-F09)', () => {
  it('le champ montre son unité, la dit dans son libellé et envoie la valeur saisie telle quelle, en euros', async () => {
    const w = monter(ChampSaisie, { modelValue: 400_000, etiquette: 'Enveloppe', modifiable: true, unite: '€' })
    const champ = w.get('input')
    expect(champ.attributes('aria-label')).toBe('Enveloppe (€)')
    expect(w.get('.unite').text()).toBe('€')
    await champ.setValue('450 000')
    await champ.trigger('blur')
    expect(w.emitted('valider')?.[0]).toEqual([450_000])
  })
  it('sans unité : ni suffixe ni changement du libellé', () => {
    const w = monter(ChampSaisie, { modelValue: 3, etiquette: 'Durée', modifiable: true })
    expect(w.find('.unite').exists()).toBe(false)
    expect(w.get('input').attributes('aria-label')).toBe('Durée')
  })
})
