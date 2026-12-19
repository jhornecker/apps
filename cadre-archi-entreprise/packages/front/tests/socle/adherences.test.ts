import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import BandeauAdherences from '~/components/adherences/BandeauAdherences.vue'
import ConflitsPriorite from '~/components/adherences/ConflitsPriorite.vue'
import FiltresAdherences from '~/components/adherences/FiltresAdherences.vue'
import LegendeAdherences from '~/components/adherences/LegendeAdherences.vue'
import MatriceAdherences from '~/components/adherences/MatriceAdherences.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import Pill from '~/components/socle/Pill.vue'
import { nomPortefeuille, adherencesATraiter, affichageCellule, cellule, celluleVide, dansLaPeriode, FILTRES_VIDES, groupes, matriceAffichable, positionnerPopup, listeDeUrl, modeDeUrl, porteeDeUrl, prochaineAdherence, unites } from '~/utils/adherences'
import { RUBRIQUES } from '~/utils/menu'
import PageAdherences from '~/pages/adherences.vue'
import { adh, i18n, matrice, monter, stubs, unite } from './adherences-donnees'

enableAutoUnmount(afterEach)

describe('utilitaires de la matrice', () => {
  it('critères de l\'URL : une valeur inconnue retombe sur le défaut (adhérentes, initiatives)', () => {
    expect(porteeDeUrl(undefined)).toBe('adherentes')
    expect(porteeDeUrl('nimporte')).toBe('adherentes')
    expect(porteeDeUrl('toutes')).toBe('toutes')
    expect(modeDeUrl('lots')).toBe('lots')
    expect(modeDeUrl('x')).toBe('initiatives')
    expect(listeDeUrl('p1,,p9', ['p1', 'p2'])).toEqual(['p1'])
    expect(listeDeUrl(['a'])).toEqual([])
  })
  it('le menu a la rubrique Adhérences', () => {
    expect(RUBRIQUES.some((r) => r.cle === 'adherences' && r.route === '/adherences' && r.extension === undefined)).toBe(true)
  })
  it('unités : initiatives telles quelles ; mode lots déplie en lots non abandonnés, le lot implicite reste l\'initiative', () => {
    const m = matrice()
    expect(unites(m, 'initiatives').map((u) => u.id)).toEqual(['INI-001', 'INI-003', 'INI-002'])
    expect(unites(m, 'lots').map((u) => [u.id, u.lot])).toEqual([['INI-001-L1', true], ['INI-003', false], ['INI-002', false]])
  })
  it('groupes par portefeuille consécutif', () => {
    expect(groupes(unites(matrice(), 'initiatives')).map((g) => [g.portefeuille, g.unites.length])).toEqual([['digital', 2], ['finance', 1]])
  })
  it('période : recouvrement de l\'intervalle, initiative sans période masquée dès qu\'un filtre est posé', () => {
    const p = { debut: '2027-T1', fin: '2027-T2' }
    expect(dansLaPeriode(p, FILTRES_VIDES)).toBe(true)
    expect(dansLaPeriode(null, FILTRES_VIDES)).toBe(true)
    expect(dansLaPeriode(p, { de: '2027-T2', a: '' })).toBe(true)
    expect(dansLaPeriode(p, { de: '2027-T3', a: '' })).toBe(false)
    expect(dansLaPeriode(p, { de: '', a: '2026-T4' })).toBe(false)
    expect(dansLaPeriode(null, { de: '2027-T1', a: '' })).toBe(false)
    expect(dansLaPeriode(p, { de: 'n\'importe quoi', a: '' })).toBe(true)
    expect(unites(matrice(), 'initiatives', { de: '2028-T1', a: '' }).map((u) => u.id)).toEqual(['INI-002'])
  })
  it('cellule : la diagonale est vide ; l\'adhérence est symétrique ; la flèche va de la ligne (source) vers la colonne (cible)', () => {
    const m = matrice()
    const [i1, i2, i3] = [unite(m, 'INI-001'), unite(m, 'INI-002'), unite(m, 'INI-003')]
    expect(celluleVide(cellule(m, i1, i1, 'initiatives', FILTRES_VIDES))).toBe(true)
    expect(cellule(m, i1, i2, 'initiatives', FILTRES_VIDES).adherence).toMatchObject({ symbole: 'proposee', score: 4 })
    expect(cellule(m, i2, i1, 'initiatives', FILTRES_VIDES).adherence).toMatchObject({ symbole: 'proposee', score: 4 })
    expect(cellule(m, i3, i1, 'initiatives', FILTRES_VIDES).fleche).toEqual({ criticite: 'bloquante', nonTenue: true, conflitPriorite: false })
    expect(cellule(m, i1, i3, 'initiatives', FILTRES_VIDES).fleche).toBeNull()
  })
  it('symboles des qualifications : conflit ouvert rouge, doublon, voisinage, à requalifier', () => {
    const base = matrice()
    const sym = (a: Partial<AdherenceApi>) => cellule({ ...base, adherences: [adh(a)] }, unite(base, 'INI-001'), unite(base, 'INI-002'), 'initiatives', FILTRES_VIDES).adherence?.symbole
    expect(sym({ etat: 'qualifiee', qualification: 'conflit', conflitOuvert: true })).toBe('conflit_ouvert')
    expect(sym({ etat: 'qualifiee', qualification: 'conflit', conflitOuvert: false })).toBe('conflit')
    expect(sym({ etat: 'qualifiee', qualification: 'doublon' })).toBe('doublon')
    expect(sym({ etat: 'qualifiee', qualification: 'voisinage' })).toBe('voisinage')
    expect(sym({ etat: 'a_requalifier', qualification: 'voisinage' })).toBe('a_requalifier')
  })
  it('mode lots : l\'adhérence se pose sur la paire de lots, la flèche sur le lot ciblé', () => {
    const m = matrice()
    const [l1, i2, i3] = [unite(m, 'INI-001-L1', 'lots'), unite(m, 'INI-002', 'lots'), unite(m, 'INI-003', 'lots')]
    expect(cellule(m, l1, i2, 'lots', FILTRES_VIDES).adherence).toMatchObject({ score: 4 })
    expect(cellule(m, i2, l1, 'lots', FILTRES_VIDES).adherence).toMatchObject({ score: 4 })
    expect(cellule(m, i3, l1, 'lots', FILTRES_VIDES).fleche).toMatchObject({ nonTenue: true })
  })
  it('filtres d\'affichage : seuil de score (la portée « non qualifiées » est filtrée par le serveur)', () => {
    const m = matrice({ adherences: [adh(), adh({ a: 'INI-001', b: 'INI-003', score: 6, etat: 'qualifiee', qualification: 'doublon' })] })
    const [i1, i2, i3] = [unite(m, 'INI-001'), unite(m, 'INI-002'), unite(m, 'INI-003')]
    expect(cellule(m, i1, i2, 'initiatives', { ...FILTRES_VIDES, seuil: 5 }).adherence).toBeNull()
    expect(cellule(m, i1, i3, 'initiatives', { ...FILTRES_VIDES, seuil: 5 }).adherence).toMatchObject({ symbole: 'doublon' })
  })
  it('affichable : ni sous filtre obligatoire ni vide', () => {
    expect(matriceAffichable(matrice())).toBe(true)
    expect(matriceAffichable(matrice({ filtreObligatoire: true }))).toBe(false)
    expect(matriceAffichable(matrice({ initiatives: [] }))).toBe(false)
  })
})

describe('MatriceAdherences', () => {
  const rendre = (m = matrice(), mode: 'initiatives' | 'lots' = 'initiatives', filtres = FILTRES_VIDES) =>
    monter(MatriceAdherences, { matrice: m, unites: unites(m, mode), mode, filtres, selection: null })

  it('structure : en-têtes de colonnes horizontaux avec scope, colonnes fixes, groupes de portefeuille, titre et ID dans les lignes', () => {
    const w = rendre()
    expect(w.findAll('thead th[scope="col"]')).toHaveLength(3 + 3)
    expect(w.findAll('thead th').slice(0, 2).map((x) => x.text())).toEqual(['Portefeuille', 'Projet → dépend de'])
    expect(w.find('thead th.colonne b').text()).toBe('Portail')
    expect(w.find('thead th.colonne span').text()).toBe('INI-001')
    expect(w.find('thead .vertical').exists()).toBe(false)
    expect(w.findAll('th.portefeuille').map((x) => x.text())).toEqual(['Digital', 'Finance'])
    expect(w.findAll('th.portefeuille').every((x) => x.attributes('scope') === 'rowgroup')).toBe(true)
    expect(w.find('th.ligne b').text()).toBe('Portail')
    expect(w.find('th.ligne .id').text()).toBe('INI-001')
    expect(w.findAll('tbody tr.fin')).toHaveLength(2)
    expect(w.findAll('td.diagonale')).toHaveLength(3)
    expect(w.findAll('td.diagonale button')).toHaveLength(0)
  })
  it('symboles : puce de score dans une case non teintée, disque rouge et case rosée pour une dépendance non tenue', () => {
    const w = rendre()
    expect(w.find('.puce').text()).toBe('4')
    expect(w.find('.puce').classes()).not.toContain('forte')
    expect(w.find('.puce').element.closest('td')?.className).not.toMatch(/niveau|non-tenue|conflit/)
    expect(w.findAll('td.non-tenue')).toHaveLength(1)
    expect(w.find('td.non-tenue .disque.rouge').exists()).toBe(true)
    expect(w.find('td.non-tenue').attributes('title')).toBe('Dépendance non tenue dans les périodes')
    expect(w.find('button[aria-label*="INI-003 vers INI-001"]').attributes('aria-label')).toContain('dépendance obligatoire, non tenue dans les périodes actuelles')
  })
  it('un seul signe par case : dépendance (disque, anneau) avant la puce, rien pour une qualifiée, conflit de priorité en rouge sur fond rosé', () => {
    const base = matrice()
    const m = matrice({
      initiatives: base.initiatives.map((i) => (i.id === 'INI-003' ? { ...i, priorite: 'p1' as const } : i)),
      adherences: [adh({ a: 'INI-001', b: 'INI-002', score: 10, eleve: true }), adh({ a: 'INI-002', b: 'INI-003', etat: 'qualifiee', qualification: 'doublon' })],
      dependances: [
        { source: 'INI-003', sourceInitiative: 'INI-003', cible: 'INI-001', cibleResolue: null, cibleInitiative: 'INI-001', criticite: 'bloquante', nature: 'fin_debut', etat: 'tenue', nonTenue: false, conflitPriorite: true, justification: null, livrableAttendu: null, aConfirmer: false },
        { source: 'INI-001', sourceInitiative: 'INI-001', cible: 'INI-002', cibleResolue: null, cibleInitiative: 'INI-002', criticite: 'bloquante', nature: 'fin_debut', etat: 'tenue', nonTenue: false, conflitPriorite: false, justification: null, livrableAttendu: null, aConfirmer: false },
        { source: 'INI-002', sourceInitiative: 'INI-002', cible: 'INI-001', cibleResolue: null, cibleInitiative: 'INI-001', criticite: 'souhaitable', nature: 'fin_debut', etat: 'tenue', nonTenue: false, conflitPriorite: false, justification: null, livrableAttendu: null, aConfirmer: false },
      ],
    })
    const w = rendre(m)
    const case_ = (a: string, b: string) => w.find(`button[data-ligne="${a}"][data-colonne="${b}"]`)
    expect(case_('INI-001', 'INI-002').find('.disque').exists()).toBe(true)
    expect(case_('INI-001', 'INI-002').find('.puce').exists()).toBe(false)
    expect(case_('INI-002', 'INI-001').find('.anneau').exists()).toBe(true)
    expect(case_('INI-002', 'INI-003').find('.cercle').exists()).toBe(false)
    expect(case_('INI-002', 'INI-003').find('.puce').exists()).toBe(false)
    expect(case_('INI-003', 'INI-001').find('.disque.rouge').exists()).toBe(true)
    const conflit = case_('INI-003', 'INI-001').element.closest('td')
    expect(conflit?.classList.contains('conflit-priorite')).toBe(true)
    expect(conflit?.getAttribute('title')).toBe('Prérequis obligatoire moins prioritaire que le projet')
  })
  it('un prérequis souhaitable moins prioritaire n\'est pas un conflit : ni case rosée, ni infobulle, ni cas « souple »', () => {
    const base = matrice()
    const m = matrice({
      initiatives: base.initiatives.map((i) => (i.id === 'INI-003' ? { ...i, priorite: 'p1' as const } : i)),
      dependances: [{ source: 'INI-003', sourceInitiative: 'INI-003', cible: 'INI-001', cibleResolue: null, cibleInitiative: 'INI-001', criticite: 'souhaitable', nature: 'fin_debut', etat: 'tenue', nonTenue: false, conflitPriorite: false, justification: null, livrableAttendu: null, aConfirmer: false }],
    })
    const w = rendre(m)
    const td = w.find('button[data-ligne="INI-003"][data-colonne="INI-001"]').element.closest('td')
    expect(td?.className).not.toMatch(/conflit/)
    expect(td?.getAttribute('title')).toBeNull()
    expect(w.find('button[data-ligne="INI-003"][data-colonne="INI-001"] .anneau').exists()).toBe(true)
    expect(JSON.stringify(i18n.global.getLocaleMessage('fr'))).not.toContain('conflit_infobulle_souhaitable')
  })
  it('noms de portefeuille : majuscule initiale à l\'affichage', () => {
    expect(nomPortefeuille('digital')).toBe('Digital')
    expect(nomPortefeuille('')).toBe('')
  })
  it('priorités : P1 noir, P2 rouge, P3 bleu par des variables propres à la matrice', () => {
    const css = readFileSync(resolve(__dirname, '../../app/assets/themes/clair.css'), 'utf8')
    for (const v of ['--matrice-p0', '--matrice-p1', '--matrice-p2']) expect(css).toContain(`${v}:`)
    const src = readFileSync(resolve(__dirname, '../../app/components/adherences/MatriceAdherences.vue'), 'utf8')
    expect(src).toContain('.prio-p1 { background: var(--matrice-p0); }')
    expect(src).not.toMatch(/#[0-9a-f]{3,6}\b/i)
  })
  it('aucune case teintée par le score ni glyphe « ● ○ » dans les locales', () => {
    const w = rendre()
    expect(w.html()).not.toMatch(/niveau-\d/)
    expect(JSON.stringify(i18n.global.getLocaleMessage('fr'))).not.toMatch(/[●○]/)
  })
  it('émet la paire d\'unités choisie avec la case pour ancre', async () => {
    const w = rendre()
    await w.find('button[aria-label*="INI-001 vers INI-002"]').trigger('click')
    const [ligne, colonne, ancre] = w.emitted('choisir')?.[0] as [{ id: string }, { id: string }, HTMLElement]
    expect([ligne.id, colonne.id]).toEqual(['INI-001', 'INI-002'])
    expect(ancre.tagName).toBe('BUTTON')
  })
  it('mode lots : le lot de l\'initiative remplace la ligne', () => {
    const w = rendre(matrice(), 'lots')
    expect(w.text()).toContain('INI-001-L1')
    expect(w.text()).not.toContain('INI-001-L2')
  })
  it('un fichier sans aucun texte en dur : les libellés viennent de vue-i18n', () => {
    const w = rendre()
    expect(w.find('caption').text()).toBe('Matrice des dépendances')
  })
})

describe('BandeauAdherences et FiltresAdherences', () => {
  const bandeau = (plus: object = {}) => monter(BandeauAdherences, { bandeau: matrice().bandeau, conflits: 2, nbFiltres: 0, filtresOuverts: false, idFiltres: 'f', ...plus })
  it('une seule ligne de bandeau : pastilles à gauche, Classement et Filtres à droite', async () => {
    const w = bandeau()
    expect(w.findAll('[data-test="bandeau"]')).toHaveLength(1)
    expect(w.text()).toContain('1 dépendance à traiter')
    expect(w.text()).toContain('2 conflits de priorité')
    expect(w.text()).toContain('1 dépendance non tenue')
    expect(w.findAll('button.bouton').map((b) => b.text())).toEqual(['Classement ▾', 'Filtres'])
    expect(w.find('.liste').attributes('style')).toContain('display: none')
    await w.findAll('button.bouton')[0]?.trigger('click')
    expect(w.find('.liste').attributes('style') ?? '').not.toContain('display: none')
    expect(w.find('.liste').text()).toContain('INI-001 Portail')
    expect(w.find('.liste').text()).toContain('score 4')
  })
  it('Échap referme « Classement » et rend le focus à son bouton, sans rien faire quand la liste est fermée', async () => {
    const w = mount(BandeauAdherences, { props: { bandeau: matrice().bandeau, conflits: 0, nbFiltres: 0, filtresOuverts: false, idFiltres: 'f' }, attachTo: document.body, global: { plugins: [i18n], components: { Pill }, stubs } })
    const bouton = w.findAll('button.bouton')[0]
    await bouton?.trigger('click')
    expect(bouton?.attributes('aria-expanded')).toBe('true')
    const e = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    document.dispatchEvent(e)
    await flushPromises()
    expect(bouton?.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(bouton?.element)
    expect(e.defaultPrevented).toBe(true)
    const libre = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    document.dispatchEvent(libre)
    expect(libre.defaultPrevented).toBe(false)
    expect(w.find('button.aller').attributes('data-garde-popup')).toBeDefined()
    w.unmount()
  })
  it('« à traiter » mène à la prochaine adhérence ; « Filtres » déplie les filtres avec son compteur', async () => {
    const w = bandeau({ nbFiltres: 2 })
    await w.find('button.aller').trigger('click')
    expect(w.emitted('aller')).toHaveLength(1)
    expect(w.findAll('button.bouton')[1]?.text()).toBe('Filtres2')
    await w.findAll('button.bouton')[1]?.trigger('click')
    expect(w.emitted('update:filtresOuverts')?.[0]).toEqual([true])
  })
  it('légende : quatre signes, puis l\'explication du score et du conflit', () => {
    const w = monter(LegendeAdherences, {})
    expect(w.findAll('li').map((x) => x.text())).toEqual([
      'dépendance bloquante', 'dépendance non bloquante', 'fond rose : à traiter (prérequis trop tard ou moins prioritaire)', '10 suggestion de Cadre, sans dépendance posée (score)',
    ])
    expect(w.find('.explications').text()).toContain('score')
    expect(w.find('.explications').text()).toContain('conflit de priorité')
  })
  it('bloc rosé des conflits de priorité : chaque couple cité avec ses priorités ; absent sans conflit', () => {
    const w = monter(ConflitsPriorite, { conflits: [{ source: 'INI-003', cible: 'INI-001', prioriteSource: 'p1', prioriteCible: 'p3' }] })
    expect(w.text()).toContain('Conflits de priorité :')
    expect(w.text()).toContain('INI-003 (P1) dépend de INI-001 (P3)')
    expect(i18n.global.t('adherences.conflits_tiret')).toBe('—')
    expect(i18n.global.t('adherences.conflits_separateur')).toBe('·')
    expect(w.text()).toContain('chaque conflit se traite par un arbitrage de priorité ou en relevant la priorité du prérequis')
    expect(monter(ConflitsPriorite, { conflits: [] }).find('[data-test="conflits"]').exists()).toBe(false)
  })
  it('les filtres émettent portefeuilles, mode, seuil (jamais sous le seuil paramétré) ', async () => {
    const props = { portefeuilles: [], origines: [], statuts: [], priorites: [], choixPortefeuilles: ['digital', 'finance'], choixOrigines: ['metier'], choixStatuts: ['brouillon'], filtres: FILTRES_VIDES, mode: 'initiatives', seuil: 4 }
    const w = monter(FiltresAdherences, props)
    await w.findAll('input[type="checkbox"]')[0]?.setValue(true)
    expect(w.emitted('update:portefeuilles')?.[0]).toEqual([['digital']])
    await w.find('input[value="lots"]').setValue(true)
    expect(w.emitted('update:mode')?.[0]).toEqual(['lots'])
    await w.find('input[type="number"]').setValue('2')
    expect((w.emitted('update:filtres')?.[0]?.[0] as { seuil: number }).seuil).toBe(4)
    await w.find('input[type="number"]').setValue('7')
    expect((w.emitted('update:filtres')?.[1]?.[0] as { seuil: number }).seuil).toBe(7)
    await w.find('button.lien').trigger('click')
    expect(w.emitted('update:portefeuilles')?.at(-1)).toEqual([[]])
  })
})

describe('page Adhérences', () => {
  const lire = vi.fn()
  const naviguer = vi.fn()
  let requeteUrl: Record<string, string> = {}
  beforeEach(() => {
    lire.mockReset()
    naviguer.mockReset()
    requeteUrl = {}
    vi.stubGlobal('useRoute', () => ({ query: requeteUrl }))
    vi.stubGlobal('navigateTo', naviguer)
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const page = () => mount(PageAdherences, { global: { plugins: [i18n], components: { Carte, Pill, EtatVide, InterrupteurChoix }, stubs: { ...stubs, MatriceAdherences: false } } })

  it('une seule carte « Dépendances » avec bandeau, matrice, légende ; plus de cartes Lecture ni Assistant', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('adherences/matrice?portee=adherentes')
    expect(w.findAll('section.carte')).toHaveLength(1)
    expect(w.find('.carte-titre').text()).toBe('Dépendances')
    expect(w.findAll('[data-test="bandeau"]')).toHaveLength(1)
    expect(w.find('table').exists()).toBe(true)
    expect(w.findAll('ul.legende li')).toHaveLength(4)
    expect(w.find('aside').exists()).toBe(false)
    expect(w.text()).not.toContain('Lecture')
  })
  it('charge la matrice puis ouvre le panneau au clic sur une cellule ; un second clic le referme', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.find('button[aria-label*="INI-001 vers INI-002"]').trigger('click')
    expect(w.text()).toContain('INI-001 et INI-002')
    expect(w.text()).toContain('Score 4 (seuil 4)')
    await w.find('button[aria-label*="INI-001 vers INI-002"]').trigger('click')
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })
  it('« à traiter » ouvre la première adhérence ; « Filtres » montre les filtres', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.find('button.aller').trigger('click')
    await flushPromises()
    expect(w.find('[role="dialog"]').text()).toContain('INI-001 et INI-002')
    expect(w.find('.volet-filtres').attributes('style')).toContain('display: none')
    await w.findAll('button.bouton').find((b) => b.text().startsWith('Filtres'))?.trigger('click')
    expect(w.find('.volet-filtres').attributes('style') ?? '').not.toContain('display: none')
  })
  it('après une qualification qui sort la paire de la portée affichée, le panneau se ferme', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.find('button.aller').trigger('click')
    await flushPromises()
    expect(w.find('[role="dialog"]').exists()).toBe(true)
    lire.mockResolvedValue(matrice({ initiatives: [], adherences: [], dependances: [] }))
    w.findComponent({ name: 'PanneauAdherence' }).vm.$emit('change')
    await flushPromises()
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })
  it('« à traiter » parcourt la liste même quand la souris fait pointerdown avant click (la popup ne se ferme pas entre les deux)', async () => {
    lire.mockResolvedValue(matrice({ adherences: [adh({ score: 5 }), adh({ a: 'INI-001', b: 'INI-003', score: 9 })] }))
    const w = mount(PageAdherences, { attachTo: document.body, global: { plugins: [i18n], components: { Carte, Pill, EtatVide, InterrupteurChoix }, stubs: { ...stubs, MatriceAdherences: false } } })
    await flushPromises()
    const cliquer = async () => {
      const b = w.find('button.aller').element
      b.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await w.find('button.aller').trigger('click')
      await flushPromises()
      return w.find('[role="dialog"]').text()
    }
    expect(await cliquer()).toContain('INI-001 et INI-003')
    expect(await cliquer()).toContain('INI-001 et INI-002')
    expect(await cliquer()).toContain('INI-001 et INI-003')
    w.unmount()
  })
  it('un filtre de portefeuille recharge avec la requête filtrée', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.findAll('input[type="checkbox"]')[0]?.setValue(true)
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('adherences/matrice?portee=adherentes&portefeuilles=digital')
  })
  it('par défaut la matrice ne montre que ce qui a une adhérence ; les quatre portées sont des segments radio au clavier', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    const groupe = w.find('[role="radiogroup"][aria-label="Ce que la matrice montre"]')
    expect(groupe.findAll('[role="radio"]').map((b) => b.text())).toEqual(['Avec dépendances', 'Non qualifiées', 'En difficulté', 'Tout voir'])
    expect(groupe.find('[aria-checked="true"]').text()).toBe('Avec dépendances')
    expect(groupe.findAll('button').every((b) => b.element.tagName === 'BUTTON')).toBe(true)
    // La portée par défaut ne figure pas dans l'URL
    expect(naviguer).not.toHaveBeenCalled()
  })
  it('« Tout voir », « Non qualifiées » et « En difficulté » relisent le serveur et se reportent dans l\'URL', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    const segment = (libelle: string) => w.find('[role="radiogroup"]').findAll('[role="radio"]').find((b) => b.text() === libelle)
    await segment('Tout voir')?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('adherences/matrice?portee=toutes')
    expect(naviguer).toHaveBeenLastCalledWith({ query: expect.objectContaining({ portee: 'toutes' }) }, { replace: true })
    await segment('Non qualifiées')?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('adherences/matrice?portee=non_qualifiees')
    await segment('En difficulté')?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('adherences/matrice?portee=en_difficulte')
    await segment('Avec dépendances')?.trigger('click')
    await flushPromises()
    expect(naviguer).toHaveBeenLastCalledWith({ query: expect.objectContaining({ portee: undefined }) }, { replace: true })
  })
  it('« Non qualifiées » dessine ce que le serveur sert, sans filtre côté front', async () => {
    lire.mockResolvedValue(matrice({ adherences: [adh({ etat: 'qualifiee', qualification: 'doublon' })] }))
    requeteUrl = { portee: 'non_qualifiees' }
    const w = page()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('adherences/matrice?portee=non_qualifiees')
    expect(w.find('button[aria-label*="INI-001 vers INI-002"]').attributes('aria-label')).not.toContain('aucun lien')
  })
  it('en « En difficulté », la pastille « à traiter » bascule sur « Non qualifiées » quand aucune dépendance à traiter n\'est affichée', async () => {
    lire.mockImplementation((chemin: string) => Promise.resolve(chemin.includes('non_qualifiees') ? matrice() : matrice({ adherences: [] })))
    requeteUrl = { portee: 'en_difficulte' }
    const w = page()
    await flushPromises()
    await w.find('button.aller').trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('adherences/matrice?portee=non_qualifiees')
    expect(w.find('[role="dialog"]').exists()).toBe(true)
  })
  it('les critères viennent de l\'URL : portée, mode, portefeuilles et priorités', async () => {
    lire.mockResolvedValue(matrice())
    requeteUrl = { portee: 'toutes', mode: 'lots', portefeuilles: 'digital,finance', priorites: 'p1,zz' }
    page()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('adherences/matrice?portee=toutes&portefeuilles=digital%2Cfinance&priorites=p1')
  })
  it('sans rien à montrer pour la portée, la page le dit et propose « Tout voir »', async () => {
    lire.mockResolvedValue(matrice({ initiatives: [], adherences: [], dependances: [] }))
    const w = page()
    await flushPromises()
    expect(w.text()).toContain('Aucune dépendance à afficher')
    await w.findAll('button.bouton').find((b) => b.text() === 'Tout voir')?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('adherences/matrice?portee=toutes')
  })
  const ORDRE = {
    niveaux: [
      { rang: 1, elements: [{ type: 'ensemble', motif: 'adherence', initiatives: [
        { id: 'INI-004', titre: 'Facturation', priorite: 'p1', demarrage: '2026-T3', attend: [] }, { id: 'INI-003', titre: 'Bus', priorite: 'p1', demarrage: '2026-T4', attend: [] },
      ] }] },
      { rang: 2, elements: [{ type: 'initiative', initiative: { id: 'INI-001', titre: 'Portail', priorite: 'p1', demarrage: '2027-T2', attend: ['INI-003'] } }] },
    ],
    bloques: [{ motif: 'cycle_dependances', initiatives: [
      { id: 'INI-002', titre: 'ERP', priorite: 'p1', demarrage: null, attend: ['INI-006'] }, { id: 'INI-006', titre: 'Référentiel', priorite: 'p2', demarrage: null, attend: ['INI-002'] },
    ] }],
    conflits: [{ amont: 'INI-003', aval: 'INI-001', ecart: 3 }],
    liensTenus: 0,
    pointBloquant: { initiative: 'INI-003', touchees: 1 },
    sansLien: [{ id: 'INI-009', titre: 'Veille', priorite: 'p3', demarrage: null, attend: [] }],
  }
  const avecOrdre = (): void => { lire.mockImplementation((chemin: string) => Promise.resolve(chemin === 'adherences/ordre' ? ORDRE : matrice())) }
  it('« Proposer un ordre de construction » remplace la matrice par l\'arbre ; « Retour à la matrice » la rend ; l\'URL suit', async () => {
    avecOrdre()
    const w = page()
    await flushPromises()
    expect(w.find('table').exists()).toBe(true)
    await vi.waitFor(() => expect(w.find('[data-test="proposer-ordre"]').exists()).toBe(true))
    await w.find('[data-test="proposer-ordre"]').trigger('click')
    await vi.waitFor(() => expect(w.find('[data-test="ordre"]').exists()).toBe(true))
    expect(lire).toHaveBeenCalledWith('adherences/ordre')
    expect(naviguer).toHaveBeenLastCalledWith({ query: expect.objectContaining({ vue: 'ordre' }) }, { replace: true })
    expect(w.find('.defilement table').exists()).toBe(false)
    expect(w.find('[data-test="ordre"]').exists()).toBe(true)
    // L'arbre est le rendu par défaut ; la liste s'ouvre par « Vue liste ».
    expect(w.find('[data-test="ordre-arbre"]').exists()).toBe(true)
    expect(w.find('ol.niveaux').exists()).toBe(false)
    await w.find('[data-test="ordre-vers-liste"]').trigger('click')
    await vi.waitFor(() => expect(w.find('ol.niveaux').exists()).toBe(true))
    expect(w.find('[data-test="ordre-arbre"]').exists()).toBe(false)
    expect(naviguer).toHaveBeenLastCalledWith({ query: expect.objectContaining({ rendu: 'liste' }) }, { replace: true })
    expect(w.findAll('ol.niveaux > li').map((n) => n.find('h3').text())).toEqual(['Niveau 1', 'Niveau 2'])
    expect(w.find('ul.ensemble').text()).toContain('À construire ensemble')
    expect(w.find('ul.ensemble').findAll('li.initiative').map((i) => i.text())).toEqual([expect.stringContaining('INI-004'), expect.stringContaining('INI-003')])
    expect(w.find('section.bloque h3').text()).toBe('Bloqué, à trancher')
    expect(w.text()).toContain('après INI-003')
    expect(w.find('a[href*="INI-003"]').exists() || w.text().includes('Bus')).toBe(true)
    await w.find('[data-test="retour-matrice"]').trigger('click')
    await flushPromises()
    expect(w.find('table').exists()).toBe(true)
    expect(naviguer).toHaveBeenLastCalledWith({ query: expect.objectContaining({ vue: undefined }) }, { replace: true })
  })
  it('l\'ordre s\'ouvre depuis l\'URL (`?vue=ordre`)', async () => {
    avecOrdre()
    requeteUrl = { vue: 'ordre' }
    const w = page()
    await vi.waitFor(() => expect(w.find('[data-test="ordre"]').exists()).toBe(true))
  })
  it('l\'ordre dit les conflits servis (boucle, date, point bloquant), range les initiatives sans lien sous un repli et les montre sur demande', async () => {
    avecOrdre()
    requeteUrl = { vue: 'ordre' }
    const w = page()
    await vi.waitFor(() => expect(w.find('[data-test="ordre-synthese"]').exists()).toBe(true))
    expect(w.find('[data-test="ordre-puce-boucles"]').text()).toBe('1 boucle à trancher')
    expect(w.find('[data-test="ordre-puce-dates"]').text()).toContain('1 date en conflit')
    expect(w.find('[data-test="ordre-puce-bloquant"]').text()).toContain('INI-003')
    expect(w.find('[data-test="ordre-conflits"]').text()).toContain('−3 trimestres')
    expect(w.find('[data-test="ordre-sans-lien-masques"]').text()).toContain('1 initiative sans aucun lien masquée')
    expect(w.find('[data-id="INI-009"]').exists()).toBe(false)
    await w.find('[data-test="ordre-seulement-liees"]').setValue(false)
    expect(w.find('[data-id="INI-009"]').exists()).toBe(true)
    expect(w.find('[data-test="ordre-sans-lien-masques"]').exists()).toBe(false)
  })
  it('au-delà de 150 initiatives sans filtre : aucune matrice, le filtre est obligatoire', async () => {
    lire.mockResolvedValue(matrice({ filtreObligatoire: true, total: 200, initiatives: [], adherences: [], dependances: [] }))
    const w = page()
    await flushPromises()
    expect(w.find('table').exists()).toBe(false)
    expect(w.text()).toContain('Choisissez un portefeuille')
    expect(w.text()).toContain('200 initiatives')
  })
  it('aucune initiative : état vide ; lecture en échec : état d\'erreur', async () => {
    lire.mockResolvedValue(matrice({ initiatives: [], total: 0, adherences: [], dependances: [] }))
    requeteUrl = { portee: 'toutes' }
    const w = page()
    await flushPromises()
    expect(w.text()).toContain('Aucune initiative à afficher')
    lire.mockRejectedValue(new Error('x'))
    const e = page()
    await flushPromises()
    expect(e.findComponent({ name: 'Erreur' }).exists() || e.html().includes('erreur')).toBe(true)
  })
})

describe('priorités', () => {
  it('les priorités s\'affichent P0, P1, P2', () => {
    const m = matrice({ initiatives: matrice().initiatives.map((i) => (i.id === 'INI-003' ? { ...i, priorite: 'p1' as const } : i)) })
    const w = monter(MatriceAdherences, { matrice: m, unites: unites(m, 'initiatives'), mode: 'initiatives', filtres: FILTRES_VIDES, selection: null })
    expect(w.find('.priorite.prio-p1').text()).toBe('P1')
    expect(w.find('.priorite.prio-p3').text()).toBe('P3')
    w.unmount()
  })
})

describe('intensité de la puce de score', () => {
  it('deux intensités selon le `eleve` servi : pâle, foncée ; rien pour une qualifiée, rien si une dépendance est posée', () => {
    const c = (score: number, eleve: boolean, symbole: 'proposee' | 'doublon') => affichageCellule({ fleche: null, adherence: { symbole, score, eleve, paire: adh() } }).adherence
    expect(c(9, false, 'proposee')).toEqual({ type: 'puce', score: 9, forte: false })
    expect(c(10, true, 'proposee')).toEqual({ type: 'puce', score: 10, forte: true })
    expect(c(10, true, 'doublon')).toBeNull()
    expect(affichageCellule({ fleche: null, adherence: { symbole: 'doublon', score: 10, eleve: true, paire: adh() } }, true).adherence).toEqual({ type: 'cercle' })
    expect(affichageCellule({ fleche: { criticite: 'bloquante', nonTenue: false, conflitPriorite: false }, adherence: { symbole: 'proposee', score: 9, eleve: false, paire: adh() } }).adherence).toBeNull()
  })
})

describe('lecture et ancrage (utilitaires)', () => {
  it('adhérences à traiter : score décroissant, qualifiées exclues ; la suivante tourne en boucle', () => {
    const m = matrice({ adherences: [adh({ score: 5 }), adh({ a: 'INI-001', b: 'INI-003', score: 9 }), adh({ a: 'INI-002', b: 'INI-003', score: 20, etat: 'qualifiee', qualification: 'doublon' })] })
    const liste = adherencesATraiter(m, unites(m, 'initiatives'), 'initiatives', FILTRES_VIDES)
    expect(liste.map((x) => [x.ligne, x.colonne, x.score])).toEqual([['INI-001', 'INI-003', 9], ['INI-001', 'INI-002', 5]])
    expect(prochaineAdherence(liste, null)?.colonne).toBe('INI-003')
    expect(prochaineAdherence(liste, { ligne: 'INI-001', colonne: 'INI-003' })?.colonne).toBe('INI-002')
    expect(prochaineAdherence(liste, { ligne: 'INI-001', colonne: 'INI-002' })?.colonne).toBe('INI-003')
    expect(prochaineAdherence([], null)).toBeUndefined()
  })
  it('popup : à gauche de la case avec flèche, rabattue à droite puis dessous si elle sort de l\'écran', () => {
    const popup = { largeur: 368, hauteur: 400 }
    const fenetre = { largeur: 1600, hauteur: 900 }
    const gauche = positionnerPopup({ left: 900, top: 300, right: 970, bottom: 340 }, popup, fenetre)
    expect(gauche).toMatchObject({ cote: 'gauche', left: 900 - 14 - 368, top: 278 })
    expect(gauche.fleche).toBeGreaterThan(14)
    expect(positionnerPopup({ left: 200, top: 300, right: 270, bottom: 340 }, popup, fenetre)).toMatchObject({ cote: 'droite', left: 284 })
    const dessous = positionnerPopup({ left: 200, top: 100, right: 270, bottom: 140 }, popup, { largeur: 500, hauteur: 900 })
    expect(dessous).toMatchObject({ cote: 'dessous', top: 154 })
    expect(positionnerPopup({ left: 200, top: 700, right: 270, bottom: 740 }, popup, { largeur: 500, hauteur: 800 }).cote).toBe('dessus')
  })
})
