import { describe, expect, it } from 'vitest'
import type { DependanceApi, NoeudDependancesApi } from '~/utils/dependances'
import { anneesDisponibles, departPlanning, enveloppe, externesDe, fenetreDepuisAnnee, fenetrePlanning, lignesExternes, sequenceLots, trimestreDeDate } from '~/utils/planning-initiative'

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

  const monter = async () => {
    const { flushPromises, mount } = await import('@vue/test-utils')
    const { computed, onMounted, ref, watch, defineComponent, h } = await import('vue')
    const vi = (await import('vitest')).vi
    const { creerI18n } = await import('~/i18n/options')
    const { default: Carte } = await import('~/components/socle/Carte.vue')
    const { default: Pill } = await import('~/components/socle/Pill.vue')
    const { default: EtatVide } = await import('~/components/socle/EtatVide.vue')
    const { default: Onglet } = await import('~/components/fiches/OngletPlanning.vue')
    const ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ lire: async (c: string) => (c.endsWith('/lots') ? lots : deps), ecrire }))
    for (const [nom, f] of Object.entries({ computed, onMounted, ref, watch })) vi.stubGlobal(nom, f)
    const IdLink = defineComponent({ props: { id: { type: String, required: true } }, setup: (p) => () => h('a', p.id) })
    const w = mount(Onglet, { props: { id: 'INI-001', depart: '2027-T1', dureeInitiative: 1 }, global: { plugins: [creerI18n()], components: { Carte, Pill, EtatVide, IdLink }, stubs: { Chargement: true, Erreur: true } } })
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
