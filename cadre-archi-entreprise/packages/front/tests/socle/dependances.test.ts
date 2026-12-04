import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import BlocDependancesNonTenues from '~/components/dependances/BlocDependancesNonTenues.vue'
import FormulaireDependance from '~/components/dependances/FormulaireDependance.vue'
import LigneDependance from '~/components/dependances/LigneDependance.vue'
import SectionDependances from '~/components/dependances/SectionDependances.vue'
import AlertesValidation from '~/components/validation/AlertesValidation.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { arbitrable, idFicheDe, initiativesArbitrage, type DependanceApi, type DependancesInitiativeApi } from '~/utils/dependances'
import { couleurNiveauAlerte } from '~/utils/statuts'

const i18n = creerI18n()
const dep = (surcharge: Partial<DependanceApi> = {}): DependanceApi => ({
  id: 'INI-001-L1>INI-041', source: 'INI-001-L1', sourceInitiative: 'INI-001', sourceGenre: 'lot', sourceTitre: 'Souscription', cible: 'INI-041', cibleType: 'noeud', cibleResolue: 'INI-041-L2',
  cibleInitiative: 'INI-041', cibleTitre: 'Nouvel ERP', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, aConfirmer: false, etat: 'non_tenue',
  alerte: { code: 'prerequis_non_tenu', niveau: 'rouge' }, classeePar: null, cycle: null, entrePortefeuilles: true, ecartTrimestres: 2, ecartJours: 180, dateTenable: '2027-T4',
  periodeSource: { debut: '2027-T2', fin: '2027-T2' }, periodeCible: { debut: '2027-T2', fin: '2027-T3' }, sourcePortefeuille: 'digital', sourceOrigine: 'metier', ...surcharge,
})
const section = (surcharge: Partial<DependancesInitiativeApi> = {}): DependancesInitiativeApi => ({
  initiative: 'INI-001', modifiable: true, periodesEstimees: {},
  noeuds: [
    { noeud: 'INI-001', genre: 'initiative', titre: 'Portail', statut: 'en_cours', dependDe: [], requisPar: [dep({ id: 'INI-050>INI-001', source: 'INI-050', sourceInitiative: 'INI-050', sourceTitre: 'Reporting', cible: 'INI-001', cibleTitre: 'Portail', alerte: null, etat: 'tenue', ecartTrimestres: 0 })] },
    { noeud: 'INI-001-L1', genre: 'lot', titre: 'Souscription', statut: 'planifie', dependDe: [dep()], requisPar: [] },
  ],
  ...surcharge,
})
const stubs = { IdLink: { props: ['id', 'titre'], template: '<a class="id">{{ id }}{{ titre ? " " + titre : "" }}</a>' }, Chargement: true, Erreur: true, ReferenceRecherche: true, BoutonProposerArbitrage: { template: '<button class="arbitrage">Proposer un arbitrage</button>' } }
const monter = (composant: object, props: object) => mount(composant, { props, global: { plugins: [i18n], components: { Carte, Pill, EtatVide }, stubs } })

describe('utilitaires des dépendances', () => {
  it('couleur par niveau ; lot → fiche de son initiative', () => {
    expect(['rouge', 'orange', 'x'].map(couleurNiveauAlerte)).toEqual(['ecart', 'attente', 'brouillon'])
    expect(idFicheDe('INI-009-L3')).toBe('INI-009')
    expect(idFicheDe('INI-009')).toBe('INI-009')
    expect(idFicheDe('DEC-004')).toBe('DEC-004')
  })
  it('l\'arbitrage n\'est proposé que sur une alerte non classée vers une autre initiative', () => {
    expect(arbitrable(dep())).toBe(true)
    expect(initiativesArbitrage(dep())).toEqual(['INI-001', 'INI-041'])
    expect(arbitrable(dep({ classeePar: 'DEC-010' }))).toBe(false)
    expect(arbitrable(dep({ alerte: null }))).toBe(false)
    expect(arbitrable(dep({ cibleInitiative: null, cibleType: 'decision' }))).toBe(false)
    expect(arbitrable(dep({ etat: 'cycle' }))).toBe(false)
    expect(initiativesArbitrage(dep({ cibleInitiative: 'INI-001' }))).toBeNull()
  })
})

describe('LigneDependance', () => {
  it('montre la cible cliquable, la nature, la criticité, l\'alerte, l\'écart et l\'arbitrage', () => {
    const w = monter(LigneDependance, { dependance: dep(), sens: 'depend_de', modifiable: true })
    expect(w.find('a.id').text()).toContain('INI-041 Nouvel ERP')
    expect(w.text()).toContain('Prérequis non tenu')
    expect(w.text()).toContain('entre portefeuilles')
    expect(w.text()).toContain('écart 2 trimestres, tenable dès 2027-T4')
    expect(w.find('button.arbitrage').exists()).toBe(true)
    expect(w.text()).toContain('Retirer')
  })
  it('« requis par » montre la source et aucun geste de retrait', () => {
    const w = monter(LigneDependance, { dependance: dep({ alerte: null, etat: 'tenue' }), sens: 'requis_par', modifiable: true })
    expect(w.find('a.id').text()).toContain('INI-001')
    expect(w.text()).not.toContain('Retirer')
    expect(w.find('button.arbitrage').exists()).toBe(false)
  })
  it('une alerte classée cite sa décision et ne propose pas d\'arbitrage ; un cycle montre son chemin', () => {
    const classee = monter(LigneDependance, { dependance: dep({ classeePar: 'DEC-010' }), sens: 'depend_de' })
    expect(classee.text()).toContain('classée par')
    expect(classee.find('button.arbitrage').exists()).toBe(false)
    const cycle = monter(LigneDependance, { dependance: dep({ etat: 'cycle', alerte: { code: 'cycle', niveau: 'rouge' }, cycle: ['A', 'B', 'A'] }), sens: 'depend_de' })
    expect(cycle.text()).toContain('cycle : A → B → A')
  })
  it('émet le retrait', async () => {
    const w = monter(LigneDependance, { dependance: dep(), sens: 'depend_de', modifiable: true })
    await w.find('button.retirer').trigger('click')
    expect(w.emitted('retirer')?.[0]?.[0]).toMatchObject({ cible: 'INI-041' })
  })
})

describe('SectionDependances', () => {
  const lire = vi.fn()
  const ecrire = vi.fn(async () => ({}))
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear()
    lire.mockResolvedValue(section())
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('affiche « dépend de » et « requis par » par nœud, avec clic vers la cible', async () => {
    const w = monter(SectionDependances, { id: 'INI-001' })
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('objets/INI-001/dependances')
    expect(w.findAll('section.noeud')).toHaveLength(2)
    expect(w.text()).toContain('Dépend de')
    expect(w.text()).toContain('Requis par')
    expect(w.findAll('li.dependance')).toHaveLength(2)
    expect(w.text()).toContain('INI-050 Reporting')
    expect(w.text()).toContain('Personne n\'en dépend.')
  })
  it('sans dépendance : état vide ; lecteur : pas de geste d\'ajout', async () => {
    lire.mockResolvedValue({ initiative: 'INI-001', modifiable: false, noeuds: [{ noeud: 'INI-001', genre: 'implicite', titre: 'P', statut: 'a_planifier', dependDe: [], requisPar: [] }] })
    const w = monter(SectionDependances, { id: 'INI-001' })
    await flushPromises()
    expect(w.text()).toContain('Aucune dépendance déclarée ni reçue.')
    expect(w.text()).not.toContain('Ajouter une dépendance')
  })
  it('le retrait appelle la commande puis recharge', async () => {
    const w = monter(SectionDependances, { id: 'INI-001' })
    await flushPromises()
    await w.find('button.retirer').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/retirerDependance', 'POST', { source: 'INI-001-L1', cible: 'INI-041' })
    expect(lire).toHaveBeenCalledTimes(2)
  })
  it('lecture en échec : état d\'erreur, jamais de plantage', async () => {
    lire.mockRejectedValue(new Error('x'))
    const w = monter(SectionDependances, { id: 'INI-001' })
    await flushPromises()
    expect(w.findComponent({ name: 'Erreur' }).exists() || w.html().includes('erreur')).toBe(true)
  })
})

describe('FormulaireDependance', () => {
  const lire = vi.fn(async () => [{ id: 'INI-041-L1', titre: 'Socle' }])
  const ecrire = vi.fn(async () => ({}))
  beforeEach(() => {
    ecrire.mockClear()
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const RefStub = { props: ['modelValue'], emits: ['update:modelValue'], template: '<input class="ref" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">' }
  const formulaire = () => mount(FormulaireDependance, { props: { initiative: 'INI-001', noeuds: section().noeuds }, global: { plugins: [i18n], stubs: { ReferenceRecherche: RefStub } } })

  it('enregistre la dépendance déclarée : source, cible, nature, criticité', async () => {
    const w = formulaire()
    await w.find('input.ref').setValue('INI-041')
    await flushPromises()
    await w.find('select[id$="-nature"]').setValue('livrable')
    await w.find('input[id$="-livrable"]').setValue('API factures')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/declarerDependance', 'POST', { source: 'INI-001', cible: 'INI-041', nature: 'livrable', criticite: 'bloquante', livrableAttendu: 'API factures' })
    expect(w.emitted('fait')).toHaveLength(1)
  })
  it('rien n\'est envoyé tant qu\'aucune cible n\'est retenue ; un refus du serveur s\'affiche', async () => {
    const w = formulaire()
    await w.find('form').trigger('submit')
    expect(ecrire).not.toHaveBeenCalled()
    ecrire.mockRejectedValueOnce({ data: { erreur: { code: 'lien_vers_soi_meme' } } })
    await w.find('input.ref').setValue('INI-001')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
  })
})

describe('BlocDependancesNonTenues (Flash)', () => {
  const lire = vi.fn()
  beforeEach(() => {
    lire.mockReset()
    vi.stubGlobal('useApi', () => ({ lire }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: ['metier', 'dsi'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }], erreur: null, source: 'defaut' })), charger: async () => undefined, libelle: (c: string) => (c === 'digital' ? 'Digital' : c) }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('liste les dépendances non tenues avec leur source, et filtre par portefeuille et origine', async () => {
    lire.mockResolvedValue({ dependances: [dep(), dep({ id: 'b', source: 'INI-002-L1', alerte: { code: 'prerequis_non_tenu', niveau: 'orange' } })], rouges: 1, oranges: 1, classees: 1 })
    const w = monter(BlocDependancesNonTenues, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('dependances/non-tenues')
    expect(w.findAll('li.dependance')).toHaveLength(2)
    expect(w.text()).toContain('1 rouge(s), 1 orange(s)')
    expect(w.text()).toContain('1 classée(s) par une décision de dérogation')
    await w.findAll('select')[0]?.setValue('digital')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('dependances/non-tenues?portefeuille=digital')
    await w.findAll('select')[1]?.setValue('dsi')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('dependances/non-tenues?portefeuille=digital&origine=dsi')
  })
  it('sans dépendance non tenue : état vide', async () => {
    lire.mockResolvedValue({ dependances: [], rouges: 0, oranges: 0, classees: 0 })
    const w = monter(BlocDependancesNonTenues, {})
    await flushPromises()
    expect(w.text()).toContain('Aucune dépendance non tenue.')
  })
})

describe('alertes de dépendances dans l\'onglet Validation', () => {
  beforeEach(() => {
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  it('cite la cible (« Dépendance INI-041 non tenue »), garde deux alertes de même code, propose l\'arbitrage et signale la dérogation', () => {
    const alertes = [
      { code: 'prerequis_non_tenu', niveau: 'rouge' as const, cible: 'INI-041' },
      { code: 'prerequis_non_tenu', niveau: 'orange' as const, cible: 'INI-050', classeePar: 'DEC-010' },
    ]
    const w = mount(AlertesValidation, { props: { alertes, initiative: 'INI-001' }, global: { plugins: [i18n], components: { Carte }, stubs } })
    expect(w.findAll('li.alerte')).toHaveLength(2)
    expect(w.text()).toContain('Dépendance INI-041 non tenue')
    expect(w.text()).toContain('classée par DEC-010')
    expect(w.findAll('button.arbitrage')).toHaveLength(1)
  })
  it('une alerte de validation garde son texte et n\'a pas d\'arbitrage', () => {
    const w = mount(AlertesValidation, { props: { alertes: [{ code: 'porte_b_sans_avis', niveau: 'rouge' as const }], initiative: 'INI-001' }, global: { plugins: [i18n], components: { Carte }, stubs } })
    expect(w.findAll('li.alerte')).toHaveLength(1)
    expect(w.find('button.arbitrage').exists()).toBe(false)
  })
})
