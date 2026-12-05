import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ArbitragesBudgetaires from '~/components/budget/ArbitragesBudgetaires.vue'
import DialogueActer from '~/components/budget/DialogueActer.vue'
import DialogueRestauration from '~/components/budget/DialogueRestauration.vue'
import HistoriqueExercice from '~/components/budget/HistoriqueExercice.vue'
import SnapshotsExercice from '~/components/budget/SnapshotsExercice.vue'
import { creerI18n } from '~/i18n/options'
import PageBudget from '~/pages/budget.vue'
import type { PrevisualisationActeApi } from '~/utils/budget'
import { fixerMode } from '../cookies'
import { exercice2027, LIBELLES_PORTEFEUILLES, RESUME_EXERCICE } from './budget-fixtures'
import { APERCU_RESTAURATION, ARBITRAGE, ARBITRAGES, COMPARAISON, HISTORIQUE_EXERCICE, LISTE_SNAPSHOTS, PREVISUALISATION_ACTE, SNAP_ACTE, SNAP_OFFICIEL, SNAP_TRAVAIL } from './snapshots-fixtures'

const i18n = creerI18n()
const sansEspace = (s: string): string => s.replace(new RegExp('[\\u00a0\\u202f]', 'g'), ' ')
const texte = (w: { html: () => string }): string => sansEspace(w.html().replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;|&#8239;/g, ' ')).replace(/\s+/g, ' ').trim()
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c
const ReferenceRecherche = { props: ['modelValue'], emits: ['update:modelValue'], template: '<input data-testid="seance" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">' }
const global = { plugins: [i18n], stubs: { ReferenceRecherche, Onglets: false } }

type Appel = { chemin: string; methode: string; corps: unknown }
/** API de test : lectures par chemin, écritures journalisées ; un échec se programme par chemin. */
const installerApi = (opts: { mode?: 'lecture' | 'edition'; liste?: ReturnType<typeof LISTE_SNAPSHOTS>; historique?: typeof HISTORIQUE_EXERCICE; refus?: Record<string, { code: string; [champ: string]: unknown }>; acte?: PrevisualisationActeApi } = {}) => {
  fixerMode(opts.mode ?? 'edition')
  const ecritures: Appel[] = []
  const lectures: string[] = []
  const lire = vi.fn(async (chemin: string): Promise<unknown> => {
    lectures.push(chemin)
    if (chemin === 'budget/exercices') return { exercices: [RESUME_EXERCICE], peutCreer: false }
    if (/\/snapshots$/.test(chemin)) return opts.liste ?? LISTE_SNAPSHOTS()
    if (/\/comparaison$/.test(chemin)) return { snapshot: SNAP_TRAVAIL, comparaison: COMPARAISON }
    if (/\/restauration$/.test(chemin)) return APERCU_RESTAURATION
    if (/\/acte$/.test(chemin)) return opts.acte ?? PREVISUALISATION_ACTE
    if (/\/arbitrages$/.test(chemin)) return ARBITRAGES
    if (/\/historique/.test(chemin)) return opts.historique ?? HISTORIQUE_EXERCICE
    if (chemin.startsWith('budget/exercices/')) return exercice2027({ capacite: true, modifiable: true })
    return []
  })
  const ecrire = vi.fn(async (chemin: string, methode: string, corps?: unknown) => {
    ecritures.push({ chemin, methode, corps })
    const refus = opts.refus?.[chemin]
    if (refus) throw Object.assign(new Error('refus'), { data: { erreur: refus } })
    if (chemin === 'commandes/acterSnapshot') return { id: 'DEC-220', titre: 'Arbitrage — Avant council du 12/01', arbitrageBudgetaire: ARBITRAGE }
    if (chemin === 'commandes/restaurerSnapshot') return { ...APERCU_RESTAURATION, auto: 'CLI-2027-04', ecrits: [] }
    return {}
  })
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
  vi.stubGlobal('useRoute', () => ({ query: {} }))
  vi.stubGlobal('navigateTo', vi.fn(async () => undefined))
  vi.stubGlobal('useExtensions', () => ({ actives: computed(() => []), charger: async () => undefined, active: () => true }))
  vi.stubGlobal('useParametrage', () => ({ charger: async () => undefined, libelle }))
  vi.stubGlobal('useState', (_cle: string, init: () => unknown) => ref(init()))
  return { lire, ecrire, ecritures, lectures }
}
const monterPage = async () => {
  const w = mount(PageBudget, { global, attachTo: document.body })
  await flushPromises()
  return w
}
const choisirOnglet = async (w: Awaited<ReturnType<typeof monterPage>>, libelleOnglet: string) => {
  const b = w.findAll('[role="tab"]').find((x) => x.text() === libelleOnglet)
  expect(b, libelleOnglet).toBeDefined()
  await b?.trigger('click')
  await flushPromises()
}

describe('Snapshots : liste et comparaison (maquette 32)', () => {
  beforeEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

  it('du plus récent au plus ancien, pastilles de travail / auto / acté / officiel, âge et initiatives', async () => {
    installerApi()
    const w = mount(SnapshotsExercice, { props: { liste: LISTE_SNAPSHOTS(), annee: 2027, libelle, edition: true }, global })
    await flushPromises()
    const lignes = w.findAll('[data-snapshot]')
    expect(lignes.map((l) => l.attributes('data-snapshot'))).toEqual(['CLI-2027-03', 'CLI-2027-02', 'CLI-2026-02', 'CLI-2026-01'])
    expect(lignes[0]?.find('[data-testid="pastille-travail"]').exists()).toBe(true)
    expect(texte(lignes[0] as never)).toContain('14 initiatives')
    expect(texte(lignes[0] as never)).toContain('il y a 2 jours')
    expect(lignes[1]?.find('[data-testid="pastille-auto"]').exists()).toBe(true)
    expect(texte(lignes[2] as never)).toContain('acté · DEC-214')
    expect(lignes[3]?.find('[data-testid="pastille-officiel"]').exists()).toBe(true)
    expect(texte(lignes[3] as never)).toContain('enveloppes votées')
    // L'officiel n'est ni restaurable ni actable : seul « Comparer » existe.
    expect(lignes[3]?.find('[data-geste="restaurer"]').exists()).toBe(false)
    expect(lignes[3]?.find('[data-geste="acter"]').exists()).toBe(false)
  })

  it('le dernier snapshot est comparé d\'emblée : écarts en K€ sans unité dans les cellules', async () => {
    const { lectures } = installerApi()
    const w = mount(SnapshotsExercice, { props: { liste: LISTE_SNAPSHOTS(), annee: 2027, libelle, edition: true }, global })
    await flushPromises()
    expect(lectures).toContain('budget/snapshots/CLI-2027-03/comparaison')
    const carte = w.get('[data-testid="comparaison-snapshot"]')
    expect(texte(carte)).toContain('Comparer « Avant council du 12/01 » à la version courante')
    expect(w.findAll('[data-testid="ecart"]').length).toBeGreaterThanOrEqual(5)
    expect(texte(carte)).not.toMatch(/k€\s*k€|K€\s*K€/)
    expect(texte(carte)).toContain('créée après la photo')
  })

  it('« Comparer » sur un autre snapshot relit sa comparaison', async () => {
    const { lectures } = installerApi()
    const w = mount(SnapshotsExercice, { props: { liste: LISTE_SNAPSHOTS(), annee: 2027, libelle, edition: true }, global })
    await flushPromises()
    await w.get('[data-snapshot="CLI-2026-02"] [data-geste="comparer"]').trigger('click')
    await flushPromises()
    expect(lectures).toContain('budget/snapshots/CLI-2026-02/comparaison')
  })

  it('mode lecture : Restaurer et Acter sont grisés (masque d\'affichage), Comparer reste actif', async () => {
    installerApi({ mode: 'lecture' })
    const w = mount(SnapshotsExercice, { props: { liste: LISTE_SNAPSHOTS(), annee: 2027, libelle, edition: false }, global })
    await flushPromises()
    expect(w.get('[data-snapshot="CLI-2027-03"] [data-geste="restaurer"]').attributes('disabled')).toBeDefined()
    expect(w.get('[data-snapshot="CLI-2027-03"] [data-geste="acter"]').attributes('disabled')).toBeDefined()
    expect(w.get('[data-snapshot="CLI-2027-03"] [data-geste="comparer"]').attributes('disabled')).toBeUndefined()
  })
})

describe('Restauration : aperçu, alertes, confirmation', () => {
  beforeEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

  it('l\'aperçu annonce ce qui est remis en place, les initiatives créées depuis, l\'alerte « modifié par d\'autres » (jamais bloquante) et le snapshot automatique', async () => {
    installerApi()
    const w = mount(DialogueRestauration, { props: { snapshot: SNAP_TRAVAIL }, global, attachTo: document.body })
    await flushPromises()
    expect(texte(w.get('[data-testid="remis"]'))).toContain('2 enveloppes · 3 initiatives')
    expect(texte(w.get('[data-testid="creees-depuis"]'))).toContain('INI-031')
    const alerte = w.get('[data-alerte="modifie_par_d_autres"]')
    expect(texte(alerte)).toContain('2 objets ont été modifiés depuis par c.lemaire')
    expect(texte(alerte)).toContain('c.lemaire')
    expect(w.get('[data-testid="note-auto"]').text()).toContain('snapshot automatique')
    expect(w.get('[data-testid="confirmer-restauration"]').attributes('disabled')).toBeUndefined()
  })

  it('confirmer : commande restaurerSnapshot avec l\'identifiant, puis « fait »', async () => {
    const { ecritures } = installerApi()
    const w = mount(DialogueRestauration, { props: { snapshot: SNAP_TRAVAIL }, global, attachTo: document.body })
    await flushPromises()
    await w.get('[data-testid="confirmer-restauration"]').trigger('click')
    await flushPromises()
    expect(ecritures).toEqual([{ chemin: 'commandes/restaurerSnapshot', methode: 'POST', corps: { id: 'CLI-2027-03' } }])
    expect(w.emitted('fait')).toHaveLength(1)
  })

  it('restauration partielle : le dialogue rend la main avec le snapshot automatique et l\'objet en échec', async () => {
    installerApi({ refus: { 'commandes/restaurerSnapshot': { code: 'restauration_partielle', auto: 'CLI-2027-04', echec: 'INI-002' } } })
    const w = mount(DialogueRestauration, { props: { snapshot: SNAP_TRAVAIL }, global, attachTo: document.body })
    await flushPromises()
    await w.get('[data-testid="confirmer-restauration"]').trigger('click')
    await flushPromises()
    expect(w.emitted('partielle')).toEqual([['CLI-2027-04', 'INI-002']])
    expect(w.emitted('fait')).toBeUndefined()
  })

  it('page : une restauration partielle relit la page et dit où elle s\'est arrêtée', async () => {
    const { lectures } = installerApi({ refus: { 'commandes/restaurerSnapshot': { code: 'restauration_partielle', auto: 'CLI-2027-04', echec: 'INI-002' } } })
    const w = await monterPage()
    await choisirOnglet(w, 'Snapshots')
    const avant = lectures.filter((c) => c.endsWith('/snapshots')).length
    await w.get('[data-snapshot="CLI-2027-03"] [data-geste="restaurer"]').trigger('click')
    await flushPromises()
    await w.findComponent(DialogueRestauration).get('[data-testid="confirmer-restauration"]').trigger('click')
    await flushPromises()
    const alerte = texte(w.get('[role="alert"]'))
    expect(alerte).toContain('INI-002')
    expect(alerte).toContain('CLI-2027-04')
    expect(w.findComponent(DialogueRestauration).exists()).toBe(false)
    expect(lectures.filter((c) => c.endsWith('/snapshots')).length).toBe(avant + 1)
    w.unmount()
  })

  it('un refus du serveur reste affiché dans le dialogue, sans fermer', async () => {
    installerApi({ refus: { 'commandes/restaurerSnapshot': { code: 'snapshot_officiel_non_restaurable' } } })
    const w = mount(DialogueRestauration, { props: { snapshot: SNAP_TRAVAIL }, global, attachTo: document.body })
    await flushPromises()
    await w.get('[data-testid="confirmer-restauration"]').trigger('click')
    await flushPromises()
    expect(w.get('[role="alert"]').text()).not.toBe('')
    expect(w.emitted('fait')).toBeUndefined()
  })
})

describe('Acter un snapshot en décision', () => {
  beforeEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

  it('type imposé, séance requise, titre prérempli ; la décision créée montre son différentiel', async () => {
    const { ecritures } = installerApi()
    const w = mount(DialogueActer, { props: { snapshot: SNAP_TRAVAIL, annee: 2027 }, global, attachTo: document.body })
    await flushPromises()
    expect(w.get('[data-testid="type-decision"]').text()).toBe('Arbitrage budgétaire')
    expect(w.get('[data-testid="confirmer-acte"]').attributes('disabled')).toBeDefined()
    await w.get('[data-testid="seance"]').setValue('INS-0042')
    expect(w.get('[data-testid="confirmer-acte"]').attributes('disabled')).toBeUndefined()
    await w.get('[data-testid="confirmer-acte"]').trigger('click')
    await flushPromises()
    expect(ecritures).toHaveLength(1)
    expect(ecritures[0]?.corps).toEqual({ id: 'CLI-2027-03', seance: 'INS-0042', titre: 'Arbitrage — Avant council du 12/01' })
    expect(texte(w.get('[data-testid="decision-creee"]'))).toContain('DEC-220')
  })

  it('avant confirmation : différentiel depuis la référence (nom, DEC), enveloppes, initiatives et build de la campagne', async () => {
    const { ecritures, lectures } = installerApi()
    const w = mount(DialogueActer, { props: { snapshot: SNAP_TRAVAIL, annee: 2027 }, global, attachTo: document.body })
    await flushPromises()
    expect(lectures).toContain('budget/snapshots/CLI-2027-03/acte')
    const bloc = texte(w.get('[data-testid="differentiel-acte"]'))
    expect(bloc).toContain('Différentiel depuis « Arbitrage comité de décembre » ( DEC-214 )')
    expect(bloc).toContain('enveloppes modifiées 2')
    expect(bloc).toContain('initiatives modifiées 7')
    expect(bloc).toContain('build 2027 de la campagne')
    expect(texte(w.get('[data-testid="build-acte"]'))).toBe('−390 k€')
    expect(w.find('[data-testid="decision-creee"]').exists()).toBe(false)
    expect(ecritures).toHaveLength(0)
  })

  it('référence officielle sans décision, ou premier arbitrage : l\'en-tête s\'adapte', async () => {
    installerApi({ acte: { ...PREVISUALISATION_ACTE, reference: { id: 'CLI-2026-01', nom: 'Ouverture de l\'exercice', officiel: true, decision: null } } })
    const w = mount(DialogueActer, { props: { snapshot: SNAP_TRAVAIL, annee: 2027 }, global, attachTo: document.body })
    await flushPromises()
    expect(texte(w.get('[data-testid="differentiel-acte"]'))).toContain('Différentiel depuis « Ouverture de l\'exercice » enveloppes')
    w.unmount()
    installerApi({ acte: { ...PREVISUALISATION_ACTE, reference: null } })
    const premier = mount(DialogueActer, { props: { snapshot: SNAP_TRAVAIL, annee: 2027 }, global, attachTo: document.body })
    await flushPromises()
    expect(texte(premier.get('[data-testid="differentiel-acte"]'))).toContain('Premier arbitrage de l\'exercice')
  })

  it('un refus de la prévisualisation (déjà acté) s\'affiche et bloque la confirmation', async () => {
    vi.unstubAllGlobals()
    installerApi()
    vi.stubGlobal('useApi', () => ({ lire: async () => { throw Object.assign(new Error('refus'), { data: { erreur: { code: 'snapshot_deja_acte' } } }) }, ecrire: vi.fn() }))
    const w = mount(DialogueActer, { props: { snapshot: SNAP_TRAVAIL, annee: 2027 }, global, attachTo: document.body })
    await flushPromises()
    expect(w.get('[role="alert"]').text()).not.toBe('')
    await w.get('[data-testid="seance"]').setValue('INS-0042')
    expect(w.get('[data-testid="confirmer-acte"]').attributes('disabled')).toBeDefined()
  })

  it('un snapshot déjà acté ne propose pas Acter', async () => {
    installerApi()
    const w = mount(SnapshotsExercice, { props: { liste: LISTE_SNAPSHOTS({ snapshots: [SNAP_ACTE, SNAP_OFFICIEL] }), annee: 2027, libelle, edition: true }, global })
    await flushPromises()
    expect(w.find('[data-geste="acter"]').exists()).toBe(false)
  })
})

describe('Historique de la campagne (maquette 33)', () => {
  beforeEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })
  const monterHistorique = async (extra: object = {}) => {
    const w = mount(HistoriqueExercice, { props: { exercice: 'EXE-2027', actualisation: 0, dernierSnapshot: '2027-01-08T18:42:00.000Z', nomSnapshot: () => 'Avant council du 12/01', libelle, ...extra }, global })
    await flushPromises()
    return w
  }

  it('quand, qui, objet, champ, avant → après en K€ sans unité, motif ou source ; compteur ; repère de snapshot', async () => {
    installerApi()
    const w = await monterHistorique()
    // Cinq modifications isolées ; les deux écritures de la restauration sont regroupées sous une ligne de synthèse.
    expect(w.findAll('[data-testid="ligne-historique"]')).toHaveLength(5)
    const premiere = texte(w.findAll('[data-testid="ligne-historique"]')[0] as never)
    expect(premiere).toContain('c.lemaire')
    expect(premiere).toContain('600')
    expect(premiere).toContain('550')
    expect(premiere).not.toMatch(/k€/i)
    expect(premiere).toContain('transfert vers Digital')
    expect(texte(w.get('[data-testid="compteur-historique"]'))).toBe('5 depuis le dernier snapshot · 7 en tout')
    expect(texte(w.get('[data-testid="repere-snapshot"]'))).toContain('Snapshot « Avant council du 12/01 » pris le')
    const tout = texte(w)
    expect(tout).toContain('Lot 3 décalé en 2028')
    expect(tout).toContain('Facturation électronique')
  })

  it('une restauration est une ligne de synthèse repliée, dépliable en ses écritures (A3-4)', async () => {
    installerApi()
    const w = await monterHistorique()
    const synthese = w.findAll('[data-testid="restauration-synthese"]')
    expect(synthese).toHaveLength(1)
    const ligne = texte(synthese[0] as never)
    expect(ligne).toContain('c.lemaire')
    expect(ligne).toContain('restauration d\'un snapshot')
    expect(ligne).toContain('« Avant council du 12/01 »')
    expect(ligne).toContain('2 modifications')
    const bouton = w.get('[data-testid="deplier-restauration"]')
    expect(bouton.attributes('aria-expanded')).toBe('false')
    await bouton.trigger('click')
    expect(w.get('[data-testid="deplier-restauration"]').attributes('aria-expanded')).toBe('true')
    expect(w.findAll('[data-testid="ligne-historique"]')).toHaveLength(7)
    await w.get('[data-testid="deplier-restauration"]').trigger('click')
    expect(w.findAll('[data-testid="ligne-historique"]')).toHaveLength(5)
  })

  it('les lignes de repère et de synthèse couvrent toute la largeur du tableau', async () => {
    installerApi()
    const w = await monterHistorique()
    const colonnes = w.findAll('thead th').length
    expect(w.get('[data-testid="repere-snapshot"] td').attributes('colspan')).toBe(String(colonnes))
  })

  it('un filtre relit l\'historique avec le paramètre du serveur', async () => {
    const { lectures } = installerApi()
    const w = await monterHistorique()
    await w.get('[data-testid="filtre-objet"]').setValue('INI-021')
    await flushPromises()
    expect(lectures.some((c) => c.includes('/historique') && c.includes('objet=INI-021'))).toBe(true)
    await w.get('[data-testid="filtre-periode"]').setValue('snapshot')
    await flushPromises()
    expect(lectures.some((c) => c.includes('depuis=2027-01-08'))).toBe(true)
  })

  it('aucune modification : état vide qui oriente vers le mode édition', async () => {
    installerApi({ historique: { lignes: [], total: 0, depuisDernierSnapshot: 0, reperes: [], titres: {} } })
    const w = await monterHistorique()
    expect(texte(w)).toContain('Aucune modification.')
    expect(texte(w)).toContain('mode édition')
  })

  it('décisions d\'arbitrage budgétaire : zéros en « — », build avec son unité, snapshot officiel marqué', async () => {
    installerApi()
    const w = mount(ArbitragesBudgetaires, { props: { exercice: 'EXE-2027', actualisation: 0 }, global })
    await flushPromises()
    const lignes = w.findAll('tbody tr')
    expect(lignes).toHaveLength(2)
    expect(texte(lignes[0] as never)).toContain('DEC-214')
    expect(texte(lignes[0] as never)).toContain('−420 k€')
    expect(texte(lignes[1] as never)).toContain('officiel')
    expect(texte(lignes[1] as never)).not.toMatch(/\b0\b/)
  })
})

describe('Page Budget : parcours de la campagne', () => {
  beforeEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

  it('mode lecture : trois onglets, « Prendre un snapshot » grisé, compteur du serveur', async () => {
    installerApi({ mode: 'lecture' })
    const w = await monterPage()
    expect(w.findAll('[role="tab"]').map((x) => x.text())).toEqual(['Paramètres', 'Snapshots', 'Historique'])
    expect(w.get('[data-testid="compteur-modifications"]').text()).toBe('✎ 5 modifications depuis le dernier snapshot')
    await choisirOnglet(w, 'Snapshots')
    expect(w.get('[data-testid="prendre-snapshot"]').attributes('disabled')).toBeDefined()
    expect(w.get('[data-geste="restaurer"]').attributes('disabled')).toBeDefined()
  })

  it('mode édition : prendre un snapshot = commande prendreSnapshot avec l\'exercice et le nom, puis relecture', async () => {
    const { ecritures, lectures } = installerApi()
    const w = await monterPage()
    await choisirOnglet(w, 'Snapshots')
    const lecturesAvant = lectures.filter((c) => c.endsWith('/snapshots')).length
    await w.get('[data-testid="prendre-snapshot"]').trigger('click')
    await flushPromises()
    const champ = document.querySelector('dialog input[type="text"]') as HTMLInputElement
    expect(champ.value).toMatch(/^Snapshot du /)
    champ.value = 'Avant le comité'
    champ.dispatchEvent(new Event('input'))
    const envoyer = [...document.querySelectorAll('dialog button')].find((b) => b.getAttribute('type') === 'submit') as HTMLButtonElement
    envoyer.click()
    await flushPromises()
    expect(ecritures).toEqual([{ chemin: 'commandes/prendreSnapshot', methode: 'POST', corps: { exercice: 'EXE-2027', nom: 'Avant le comité' } }])
    expect(lectures.filter((c) => c.endsWith('/snapshots')).length).toBe(lecturesAvant + 1)
    expect(w.get('[data-testid="information"]').text()).toBe('Snapshot pris.')
    w.unmount()
  })

  it('restaurer depuis la liste : aperçu, confirmation, message, liste relue', async () => {
    const { ecritures, lectures } = installerApi()
    const w = await monterPage()
    await choisirOnglet(w, 'Snapshots')
    const avant = lectures.filter((c) => c.endsWith('/snapshots')).length
    await w.get('[data-snapshot="CLI-2027-03"] [data-geste="restaurer"]').trigger('click')
    await flushPromises()
    await w.findComponent(DialogueRestauration).get('[data-testid="confirmer-restauration"]').trigger('click')
    await flushPromises()
    expect(ecritures[0]?.chemin).toBe('commandes/restaurerSnapshot')
    expect(w.get('[data-testid="information"]').text()).toContain('restauré')
    expect(lectures.filter((c) => c.endsWith('/snapshots')).length).toBe(avant + 1)
    w.unmount()
  })

  it('onglet Historique : l\'historique de la campagne et les décisions d\'arbitrage', async () => {
    installerApi()
    const w = await monterPage()
    await choisirOnglet(w, 'Historique')
    expect(w.findAll('[data-testid="ligne-historique"]').length).toBe(5)
    expect(texte(w)).toContain('Décisions d\'arbitrage budgétaire')
    w.unmount()
  })
})
