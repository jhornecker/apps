import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, onMounted, ref, useId, watch } from 'vue'
import BandeauGaps from '~/components/gaps/BandeauGaps.vue'
import FiltresGaps from '~/components/gaps/FiltresGaps.vue'
import GrilleGaps from '~/components/gaps/GrilleGaps.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import Pill from '~/components/socle/Pill.vue'
import PageGaps from '~/pages/matrice-gaps.vue'
import { creerI18n } from '~/i18n/options'
import { criteresGapsDeUrl, groupesColonnes, nbFiltresGaps, requeteGaps, type MatriceGapsApi } from '~/utils/matrice-gaps'

enableAutoUnmount(afterEach)
const i18n = creerI18n()
const FormulaireStub = defineComponent({ name: 'FormulaireStub', props: { action: { type: Object, default: undefined }, idObjet: { type: String, default: '' } }, template: '<i class="fc" />' })
const stubs = { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, Chargement: true, Erreur: true, FormulaireCommande: FormulaireStub }
const gap = (id: string, surcharge: Partial<MatriceGapsApi['groupes'][number]['gaps'][number]> = {}): MatriceGapsApi['groupes'][number]['gaps'][number] => ({ id, titre: `Gap ${id}`, statut: 'ouvert', priorite: 'haute', couverture: 'couvert', sansInitiative: false, cellules: {}, ...surcharge })
const matrice = (surcharge: Partial<MatriceGapsApi> = {}): MatriceGapsApi => ({
  groupes: [
    { enjeu: { id: 'ENJ-01', titre: 'Enjeu un' }, gaps: [gap('G-11', { couverture: 'aucune', sansInitiative: true }), gap('G-01', { cellules: { 'INI-001': 'reduit', 'INI-002': 'contribue' }, couverture: 'couvert' })] },
    { enjeu: null, gaps: [gap('G-12', { couverture: 'aucune', sansInitiative: true, priorite: 'basse' })] },
  ],
  initiatives: [
    { id: 'INI-001', titre: 'Portail', statut: 'en_instruction', portefeuille: 'digital', priorite: 'p1' },
    { id: 'INI-002', titre: 'ERP', statut: 'brouillon', portefeuille: 'digital', priorite: 'p2' },
    { id: 'INI-003', titre: 'Data', statut: 'brouillon', portefeuille: null, priorite: 'p3' },
  ],
  portefeuilles: ['digital', 'finance'], statuts: ['brouillon', 'en_instruction', 'decidee'], totalInitiatives: 5,
  alertes: { gapsSansInitiative: ['G-11', 'G-12'], initiativesSansGap: ['INI-003'], gapsSurcharges: [] },
  ...surcharge,
})

describe('utilitaires de la matrice des gaps', () => {
  it('critères de l\'URL : une valeur inconnue retombe sur le défaut ; le défaut ne s\'écrit pas dans la requête', () => {
    expect(criteresGapsDeUrl({})).toEqual({ colonnes: 'visees', portee: 'tous', portefeuilles: [], statuts: [], priorites: [] })
    expect(criteresGapsDeUrl({ colonnes: 'x', portee: 'x', statuts: 'brouillon,decidee', priorites: 'p1,p9' })).toEqual({ colonnes: 'visees', portee: 'tous', portefeuilles: [], statuts: ['brouillon', 'decidee'], priorites: ['p1'] })
    expect(requeteGaps(criteresGapsDeUrl({}))).toBe('colonnes=visees')
    expect(requeteGaps(criteresGapsDeUrl({ colonnes: 'toutes', portee: 'non_traites', portefeuilles: 'digital,finance', priorites: 'p1' }))).toBe('colonnes=toutes&portee=non_traites&portefeuilles=digital%2Cfinance&priorites=p1')
  })
  it('le compteur de filtres compte chaque case cochée, pas l\'interrupteur ni la portée', () => {
    expect(nbFiltresGaps({ colonnes: 'toutes', portee: 'non_traites', portefeuilles: ['a'], statuts: ['brouillon', 'decidee'], priorites: [] })).toBe(3)
  })
  it('colonnes groupées par portefeuille consécutif', () => {
    expect(groupesColonnes(matrice().initiatives).map((g) => [g.portefeuille, g.colonnes.length])).toEqual([['digital', 2], [null, 1]])
  })
})

describe('grille des gaps', () => {
  const grille = (peutLier: boolean, m = matrice()) => mount(GrilleGaps, { props: { matrice: m, peutLier }, global: { plugins: [i18n], components: { Pill }, stubs } })

  it('lignes fines groupées par enjeu, colonnes groupées par portefeuille, couverture nommée Réduit / Partiellement / Non traité', () => {
    const w = grille(false, matrice({ groupes: [{ enjeu: { id: 'ENJ-01', titre: 'Enjeu un' }, gaps: [gap('G-01'), gap('G-02', { couverture: 'partiel' }), gap('G-03', { couverture: 'aucune', sansInitiative: true })] }] }))
    expect(w.findAll('tr.groupe')).toHaveLength(1)
    expect(w.findAll('thead th.portefeuille').map((t) => t.text())).toEqual(['Digital', 'À rattacher'])
    expect(w.findAll('tbody tr:not(.groupe) .pill').map((p) => p.text())).toEqual(['Réduit', 'Partiellement', 'Non traité'])
    expect(w.text()).not.toMatch(/Couvert|Aucune initiative/)
  })
  it('un gap sans initiative est mis en évidence ; sa priorité est montrée avec son équivalent texte', () => {
    const w = grille(false)
    expect(w.findAll('tr.sans-initiative').map((t) => t.attributes('data-gap'))).toEqual(['G-11', 'G-12'])
    expect(w.find('tr[data-gap="G-12"] .prio').text()).toContain('Basse')
    expect(w.find('tr[data-gap="G-12"] .prio .visuel-cache').text()).toBe('Priorité')
  })
  it('le gap sans initiative vient avant les autres dans l\'ordre reçu (le serveur trie, le front ne réordonne pas)', () => {
    expect(grille(false).findAll('tbody tr:not(.groupe)').map((t) => t.attributes('data-gap'))).toEqual(['G-11', 'G-01', 'G-12'])
  })
  it('point plein = réduit, demi-point = y contribue, rien sinon ; pas de case encadrée en lecture, mais un texte pour le lecteur d\'écran', () => {
    const w = grille(false)
    const ligne = w.find('tr[data-gap="G-01"]')
    expect(ligne.findAll('.point').map((p) => p.classes().filter((c) => c !== 'point'))).toEqual([['reduit'], ['contribue']])
    expect(ligne.findAll('td .visuel-cache').map((s) => s.text())).toEqual(['Écart G-01, initiative INI-001 : Réduit', 'Écart G-01, initiative INI-002 : Contribue'])
    expect(w.findAll('button.case')).toHaveLength(0)
    expect(w.find('tr[data-gap="G-11"] .point').exists()).toBe(false)
  })
  it('l\'architecte a un bouton par croisement (clavier) avec son libellé ; le clic émet initiative, gap et niveau', async () => {
    const w = grille(true)
    expect(w.findAll('button.case')).toHaveLength(3 * 3)
    const plein = w.find('button[data-gap="G-01"][data-initiative="INI-001"]')
    expect(plein.attributes('aria-label')).toBe('Écart G-01, initiative INI-001 : Réduit')
    await plein.trigger('click')
    await w.find('button[data-gap="G-11"][data-initiative="INI-003"]').trigger('click')
    expect(w.emitted('choisir')).toEqual([['INI-001', 'G-01', 'reduit'], ['INI-003', 'G-11', undefined]])
    expect(w.find('button[data-gap="G-11"][data-initiative="INI-003"]').attributes('aria-label')).toContain('aucun lien')
  })
  it('les en-têtes de colonne ouvrent la fiche de l\'initiative et disent son statut et sa priorité en infobulle', () => {
    const th = grille(false).find('thead th.colonne')
    expect(th.find('a').attributes('href')).toBe('/fiches/INI-001')
    expect(th.attributes('title')).toBe('INI-001 · Portail · En instruction · P1')
  })
  it('sans colonne, la grille ne garde que la colonne des gaps', () => {
    const w = grille(true, matrice({ initiatives: [] }))
    expect(w.findAll('thead th.colonne')).toHaveLength(0)
    expect(w.findAll('button.case')).toHaveLength(0)
    expect(w.findAll('tbody tr:not(.groupe)')).toHaveLength(3)
  })
})

describe('bandeau et filtres', () => {
  it('l\'alerte « sans initiative » est un bouton pressé quand seuls ces gaps sont affichés ; un second clic remontre tous les gaps', async () => {
    const w = mount(BandeauGaps, { props: { alertes: matrice().alertes, portee: 'tous', nbFiltres: 0, filtresOuverts: false, idFiltres: 'f' }, global: { plugins: [i18n], components: { Pill } } })
    const b = w.find('[data-test="alerte-sans-initiative"]')
    expect(b.text()).toBe('2 écarts sans initiative')
    expect(b.attributes('aria-pressed')).toBe('false')
    await b.trigger('click')
    expect(w.emitted('update:portee')?.[0]).toEqual(['non_traites'])
    await w.setProps({ portee: 'non_traites' })
    expect(w.find('[data-test="alerte-sans-initiative"]').attributes('aria-pressed')).toBe('true')
    await w.find('[data-test="alerte-sans-initiative"]').trigger('click')
    expect(w.emitted('update:portee')?.[1]).toEqual(['tous'])
  })
  it('sans gap sans initiative, l\'alerte est verte et inactive', () => {
    const w = mount(BandeauGaps, { props: { alertes: { gapsSansInitiative: [], initiativesSansGap: [], gapsSurcharges: [] }, portee: 'tous', nbFiltres: 2, filtresOuverts: false, idFiltres: 'f' }, global: { plugins: [i18n], components: { Pill } } })
    expect(w.find('[data-test="alerte-sans-initiative"]').attributes('disabled')).toBeDefined()
    expect(w.find('.compteur').text()).toBe('2')
  })
  it('les filtres proposent portefeuille, priorité et statut de l\'initiative et les remontent', async () => {
    const w = mount(FiltresGaps, { props: { portefeuilles: [], statuts: [], priorites: [], choixPortefeuilles: ['digital', 'finance'], choixStatuts: ['brouillon', 'decidee'] }, global: { plugins: [i18n] } })
    expect(w.findAll('legend').map((l) => l.text())).toEqual(['Portefeuilles', 'Priorités de l\'initiative', 'Statuts de l\'initiative'])
    await w.findAll('input[type="checkbox"]')[1]?.setValue(true)
    expect(w.emitted('update:portefeuilles')?.[0]).toEqual([['finance']])
    await w.find('input[type="checkbox"]:nth-of-type(1)').setValue(true)
    expect(w.find('button.lien').attributes('disabled')).toBeDefined()
    await w.setProps({ statuts: ['brouillon'] })
    await w.find('button.lien').trigger('click')
    expect(w.emitted('update:statuts')?.at(-1)).toEqual([[]])
  })
})

describe('page Écarts aux enjeux', () => {
  const lire = vi.fn()
  const naviguer = vi.fn()
  let requeteUrl: Record<string, string> = {}
  let architecte = true
  beforeEach(() => {
    lire.mockReset()
    naviguer.mockReset()
    requeteUrl = { affichage: 'matrice' }
    architecte = true
    vi.stubGlobal('useRoute', () => ({ query: requeteUrl }))
    vi.stubGlobal('navigateTo', naviguer)
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    vi.stubGlobal('useSession', () => ({ aRole: () => architecte }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref, useId })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const page = () => mount(PageGaps, { global: { plugins: [i18n], components: { Carte, Pill, EtatVide, InterrupteurChoix }, stubs } })

  it('charge la vue par défaut : une carte, bandeau, grille, légende ; colonnes « visées » par défaut, sans paramètre', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('matrice-gaps?colonnes=visees')
    expect(w.findAll('section.carte')).toHaveLength(1)
    expect(w.find('h1').text()).toBe('Écarts aux enjeux')
    expect(w.find('table').exists()).toBe(true)
    expect(w.findAll('ul.legende li').map((l) => l.text())).toEqual(['Réduit l\'écart', 'Y contribue', 'Aucun lien'])
    const groupe = w.findAll('[role="radiogroup"]')[1] as NonNullable<ReturnType<typeof w.find>>
    expect(groupe.findAll('[role="radio"]').map((b) => b.text())).toEqual(['Celles qui visent un écart', 'Tout voir'])
    expect(groupe.find('[aria-checked="true"]').text()).toBe('Celles qui visent un écart')
    expect(w.find('[role="status"]').text()).toBe('3 initiatives affichées sur 5')
  })
  it('« Tout voir » demande toutes les colonnes au serveur et l\'écrit dans l\'URL', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.find('[data-cle="toutes"]').trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('matrice-gaps?colonnes=toutes')
    expect(naviguer).toHaveBeenLastCalledWith({ query: expect.objectContaining({ colonnes: 'toutes' }) }, { replace: true })
  })
  it('cliquer l\'alerte « sans initiative » ne montre que ces gaps (requête serveur) ; un lien « Afficher tous les gaps » revient', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.find('[data-test="alerte-sans-initiative"]').trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('matrice-gaps?colonnes=visees&portee=non_traites')
    expect(w.find('[data-test="note-portee"]').text()).toContain('Seuls les écarts non traités sont affichés.')
    await w.find('[data-test="note-portee"] button').trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('matrice-gaps?colonnes=visees')
    expect(w.find('[data-test="note-portee"]').exists()).toBe(false)
  })
  it('critères lus dans l\'URL : le même lien rouvre la même vue', async () => {
    requeteUrl = { affichage: 'matrice', colonnes: 'toutes', portee: 'non_traites', portefeuilles: 'digital', statuts: 'brouillon', priorites: 'p1' }
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('matrice-gaps?colonnes=toutes&portee=non_traites&portefeuilles=digital&statuts=brouillon&priorites=p1')
    expect(w.find('.compteur').text()).toBe('3')
  })
  it('un filtre de portefeuille recharge avec la requête filtrée ', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('matrice-gaps?colonnes=visees&portefeuilles=digital')
    // Les choix viennent du serveur, avant tout filtre
    expect(w.findAll('fieldset')[0]?.findAll('input')).toHaveLength(2)
  })
  it('s\'ouvre en liste : chaque écart avec ses initiatives, l\'écart sans initiative propose « + Rattacher une initiative » qui ouvre un formulaire de recherche', async () => {
    requeteUrl = {}
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    expect(w.find('[data-testid="liste-ecarts"]').exists()).toBe(true)
    expect(w.find('table').exists()).toBe(false)
    expect(w.find('li[data-gap="G-01"]').text()).toContain('INI-001')
    expect(w.find('li[data-gap="G-11"]').text()).toContain('aucune initiative')
    await w.find('[data-testid="rattacher-G-11"]').trigger('click')
    await flushPromises()
    // Formulaire direct : recherche par nom ou identifiant, puis la commande habituelle demande le niveau.
    expect(w.find('table').exists()).toBe(false)
    expect(w.find('[data-testid="rattacher-recherche"]').exists()).toBe(true)
  })
  it('aucune colonne : le message propose « Tout voir » ; avec filtres actifs il parle des filtres', async () => {
    lire.mockResolvedValue(matrice({ initiatives: [] }))
    const w = page()
    await flushPromises()
    expect(w.find('[data-test="aucune-colonne"]').text()).toContain('Aucune initiative ne vise ces écarts')
    await w.find('[data-test="aucune-colonne"] button').trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('matrice-gaps?colonnes=toutes')
    expect(w.find('[data-test="aucune-colonne"] button').exists()).toBe(false)
  })
  it('aucun gap non traité : message dédié et retour à tous les gaps', async () => {
    requeteUrl = { affichage: 'matrice', portee: 'non_traites' }
    lire.mockResolvedValue(matrice({ groupes: [], alertes: { gapsSansInitiative: [], initiativesSansGap: [], gapsSurcharges: [] } }))
    const w = page()
    await flushPromises()
    expect(w.text()).toContain('Aucun écart non traité')
  })
  it('hors architecte, aucune case cliquable', async () => {
    architecte = false
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    expect(w.findAll('button.case')).toHaveLength(0)
  })
  it('hors architecte, pas de « Tout voir » : état vide neutre sans invitation à lier', async () => {
    architecte = false
    lire.mockResolvedValue(matrice({ initiatives: [] }))
    const w = page()
    await flushPromises()
    expect(w.findAll('[role="radiogroup"]')).toHaveLength(1)
    expect(w.text()).not.toContain('Tout voir')
    const vide = w.find('[data-test="aucune-colonne"]')
    expect(vide.text()).toContain('Aucune initiative ne vise les écarts affichés pour le moment.')
    expect(vide.find('button').exists()).toBe(false)
  })
  it('les statuts proposés au filtre viennent du serveur', async () => {
    lire.mockResolvedValue(matrice({ statuts: ['brouillon', 'decidee'] }))
    const w = page()
    await flushPromises()
    expect(w.findAll('fieldset')[2]?.findAll('input')).toHaveLength(2)
  })
  it('le clic d\'une case vide ouvre l\'action « viser » ; d\'une case remplie, « retirer »', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.find('button[data-gap="G-11"][data-initiative="INI-003"]').trigger('click')
    const ajout = w.findComponent(FormulaireStub)
    expect(ajout.props('idObjet')).toBe('INI-003')
    expect((ajout.props('action') as { cle: string }).cle).toBe('matrice_ajouter')
    await w.find('button[data-gap="G-01"][data-initiative="INI-001"]').trigger('click')
    expect((w.findComponent(FormulaireStub).props('action') as { cle: string }).cle).toBe('matrice_retirer')
  })
})
