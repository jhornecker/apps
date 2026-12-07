import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import type { DependanceApi, NoeudDependancesApi } from '~/utils/dependances'
import { anneesDisponibles, departPlanning, dureeApresRedimensionnement, dureeDePeriode, enveloppe, externesDe, fenetrePlanning, lignesExternes, apercuPlacements, placementsServis } from '~/utils/planning-initiative'
import { fenetreDepuisAnnee, trimestreDeDate } from '~/utils/trimestres'

/** Lien d'ID réduit à son texte (le vrai composant dépend de la navigation Nuxt). */
const IdLink = defineComponent({ props: { id: { type: String, required: true } }, setup: (p) => () => h('a', p.id) })

const lot = (id: string, duree: number | null) => ({ id, titre: `Lot ${id}`, statut: 'a_planifier', dureeTrimestres: duree })
const dep = (extra: Partial<DependanceApi> = {}): DependanceApi => ({
  id: 'd', source: 'INI-001-L1', sourceInitiative: 'INI-001', sourceGenre: 'lot', sourceTitre: 'Lot L1', cible: 'INI-004', cibleType: 'noeud', cibleResolue: 'INI-004', cibleInitiative: 'INI-004', cibleTitre: 'Facturation',
  nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, aConfirmer: false, etat: 'tenue', alerte: null, classeePar: null, cycle: null, entrePortefeuilles: false,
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

  it('au repos : les lots à la période servie ; sans période, « à dater » ; les abandonnés disparaissent', () => {
    const p = (debut: string, fin: string) => ({ debut, fin })
    const s = placementsServis([{ ...lot('L1', null), periode: p('2027-T1', '2027-T1') }, { ...lot('L2', 2), periode: p('2027-T2', '2027-T3') }, lot('L3', 2), { ...lot('L4', 1), statut: 'abandonne' }])
    expect(s.map((x) => [x.id, x.debut, x.duree, x.fin])).toEqual([['L1', '2027-T1', 1, '2027-T1'], ['L2', '2027-T2', 2, '2027-T3'], ['L3', null, 2, null]])
    expect(placementsServis([])).toEqual([])
  })

  it('aperçu d\'un tirage : décalage des lots datés non livrés, les autres à la suite, durées en cours de réglage', () => {
    const l = [{ ...lot('L1', 1), demarrage: '2027-T1' }, lot('L2', 2), { ...lot('L3', null), demarrage: '2027-T4' }, { ...lot('L4', 1), statut: 'livre', demarrage: '2026-T4' }]
    expect(apercuPlacements(l, '2027-T1', 1).map((x) => [x.id, x.debut, x.fin])).toEqual([['L1', '2027-T2', '2027-T2'], ['L2', '2027-T3', '2027-T4'], ['L3', '2028-T1', '2028-T1'], ['L4', '2026-T4', '2026-T4']])
    expect(apercuPlacements(l, '2027-T1', 0, { L1: 2 }).map((x) => [x.id, x.fin])[0]).toEqual(['L1', '2027-T2'])
    expect(apercuPlacements([lot('L1', 1)], null, 0).map((x) => x.debut)).toEqual([null])
  })

  it('l\'enveloppe va du plus tôt des débuts au plus tard des fins ; les lots à dater n\'y comptent pas ; rien sans lot placé', () => {
    const p = placementsServis([{ ...lot('L1', 1), periode: { debut: '2027-T1', fin: '2027-T1' } }, { ...lot('L2', 2), periode: { debut: '2027-T2', fin: '2027-T3' } }, lot('L3', 1)])
    expect(enveloppe(p)).toEqual({ debut: '2027-T1', duree: 3, fin: '2027-T3' })
    expect(enveloppe([])).toBeNull()
    expect(enveloppe(placementsServis([lot('L1', 1)]))).toBeNull()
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
    nature: 'fin_debut', criticite: 'souhaitable', justification: null, livrableAttendu: null, aConfirmer: false, etat: 'tenue', alerte: null, classeePar: null, cycle: null, entrePortefeuilles: true, ecartTrimestres: null, ecartJours: null,
    dateTenable: null, periodeSource: null, periodeCible: { debut: '2027-T1', fin: '2027-T1' }, sourcePortefeuille: null, sourceOrigine: null, ...extra,
  })
  const lotApi = (id: string, titre: string, d: number | null) => ({ id, titre, statut: 'a_planifier', livrables: null, dureeTrimestres: d, liens: [], statutsAtteignables: [], supprimable: true, alertes: [], periode: id.endsWith('L1') ? { debut: '2027-T1', fin: '2027-T1' } : { debut: '2027-T2', fin: '2027-T3' }, alertesDependances: [] })
  const lots = { initiative: 'INI-001', etape: 'en_instruction', modifiable: true, demarrage: '2027-T1', dureeTrimestres: 3, minimum: 3, reste: 0, lots: [lotApi('INI-001-L1', 'Un', 1), lotApi('INI-001-L2', 'Deux', 2)], consolidation: {} }
  const deps = { initiative: 'INI-001', modifiable: true, noeuds: [{ noeud: 'INI-001-L1', genre: 'lot', titre: 'Un', statut: 'a_planifier', dependDe: [dependance()], requisPar: [] }, { noeud: 'INI-001-L2', genre: 'lot', titre: 'Deux', statut: 'a_planifier', dependDe: [], requisPar: [] }], periodesEstimees: {} }

  const monter = async (sansPeriode = false, surchargeLots: object = {}) => {
    const { flushPromises, mount } = await import('@vue/test-utils')
    const { computed, onMounted, ref, watch } = await import('vue')
    const vi = (await import('vitest')).vi
    const { creerI18n } = await import('~/i18n/options')
    const { default: Carte } = await import('~/components/socle/Carte.vue')
    const { default: Pill } = await import('~/components/socle/Pill.vue')
    const { default: EtatVide } = await import('~/components/socle/EtatVide.vue')
    const { default: Onglet } = await import('~/components/fiches/OngletPlanning.vue')
    const ecrire = vi.fn(async () => ({}))
    // Voisin hors scénario : l'estimation vient du serveur, avec les dépendances (aucune lecture de l'objet voisin).
    const donneesDeps = sansPeriode ? { ...deps, noeuds: [{ ...deps.noeuds[0], dependDe: [dependance({ periodeCible: null })] }, deps.noeuds[1]], periodesEstimees: { 'INI-004': { debut: '2027-T1', fin: '2027-T2' } } } : deps
    const lire = vi.fn(async (c: string) => (c.endsWith('/lots') ? { ...lots, ...surchargeLots } : donneesDeps))
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    for (const [nom, f] of Object.entries({ computed, onMounted, ref, watch })) vi.stubGlobal(nom, f)
    const w = mount(Onglet, { props: { id: 'INI-001' }, global: { plugins: [creerI18n()], components: { Carte, Pill, EtatVide, IdLink }, stubs: { Chargement: true, Erreur: true, FormulaireDependance: true } } })
    await flushPromises()
    await flushPromises()
    return { w, ecrire, flushPromises, lire }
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
    const options = w.findAll('select.selecteur')[1]?.findAll('option').map((o) => o.text()) ?? []
    expect(options.length).toBeGreaterThanOrEqual(3)
    expect(options).toContain('2027 – 2028')
    expect(w.findAll('button.bloc.lot')).toHaveLength(2)
    await w.findAll('select.selecteur')[1]?.setValue('2028')
    expect(w.findAll('button.bloc.lot')).toHaveLength(0)
    expect(w.get('[role="status"]').text()).toContain('hors de cette période')
    w.unmount()
  })

  it('un projet lié hors scénario est placé par estimation (date souhaitée et durée), et relié au lot', async () => {
    const { w, lire } = await monter(true)
    const externe = w.get('.bloc.externe')
    expect(externe.classes()).toContain('estimee')
    expect(w.text()).toContain('période estimée')
    expect(w.findAll('svg.liens path.tenue').length).toBeGreaterThan(0)
    expect(lire).not.toHaveBeenCalledWith('objets/INI-004')
    w.unmount()
  })

  it('redimensionner : ← et → changent la durée du lot au clavier', async () => {
    const { w, ecrire, flushPromises } = await monter()
    // La première poignée est celle de la barre de l'initiative (sa taille) ; les suivantes sont celles des lots.
    const poignees = w.findAll('.poignee').slice(1)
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
  it('durée d\'une période en trimestres', () => {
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

describe('OngletPlanning : date de démarrage partagée et reste à découper', () => {
  const evenement = (type: string, x: number) => new MouseEvent(type, { clientX: x, button: 0, bubbles: true, cancelable: true })
  const lotApi = (id: string, d: number) => ({ id, titre: id, statut: 'a_planifier', livrables: null, dureeTrimestres: d, liens: [], statutsAtteignables: [], supprimable: true, alertes: [], periode: id.endsWith('L1') ? { debut: '2027-T1', fin: '2027-T1' } : { debut: '2027-T2', fin: '2027-T3' }, alertesDependances: [] })
  const base = { initiative: 'INI-001', etape: 'en_instruction', modifiable: true, demarrage: '2027-T1', dureeTrimestres: 3, minimum: 3, reste: 0, lots: [lotApi('INI-001-L1', 1), lotApi('INI-001-L2', 2)], consolidation: {} }

  const monter = async (lots: object) => {
    const { flushPromises, mount } = await import('@vue/test-utils')
    const { computed, onMounted, ref, watch } = await import('vue')
    const { vi } = await import('vitest')
    const { creerI18n } = await import('~/i18n/options')
    const { default: Carte } = await import('~/components/socle/Carte.vue')
    const { default: Pill } = await import('~/components/socle/Pill.vue')
    const { default: EtatVide } = await import('~/components/socle/EtatVide.vue')
    const { default: Onglet } = await import('~/components/fiches/OngletPlanning.vue')
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 400, width: 800, height: 400, toJSON: () => ({}) }) as DOMRect)
    const ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ lire: async (c: string) => (c.endsWith('/lots') ? lots : { initiative: 'INI-001', modifiable: true, noeuds: [], periodesEstimees: {} }), ecrire }))
    for (const [nom, f] of Object.entries({ computed, onMounted, ref, watch })) vi.stubGlobal(nom, f)
    const w = mount(Onglet, { props: { id: 'INI-001' }, global: { plugins: [creerI18n()], components: { Carte, Pill, EtatVide, IdLink }, stubs: { Chargement: true, Erreur: true, FormulaireDependance: true } } })
    await flushPromises()
    await flushPromises()
    return { w, ecrire, flushPromises }
  }

  it('la date de démarrage se choisit en haut : elle est enregistrée sur l\'initiative (partagée par toutes les vues)', async () => {
    const { w, ecrire, flushPromises } = await monter(base)
    const select = w.get('select.selecteur')
    expect((select.element as HTMLSelectElement).value).toBe('2027-T1')
    await select.setValue('2027-T3')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/definirDemarrage', 'POST', { id: 'INI-001', demarrage: '2027-T3' })
    w.unmount()
  })

  it('tirer la barre de l\'initiative décale le démarrage d\'un cran par trimestre', async () => {
    const { w, ecrire, flushPromises } = await monter(base)
    const barre = w.get('.bloc.enveloppe').element
    barre.dispatchEvent(evenement('pointerdown', 100))
    barre.dispatchEvent(evenement('pointermove', 300))
    barre.dispatchEvent(evenement('pointerup', 300))
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/definirDemarrage', 'POST', { id: 'INI-001', demarrage: '2027-T3' })
    w.unmount()
  })

  it('le reste à découper est dessiné à la suite des lots ; la taille totale est celle de l\'initiative', async () => {
    const { w } = await monter({ ...base, dureeTrimestres: 8, reste: 5 })
    expect(w.get('.bloc.reste .titre-bloc').text()).toBe('reste 5 T')
    expect(w.get('.bloc.enveloppe .titre-bloc').text()).toContain('8 trimestres')
    expect(w.get('.bloc.fantome').text()).toContain('reste 5 T')
    w.unmount()
  })

  it('tirer le bord du reste règle la taille de l\'initiative, jamais sous la somme des lots', async () => {
    const { w, ecrire, flushPromises } = await monter({ ...base, dureeTrimestres: 8, reste: 5 })
    const poignee = w.get('.bloc.reste .poignee').element
    poignee.dispatchEvent(evenement('pointerdown', 100))
    poignee.dispatchEvent(evenement('pointermove', 300))
    poignee.dispatchEvent(evenement('pointerup', 300))
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/modifierObjet', 'POST', { id: 'INI-001', champs: { dureeTrimestres: 10 } })
    const encore = await monter({ ...base, dureeTrimestres: 8, reste: 5 })
    const p2 = encore.w.get('.bloc.reste .poignee').element
    p2.dispatchEvent(evenement('pointerdown', 500))
    p2.dispatchEvent(evenement('pointermove', -2000))
    p2.dispatchEvent(evenement('pointerup', -2000))
    await encore.flushPromises()
    expect(encore.ecrire).toHaveBeenLastCalledWith('commandes/modifierObjet', 'POST', { id: 'INI-001', champs: { dureeTrimestres: 3 } })
    w.unmount()
    encore.w.unmount()
  })

  it('sans lot, la barre est celle de la taille de l\'initiative et son bord la règle', async () => {
    const { w, ecrire, flushPromises } = await monter({ ...base, lots: [], dureeTrimestres: 2, minimum: 1 })
    expect(w.get('.bloc.enveloppe .titre-bloc').text()).toContain('2 trimestres')
    const poignee = w.get('span.poignee').element
    poignee.dispatchEvent(evenement('pointerdown', 100))
    poignee.dispatchEvent(evenement('pointermove', 200))
    poignee.dispatchEvent(evenement('pointerup', 200))
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/modifierObjet', 'POST', { id: 'INI-001', champs: { dureeTrimestres: 3 } })
    w.unmount()
  })
})

describe('OngletPlanning : projets liés hors de la période affichée', () => {
  const lotApi = (id: string, d: number) => ({ id, titre: id, statut: 'a_planifier', livrables: null, dureeTrimestres: d, liens: [], statutsAtteignables: [], supprimable: true, alertes: [], periode: { debut: '2024-T1', fin: '2024-T3' }, alertesDependances: [] })
  const monter = async (ecrire: (...a: unknown[]) => Promise<unknown>) => {
    const { flushPromises, mount } = await import('@vue/test-utils')
    const { computed, onMounted, ref, watch } = await import('vue')
    const { vi } = await import('vitest')
    const { creerI18n } = await import('~/i18n/options')
    const { default: Carte } = await import('~/components/socle/Carte.vue')
    const { default: Pill } = await import('~/components/socle/Pill.vue')
    const { default: EtatVide } = await import('~/components/socle/EtatVide.vue')
    const { default: Onglet } = await import('~/components/fiches/OngletPlanning.vue')
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 400, width: 800, height: 400, toJSON: () => ({}) }) as DOMRect)
    const lots = { initiative: 'INI-001', etape: 'en_instruction', modifiable: true, demarrage: '2024-T1', dureeTrimestres: 3, minimum: 3, reste: 0, lots: [lotApi('INI-001-L1', 3)], consolidation: {} }
    const deps = { initiative: 'INI-001', modifiable: true, noeuds: [{ noeud: 'INI-001-L1', genre: 'lot', titre: 'L1', statut: 'a_planifier', requisPar: [], dependDe: [dep({ cibleInitiative: 'INI-004', periodeCible: { debut: '2026-T3', fin: '2026-T4' } })] }], periodesEstimees: {} }
    vi.stubGlobal('useApi', () => ({ lire: async (c: string) => (c.endsWith('/lots') ? lots : c.endsWith('/dependances') ? deps : { objet: {} }), ecrire }))
    for (const [nom, f] of Object.entries({ computed, onMounted, ref, watch })) vi.stubGlobal(nom, f)
    const w = mount(Onglet, { props: { id: 'INI-001' }, global: { plugins: [creerI18n()], components: { Carte, Pill, EtatVide, IdLink }, stubs: { Chargement: true, Erreur: true, FormulaireDependance: true } } })
    await flushPromises()
    await flushPromises()
    return { w, flushPromises }
  }

  it('un projet lié après la période est un bloc au bord droit avec sa date, et le lien est tracé jusqu\'à lui', async () => {
    const { w } = await monter(async () => ({}))
    const bloc = w.get('.bloc.externe.hors-periode')
    expect(bloc.text()).toContain('INI-004')
    expect(bloc.text()).toContain('2026-T3')
    expect(w.findAll('svg.liens path').length).toBeGreaterThan(0)
    w.unmount()
  })

  it('une écriture refusée est signalée en haut du planning (la barre reprend sa taille)', async () => {
    const { w, flushPromises } = await monter(async () => { throw { data: { erreur: { code: 'validation' } }, statusCode: 400 } })
    const poignee = w.findAll('span.poignee').slice(1)[0]?.element as HTMLElement
    const ev = (type: string, x: number) => new MouseEvent(type, { clientX: x, button: 0, bubbles: true, cancelable: true })
    poignee.dispatchEvent(ev('pointerdown', 100))
    poignee.dispatchEvent(ev('pointermove', 200))
    poignee.dispatchEvent(ev('pointerup', 200))
    await flushPromises()
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.findAll('span.poignee').slice(1)[0]?.attributes('aria-valuenow')).toBe('3')
    w.unmount()
  })
})
