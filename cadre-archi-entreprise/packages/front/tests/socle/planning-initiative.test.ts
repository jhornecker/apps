import { describe, expect, it } from 'vitest'
import type { DependanceApi, NoeudDependancesApi } from '~/utils/dependances'
import { anneesDisponibles, departPlanning, dureeApresRedimensionnement, dureeDePeriode, enveloppe, externesDe, fenetreDepuisAnnee, fenetrePlanning, lignesExternes, lireBrutInitiative, periodeEstimee, sequenceLots, trimestreDeDate } from '~/utils/planning-initiative'

const lot = (id: string, duree: number | null) => ({ id, titre: `Lot ${id}`, statut: 'a_planifier', dureeTrimestres: duree })
const dep = (extra: Partial<DependanceApi> = {}): DependanceApi => ({
  id: 'd', source: 'INI-001-L1', sourceInitiative: 'INI-001', sourceGenre: 'lot', sourceTitre: 'Lot L1', cible: 'INI-004', cibleType: 'noeud', cibleResolue: 'INI-004', cibleInitiative: 'INI-004', cibleTitre: 'Facturation',
  nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, etat: 'tenue', alerte: null, classeePar: null, cycle: null, entrePortefeuilles: false,
  ecartTrimestres: null, ecartJours: null, dateTenable: null, periodeSource: null, periodeCible: { debut: '2026-T3', fin: '2026-T4' }, sourcePortefeuille: null, sourceOrigine: null, ...extra,
})

describe('planning d\'une initiative', () => {
  it('trimestre d\'une date, départ : date souhaitée valide sinon trimestre du jour', () => {
    expect(trimestreDeDate('2026-12-01')).toBe('2026-T4')
    expect(trimestreDeDate('2027-04-30')).toBe('2027-T2')
    expect(trimestreDeDate('2027-13-01')).toBeNull()
    expect(departPlanning('2027-T3', '2026-12-01')).toBe('2027-T3')
    expect(departPlanning(null, '2026-12-01')).toBe('2026-T4')
    expect(departPlanning('2027-T5', '2026-12-01')).toBe('2026-T4')
  })

  it('fenêtre de 8 trimestres à partir de janvier de l\'année du départ', () => {
    const f = fenetrePlanning('2027-T3')
    expect(f).toHaveLength(8)
    expect([f[0], f[7]]).toEqual(['2027-T1', '2028-T4'])
  })

  it('les lots se succèdent : taille du lot, sinon de l\'initiative, sinon un trimestre', () => {
    const s = sequenceLots([lot('L1', null), lot('L2', 2), lot('L3', null)], '2027-T1', 1)
    expect(s.map((x) => [x.id, x.debut, x.duree, x.fin])).toEqual([['L1', '2027-T1', 1, '2027-T1'], ['L2', '2027-T2', 2, '2027-T3'], ['L3', '2027-T4', 1, '2027-T4']])
    expect(sequenceLots([lot('L1', null), lot('L2', null)], '2027-T4', 3).map((x) => x.debut)).toEqual(['2027-T4', '2028-T3'])
    expect(sequenceLots([], '2027-T1', null)).toEqual([])
  })

  it('l\'enveloppe va du début du premier lot à la fin du dernier ; rien sans lot', () => {
    expect(enveloppe(sequenceLots([lot('L1', 1), lot('L2', 2)], '2027-T1', null))).toEqual({ debut: '2027-T1', duree: 3, fin: '2027-T3' })
    expect(enveloppe([])).toBeNull()
  })

  it('autres projets : ce que le lot attend, ce qui l\'attend ; sans doublon, sans lien interne ni décision', () => {
    const noeuds: NoeudDependancesApi[] = [
      { noeud: 'INI-001-L1', genre: 'lot', titre: 'L1', statut: 'a_planifier', dependDe: [dep(), dep({ id: 'x', cibleInitiative: 'INI-001', cibleResolue: 'INI-001-L2', cible: 'INI-001-L2' }), dep({ id: 'y', cibleType: 'decision' })], requisPar: [] },
      { noeud: 'INI-001-L2', genre: 'lot', titre: 'L2', statut: 'a_planifier', dependDe: [], requisPar: [dep({ id: 'z', source: 'INI-008-L1', sourceInitiative: 'INI-008', sourceTitre: 'App mobile', cible: 'INI-001-L2', cibleInitiative: 'INI-001', periodeSource: { debut: '2027-T3', fin: '2027-T4' }, alerte: { code: 'non_tenue', niveau: 'rouge' } })] },
    ]
    const e = externesDe(noeuds)
    expect(e.map((x) => [x.cle, x.sens, x.lot, x.niveau])).toEqual([['INI-004', 'depend', 'INI-001-L1', null], ['INI-008-L1', 'requis', 'INI-001-L2', 'rouge']])
    expect(lignesExternes([...e, ...e]).map((x) => x.cle)).toEqual(['INI-004', 'INI-008-L1'])
  })
})

describe('fenêtre du planning avec des projets liés', () => {
  it('remonte à l\'année du plus ancien projet lié, jamais après le départ', () => {
    expect(fenetrePlanning('2027-T1', ['2026-T3'])[0]).toBe('2026-T1')
    expect(fenetrePlanning('2027-T1', ['2028-T2'])[0]).toBe('2027-T1')
    expect(fenetrePlanning('2027-T1', ['n\'importe quoi'])[0]).toBe('2027-T1')
  })
})

describe('OngletPlanning', () => {
  const dependance = (extra: object = {}) => ({
    id: 'd1', source: 'INI-001-L1', sourceInitiative: 'INI-001', sourceGenre: 'lot', sourceTitre: 'L1', cible: 'INI-004', cibleType: 'noeud', cibleResolue: 'INI-004', cibleInitiative: 'INI-004', cibleTitre: 'Facturation',
    nature: 'fin_debut', criticite: 'souhaitable', justification: null, livrableAttendu: null, etat: 'tenue', alerte: null, classeePar: null, cycle: null, entrePortefeuilles: true, ecartTrimestres: null, ecartJours: null,
    dateTenable: null, periodeSource: null, periodeCible: { debut: '2027-T1', fin: '2027-T1' }, sourcePortefeuille: null, sourceOrigine: null, ...extra,
  })
  const lotApi = (id: string, titre: string, d: number | null) => ({ id, titre, statut: 'a_planifier', livrables: null, dureeTrimestres: d, liens: [], statutsAtteignables: [], supprimable: true, alertes: [], periode: null, alertesDependances: [] })
  const lots = { initiative: 'INI-001', etape: 'en_instruction', modifiable: true, lots: [lotApi('INI-001-L1', 'Un', 1), lotApi('INI-001-L2', 'Deux', 2)], consolidation: {} }
  const deps = { initiative: 'INI-001', modifiable: true, noeuds: [{ noeud: 'INI-001-L1', genre: 'lot', titre: 'Un', statut: 'a_planifier', dependDe: [dependance()], requisPar: [] }, { noeud: 'INI-001-L2', genre: 'lot', titre: 'Deux', statut: 'a_planifier', dependDe: [], requisPar: [] }] }

  const monter = async (sansPeriode = false) => {
    const { flushPromises, mount } = await import('@vue/test-utils')
    const { computed, onMounted, ref, watch, defineComponent, h } = await import('vue')
    const vi = (await import('vitest')).vi
    const { creerI18n } = await import('~/i18n/options')
    const { default: Carte } = await import('~/components/socle/Carte.vue')
    const { default: Pill } = await import('~/components/socle/Pill.vue')
    const { default: EtatVide } = await import('~/components/socle/EtatVide.vue')
    const { default: Onglet } = await import('~/components/fiches/OngletPlanning.vue')
    const ecrire = vi.fn(async () => ({}))
    const donneesDeps = sansPeriode ? { ...deps, noeuds: [{ ...deps.noeuds[0], dependDe: [dependance({ periodeCible: null })] }, deps.noeuds[1]] } : deps
    vi.stubGlobal('useApi', () => ({ lire: async (c: string) => (c.endsWith('/lots') ? lots : c === 'objets/INI-004' ? { objet: { dateSouhaitee: '2027-T1', dureeTrimestres: 2, lots: [] } } : donneesDeps), ecrire }))
    for (const [nom, f] of Object.entries({ computed, onMounted, ref, watch })) vi.stubGlobal(nom, f)
    const IdLink = defineComponent({ props: { id: { type: String, required: true } }, setup: (p) => () => h('a', p.id) })
    const w = mount(Onglet, { props: { id: 'INI-001', depart: '2027-T1', dureeInitiative: 1 }, global: { plugins: [creerI18n()], components: { Carte, Pill, EtatVide, IdLink }, stubs: { Chargement: true, Erreur: true, FormulaireDependance: true } } })
    await flushPromises()
    await flushPromises()
    return { w, ecrire, flushPromises }
  }

  it('dessine les lots en escalier, le projet lié et la lecture des dépendances', async () => {
    const { w } = await monter()
    expect(w.findAll('button.bloc.lot')).toHaveLength(2)
    expect(w.findAll('.bloc.externe')).toHaveLength(1)
    expect(w.findAll('tbody tr')).toHaveLength(1)
    expect(w.text()).toContain('Dépend de')
    expect(w.text()).toContain('Autres projets liés')
    w.unmount()
  })

  it('un sélecteur de période propose les années et change la fenêtre affichée', async () => {
    const { w } = await monter()
    const options = w.findAll('select.selecteur option').map((o) => o.text())
    expect(options.length).toBeGreaterThanOrEqual(3)
    expect(options).toContain('2027 – 2028')
    expect(w.findAll('button.bloc.lot')).toHaveLength(2)
    await w.get('select.selecteur').setValue('2028')
    expect(w.findAll('button.bloc.lot')).toHaveLength(0)
    expect(w.get('[role="status"]').text()).toContain('hors de cette période')
    w.unmount()
  })

  it('un projet lié hors scénario est placé par estimation (date souhaitée et durée), et relié au lot', async () => {
    const { w } = await monter(true)
    const externe = w.get('.bloc.externe')
    expect(externe.classes()).toContain('estimee')
    expect(w.text()).toContain('période estimée')
    expect(w.findAll('svg.liens path.tenue').length).toBeGreaterThan(0)
    w.unmount()
  })

  it('redimensionner : ← et → changent la durée du lot au clavier', async () => {
    const { w, ecrire, flushPromises } = await monter()
    const poignees = w.findAll('.poignee')
    expect(poignees).toHaveLength(2)
    expect(poignees[1]?.attributes('aria-valuenow')).toBe('2')
    await poignees[1]?.trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierLot', 'POST', { lot: 'INI-001-L2', dureeTrimestres: 3 })
    await poignees[0]?.trigger('keydown', { key: 'ArrowLeft' })
    await flushPromises()
    expect(ecrire).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('lier au clic : « Lier un autre projet » rend les projets cliquables ; le clic ouvre le formulaire avec la cible', async () => {
    const { w } = await monter()
    await w.findAll('button.bloc.lot')[0]?.trigger('click')
    await w.findAll('button').find((b) => b.text() === 'Lier un autre projet')?.trigger('click')
    expect(w.find('.mode-lien').exists()).toBe(true)
    const cible = w.get('button.bloc.externe')
    await cible.trigger('click')
    const formulaire = w.findComponent({ name: 'FormulaireDependance' })
    expect(formulaire.props('sourceInitiale')).toBe('INI-001-L1')
    expect(formulaire.props('cibleInitiale')).toBe('INI-004')
    expect(w.find('.mode-lien').exists()).toBe(false)
    w.unmount()
  })

  it('un clic sur un lot l\'ouvre avec sa durée ; Enregistrer envoie la nouvelle durée', async () => {
    const { w, ecrire, flushPromises } = await monter()
    await w.findAll('button.bloc.lot')[1]?.trigger('click')
    const champ = w.get('input.court')
    expect((champ.element as HTMLInputElement).value).toBe('2')
    await champ.setValue('3')
    await w.findAll('button').find((b) => b.text() === 'Enregistrer la durée')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierLot', 'POST', { lot: 'INI-001-L2', dureeTrimestres: 3 })
    w.unmount()
  })

  it('« Lot » pose un lot à la volée avec sa durée ; un titre vide est refusé sans appel', async () => {
    const { w, ecrire, flushPromises } = await monter()
    await w.findAll('button').find((b) => b.text() === '＋ Lot')?.trigger('click')
    await w.findAll('button').find((b) => b.text() === 'Ajouter le lot')?.trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    const [titre, duree] = w.findAll('.nouveau-lot input')
    await titre?.setValue('Trois')
    await duree?.setValue('2')
    await w.findAll('button').find((b) => b.text() === 'Ajouter le lot')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/ajouterLot', 'POST', { initiative: 'INI-001', titre: 'Trois', dureeTrimestres: 2 })
    w.unmount()
  })
})

describe('années du planning', () => {
  it('une année avant la plus ancienne date en jeu, une après la plus récente', () => {
    const lots = [{ debut: '2027-T1', fin: '2027-T2' }, { debut: '2027-T3', fin: '2028-T2' }]
    expect(anneesDisponibles('2027-T1', lots, [{ periode: { debut: '2026-T3', fin: '2026-T4' } }, { periode: null }])).toEqual([2025, 2026, 2027, 2028, 2029])
    expect(anneesDisponibles('2027-T1', [], [])).toEqual([2026, 2027, 2028])
  })
  it('fenêtre à partir d\'une année donnée', () => {
    const f = fenetreDepuisAnnee(2028)
    expect([f.length, f[0], f[7]]).toEqual([8, '2028-T1', '2029-T4'])
  })
})

describe('estimation et redimensionnement', () => {
  it('lecture tolérante de l\'objet voisin : champ absent ou mal typé = inconnu', () => {
    expect(lireBrutInitiative(undefined)).toEqual({ dateSouhaitee: null, dureeTrimestres: null, lots: [] })
    const b = lireBrutInitiative({ dateSouhaitee: '2027-T2', dureeTrimestres: 2, lots: [{ id: 'INI-004-L1', titre: 'Un', dureeTrimestres: 1 }, { titre: 'sans id' }, 'x', { id: 'INI-004-L2', dureeTrimestres: 'deux' }] })
    expect(b.dateSouhaitee).toBe('2027-T2')
    expect(b.lots.map((l) => [l.id, l.dureeTrimestres])).toEqual([['INI-004-L1', 1], ['INI-004-L2', null]])
  })

  it('période estimée : un lot, l\'initiative entière, ou un seul bloc sans lot', () => {
    const b = lireBrutInitiative({ dateSouhaitee: '2027-T1', dureeTrimestres: 2, lots: [{ id: 'INI-004-L1', dureeTrimestres: 1 }, { id: 'INI-004-L2', dureeTrimestres: null }] })
    expect(periodeEstimee(b, 'INI-004-L2', '2026-12-01')).toEqual({ debut: '2027-T2', fin: '2027-T3' })
    expect(periodeEstimee(b, 'INI-004', '2026-12-01')).toEqual({ debut: '2027-T1', fin: '2027-T3' })
    expect(periodeEstimee(lireBrutInitiative({ dateSouhaitee: null, dureeTrimestres: 3 }), 'INI-009', '2026-12-01')).toEqual({ debut: '2026-T4', fin: '2027-T2' })
    expect(dureeDePeriode({ debut: '2027-T2', fin: '2027-T3' })).toBe(2)
  })

  it('tirer le bord : un cran par trimestre, arrondi, borné de 1 à 40', () => {
    expect(dureeApresRedimensionnement(2, 0, 150)).toBe(2)
    expect(dureeApresRedimensionnement(2, 160, 150)).toBe(3)
    expect(dureeApresRedimensionnement(2, 100, 150)).toBe(3)
    expect(dureeApresRedimensionnement(2, 60, 150)).toBe(2)
    expect(dureeApresRedimensionnement(2, -900, 150)).toBe(1)
    expect(dureeApresRedimensionnement(39, 900, 150)).toBe(40)
    expect(dureeApresRedimensionnement(2, 500, 0)).toBe(2)
  })
})
