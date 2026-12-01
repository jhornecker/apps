import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import BandeauAdherences from '~/components/adherences/BandeauAdherences.vue'
import FiltresAdherences from '~/components/adherences/FiltresAdherences.vue'
import MatriceAdherences from '~/components/adherences/MatriceAdherences.vue'
import PanneauAdherence from '~/components/adherences/PanneauAdherence.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { cellule, celluleVide, dansLaPeriode, FILTRES_VIDES, groupes, matriceAffichable, niveauScore, unites, type AdherenceApi, type MatriceAdherencesApi } from '~/utils/adherences'
import { RUBRIQUES } from '~/utils/menu'
import PageAdherences from '~/pages/adherences.vue'

const i18n = creerI18n()
const adh = (surcharge: Partial<AdherenceApi> = {}): AdherenceApi => ({
  a: 'INI-001', b: 'INI-002', lotA: 'INI-001-L1', lotB: 'INI-002', signaux: [{ code: 'meme_application', poids: 4, elements: ['APP-001'] }], score: 4, etat: 'proposee', qualification: null,
  nouveauxSignaux: [], parLots: [{ a: 'INI-001-L1', b: 'INI-002', score: 4, signaux: [] }], aTitre: 'Portail', bTitre: 'ERP', aPortefeuille: 'digital', bPortefeuille: 'finance',
  entrePortefeuilles: true, qualifiee: null, conflitOuvert: false, statutDecision: null, ...surcharge,
})
const matrice = (surcharge: Partial<MatriceAdherencesApi> = {}): MatriceAdherencesApi => ({
  seuil: 4, total: 3, filtreObligatoire: false, limite: 150, portefeuilles: ['digital', 'finance'], origines: ['metier'],
  initiatives: [
    { id: 'INI-001', titre: 'Portail', statut: 'en_instruction', portefeuille: 'digital', origine: 'metier', priorite: 'p3', rang: null, periode: { debut: '2027-T1', fin: '2027-T2' }, scoreCumule: 4, lots: [{ id: 'INI-001-L1', titre: 'Socle', statut: 'a_planifier' }, { id: 'INI-001-L2', titre: 'Abandonné', statut: 'abandonne' }] },
    { id: 'INI-003', titre: 'Data', statut: 'en_instruction', portefeuille: 'digital', origine: 'metier', priorite: 'p3', rang: null, periode: null, scoreCumule: 0, lots: [] },
    { id: 'INI-002', titre: 'ERP', statut: 'en_instruction', portefeuille: 'finance', origine: 'metier', priorite: 'p3', rang: null, periode: { debut: '2028-T1', fin: '2028-T1' }, scoreCumule: 4, lots: [] },
  ],
  adherences: [adh()],
  dependances: [{ source: 'INI-003', sourceInitiative: 'INI-003', cible: 'INI-001', cibleResolue: 'INI-001-L1', cibleInitiative: 'INI-001', criticite: 'bloquante', nature: 'fin_debut', etat: 'non_tenue', nonTenue: true }],
  bandeau: { nonQualifiees: 1, dependancesNonTenues: 1, conflitsOuverts: 0, plusAdherentes: [{ id: 'INI-001', titre: 'Portail', score: 4 }] },
  ...surcharge,
})
const stubs = { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}{{ titre ? " " + titre : "" }}</a>' }, Chargement: true, Erreur: true }
const monter = (composant: object, props: object, plus: object = {}) => mount(composant, { props, global: { plugins: [i18n], components: { Carte, Pill, EtatVide }, stubs, ...plus } })
const unite = (m: MatriceAdherencesApi, id: string, mode: 'initiatives' | 'lots' = 'initiatives') => {
  const u = unites(m, mode).find((x) => x.id === id)
  if (u === undefined) throw new Error(id)
  return u
}

describe('utilitaires de la matrice', () => {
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
    expect(cellule(m, i3, i1, 'initiatives', FILTRES_VIDES).fleche).toEqual({ criticite: 'bloquante', nonTenue: true })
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
  it('filtres d\'affichage : seuil de score, non qualifiées seulement', () => {
    const m = matrice({ adherences: [adh(), adh({ a: 'INI-001', b: 'INI-003', score: 6, etat: 'qualifiee', qualification: 'doublon' })] })
    const [i1, i2, i3] = [unite(m, 'INI-001'), unite(m, 'INI-002'), unite(m, 'INI-003')]
    expect(cellule(m, i1, i2, 'initiatives', { ...FILTRES_VIDES, seuil: 5 }).adherence).toBeNull()
    expect(cellule(m, i1, i3, 'initiatives', { ...FILTRES_VIDES, seuil: 5 }).adherence).toMatchObject({ symbole: 'doublon' })
    const seules = { ...FILTRES_VIDES, nonQualifieesSeulement: true }
    expect(cellule(m, i1, i3, 'initiatives', seules).adherence).toBeNull()
    expect(cellule(m, i1, i2, 'initiatives', seules).adherence).not.toBeNull()
    expect(cellule(m, unite(m, 'INI-003'), i1, 'initiatives', seules).fleche).toBeNull()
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

  it('montre les groupes de portefeuille, la diagonale sans bouton, le point gris avec son score, la flèche et le fond rouge pâle', () => {
    const w = rendre()
    expect(w.findAll('tr.groupe').map((x) => x.text())).toEqual(['digital', 'finance'])
    expect(w.findAll('td.diagonale')).toHaveLength(3)
    expect(w.findAll('td.diagonale button')).toHaveLength(0)
    expect(w.find('.point.s-proposee').text()).toBe('4')
    expect(w.find('.fleche.pleine').exists()).toBe(true)
    expect(w.findAll('td.non-tenue')).toHaveLength(1)
    expect(w.find('button[aria-label*="INI-003 vers INI-001"]').attributes('aria-label')).toContain('dépendance bloquante, non tenue dans les périodes actuelles')
  })
  it('émet la paire d\'unités choisie', async () => {
    const w = rendre()
    await w.find('button[aria-label*="INI-001 vers INI-002"]').trigger('click')
    expect(w.emitted('choisir')?.[0]?.map((u) => (u as { id: string }).id)).toEqual(['INI-001', 'INI-002'])
  })
  it('mode lots : le lot de l\'initiative remplace la ligne', () => {
    const w = rendre(matrice(), 'lots')
    expect(w.text()).toContain('INI-001-L1')
    expect(w.text()).not.toContain('INI-001-L2')
  })
  it('un fichier sans aucun texte en dur : les libellés viennent de vue-i18n', () => {
    const w = rendre()
    expect(w.find('caption').text()).toBe('Matrice des adhérences')
  })
})

describe('BandeauAdherences et FiltresAdherences', () => {
  it('le bandeau montre les chiffres calculés et la légende', () => {
    const w = monter(BandeauAdherences, { bandeau: matrice().bandeau })
    expect(w.text()).toContain('1 adhérence(s) non qualifiée(s)')
    expect(w.text()).toContain('1 dépendance(s) non tenue(s)')
    expect(w.text()).toContain('0 conflit(s) ouvert(s)')
    expect(w.text()).toContain('score 4')
    expect(w.text()).toContain('Légende')
  })
  it('les filtres émettent portefeuilles, mode, seuil (jamais sous le seuil paramétré) et non qualifiées', async () => {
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

describe('PanneauAdherence', () => {
  const ecrire = vi.fn()
  let roles: string[] = ['architecte']
  beforeEach(() => {
    ecrire.mockReset()
    roles = ['architecte']
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (r: string) => roles.includes(r) }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const panneau = (a: AdherenceApi | null = adh()) => monter(PanneauAdherence, { matrice: matrice(), a: 'INI-001', b: 'INI-002', adherence: a ?? undefined })

  it('montre les initiatives, le score, l\'état, les signaux détaillés et les cinq actions de l\'architecte', () => {
    const w = panneau()
    expect(w.text()).toContain('Score 4 (seuil 4)')
    expect(w.text()).toContain('Proposée, non qualifiée')
    expect(w.text()).toContain('Même application')
    expect(w.text()).toContain('APP-001')
    expect(w.text()).toContain('Entre deux portefeuilles')
    for (const a of ['Créer la dépendance', 'Proposer un arbitrage', 'Marquer doublon', 'Marquer voisinage', 'Demander une proposition à l\'assistant', 'Générer la note (pptx)']) expect(w.text()).toContain(a)
  })
  it('« Marquer voisinage » appelle qualifierAdherence et le dit', async () => {
    ecrire.mockResolvedValue({ decision: null, inscrite: false, dependance: null, options: [] })
    const w = panneau()
    const b = w.findAll('button').find((x) => x.text() === 'Marquer voisinage')
    await b?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/qualifierAdherence', 'POST', { a: 'INI-001', b: 'INI-002', qualification: 'voisinage' })
    expect(w.text()).toContain('Paire qualifiée : Voisinage.')
    expect(w.emitted('change')).toHaveLength(1)
  })
  it('« Proposer un arbitrage » annonce la décision créée et son inscription', async () => {
    ecrire.mockResolvedValue({ decision: { id: 'DEC-020' }, inscrite: true, dependance: null, options: [] })
    const w = panneau()
    await w.findAll('button').find((x) => x.text() === 'Proposer un arbitrage')?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Arbitrage créé en brouillon : DEC-020.')
    expect(w.text()).toContain('inscrit à la prochaine séance')
  })
  it('doublon : les options calculées sont montrées', async () => {
    ecrire.mockResolvedValue({ decision: null, inscrite: false, dependance: null, options: [{ code: 'fusionner', initiative: 'INI-002', vers: 'INI-001' }, { code: 'abandonner', initiative: 'INI-001', vers: null }] })
    const w = panneau()
    await w.findAll('button').find((x) => x.text() === 'Marquer doublon')?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Fusionner INI-002 dans INI-001')
    expect(w.text()).toContain('Abandonner INI-001')
  })
  it('dépendance : sens et nature choisis, cycle signalé, jamais refusé', async () => {
    ecrire.mockResolvedValue({ decision: null, inscrite: false, dependance: { cycle: ['INI-001', 'INI-002', 'INI-001'] }, options: [] })
    const w = panneau()
    await w.findAll('button').find((x) => x.text() === 'Créer la dépendance')?.trigger('click')
    await w.findAll('select')[0]?.setValue('b_depend_de_a')
    await w.findAll('select')[1]?.setValue('debut_debut')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/qualifierAdherence', 'POST', { a: 'INI-001', b: 'INI-002', qualification: 'dependance', sens: 'b_depend_de_a', nature: 'debut_debut', criticite: 'bloquante' })
    expect(w.text()).toContain('ferme un cycle (INI-001 → INI-002 → INI-001)')
  })
  it('proposition de l\'assistant : un brouillon qui ne crée rien, appliqué seulement sur clic', async () => {
    ecrire.mockResolvedValueOnce({ proposition: { qualification: 'doublon', justification: 'Même besoin.' }, raison: null })
    const w = panneau()
    await w.findAll('button').find((x) => x.text().startsWith('Demander une proposition'))?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    expect(ecrire).toHaveBeenCalledWith('commandes/proposerQualificationAdherence', 'POST', { a: 'INI-001', b: 'INI-002' })
    expect(w.text()).toContain('Proposition de l\'assistant (brouillon)')
    expect(w.text()).toContain('Même besoin.')
    ecrire.mockResolvedValueOnce({ decision: null, inscrite: false, dependance: null, options: [] })
    await w.findAll('button').find((x) => x.text() === 'Utiliser cette qualification')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/qualifierAdherence', 'POST', { a: 'INI-001', b: 'INI-002', qualification: 'doublon' })
  })
  it('sans assistant : le dit, la qualification manuelle reste', async () => {
    ecrire.mockResolvedValue({ proposition: null, raison: 'assistant_inactif' })
    const w = panneau()
    await w.findAll('button').find((x) => x.text().startsWith('Demander une proposition'))?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('L\'assistant n\'est pas disponible')
    expect(w.findAll('button').some((x) => x.text() === 'Marquer voisinage')).toBe(true)
  })
  it('la note d\'arbitrage est jointe à l\'initiative de plus petit ID', async () => {
    ecrire.mockResolvedValue({ version: 2, piece: { nom: 'note-arbitrage-INI-001-INI-002-v2.pptx' } })
    const w = panneau()
    await w.findAll('button').find((x) => x.text() === 'Générer la note (pptx)')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/genererNoteArbitrage', 'POST', { a: 'INI-001', b: 'INI-002' })
    expect(w.text()).toContain('Note n°2 jointe à INI-001 : note-arbitrage-INI-001-INI-002-v2.pptx.')
  })
  it('un refus du serveur s\'affiche', async () => {
    ecrire.mockRejectedValue({ data: { erreur: { code: 'non_autorise' } } })
    const w = panneau()
    await w.findAll('button').find((x) => x.text() === 'Marquer voisinage')?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
  })
  it('lecteur : aucune action, lecture seule ; porteur : qualifie mais ne génère pas la note', () => {
    roles = ['lecteur']
    const w = panneau()
    expect(w.findAll('.actions button')).toHaveLength(0)
    expect(w.text()).toContain('réservé à l\'architecte et aux porteurs')
    roles = ['porteur']
    const p = panneau()
    expect(p.text()).toContain('Marquer voisinage')
    expect(p.text()).not.toContain('Générer la note')
  })
  it('paire sans signal : le dit', () => {
    expect(panneau(null).text()).toContain('Aucun signal détecté')
  })
})

describe('page Adhérences', () => {
  const lire = vi.fn()
  beforeEach(() => {
    lire.mockReset()
    vi.stubGlobal('useApi', () => ({ lire, ecrire: vi.fn() }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const page = () => mount(PageAdherences, { global: { plugins: [i18n], components: { Carte, Pill, EtatVide }, stubs: { ...stubs, MatriceAdherences: false } } })

  it('charge la matrice, la montre avec le bandeau, puis le panneau au clic sur une cellule', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('adherences/matrice')
    expect(w.find('table').exists()).toBe(true)
    expect(w.text()).toContain('Lecture')
    await w.find('button[aria-label*="INI-001 vers INI-002"]').trigger('click')
    expect(w.text()).toContain('INI-001 et INI-002')
    expect(w.text()).toContain('Score 4 (seuil 4)')
  })
  it('un filtre de portefeuille recharge avec la requête filtrée', async () => {
    lire.mockResolvedValue(matrice())
    const w = page()
    await flushPromises()
    await w.findAll('input[type="checkbox"]')[0]?.setValue(true)
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('adherences/matrice?portefeuilles=digital')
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
    const w = page()
    await flushPromises()
    expect(w.text()).toContain('Aucune initiative à afficher')
    lire.mockRejectedValue(new Error('x'))
    const e = page()
    await flushPromises()
    expect(e.findComponent({ name: 'Erreur' }).exists() || e.html().includes('erreur')).toBe(true)
  })
})

describe('intensité du score (case teintée)', () => {
  it('relative au seuil du serveur : juste au-dessus du seuil, une fois et demie, deux fois et demie', () => {
    expect([4, 5, 6, 9, 10, 14].map((s) => niveauScore(s, 4))).toEqual([1, 1, 2, 2, 3, 3])
    expect(niveauScore(0, 0)).toBe(1)
    expect(niveauScore(3, 0)).toBe(3)
  })

  it('la case d\'une adhérence proposée porte son niveau ; une dépendance seule n\'en a pas', () => {
    const m = matrice()
    const w = monter(MatriceAdherences, { matrice: m, unites: unites(m, 'initiatives'), mode: 'initiatives', filtres: FILTRES_VIDES, selection: null })
    expect(w.find('td.cellule.niveau-1').exists()).toBe(true)
    expect(w.find('td.cellule.non-tenue').classes().some((c) => c.startsWith('niveau-'))).toBe(false)
    w.unmount()
  })
})
