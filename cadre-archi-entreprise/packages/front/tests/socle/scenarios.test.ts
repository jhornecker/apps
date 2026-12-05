import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import FormulaireScenario from '~/components/scenarios/FormulaireScenario.vue'
import ListeScenarios from '~/components/scenarios/ListeScenarios.vue'
import ClichesRoadmap from '~/components/scenarios/ClichesRoadmap.vue'
import CompositionRoadmap from '~/components/scenarios/CompositionRoadmap.vue'
import PanneauScenario from '~/components/scenarios/PanneauScenario.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { creerI18n } from '~/i18n/options'
import { couleurEtatRoadmap, ecartSigne, couleurStatutScenario, selectionEnCorps, selectionEnRequete, statutsScenarioAtteignables, type RoadmapApi, type VueScenarioApi } from '~/utils/scenarios'
import { configurationDe } from '~/utils/fiches/configuration'
import { estId, typeDeId } from '~/utils/ids'
import { rubriqueDeType } from '~/utils/menu'
import { CHAMPS_EDITION } from '~/utils/edition'
import { trimestresProposes } from '~/utils/trimestres'

const i18n = creerI18n()
const PARAM = { origines: [], portefeuilles: [{ code: 'digital', libelle: 'Digital', proprietaire: null, instance: null, plafondP1: null }, { code: 'finance', libelle: 'Finance', proprietaire: null, instance: null, plafondP1: null }], erreur: null, source: 'fichier' }

const vue = (surcharge: Partial<VueScenarioApi> = {}): VueScenarioApi => ({
  scenario: { id: 'SCN-001', titre: 'Scénario A', statut: 'brouillon', portefeuille: 'digital', eluPar: null },
  lignes: [{ lot: 'INI-001-L1', initiative: 'INI-001', titreInitiative: 'Portail', titreLot: 'Commande', debut: '2027-T3', duree: 2, periode: { debut: '2027-T3', fin: '2027-T4' } }],
  bac: [{ cle: 'INI-002', initiative: 'INI-002', titre: null, statut: 'a_planifier', implicite: true, titreInitiative: 'ERP' }],
  alertes: [{ code: 'hors_horizon', lot: 'INI-001-L1' }],
  plusieursElus: false, modifiable: true, election: null,
  ...surcharge,
})

describe('utilitaires des scénarios', () => {
  it('couleurs de statut, statuts atteignables (jamais elu), trimestres proposés', () => {
    expect(['brouillon', 'soumis', 'elu', 'archive'].map(couleurStatutScenario)).toEqual(['brouillon', 'attente', 'conforme', 'brouillon'])
    expect(statutsScenarioAtteignables('brouillon')).toEqual(['soumis', 'archive'])
    expect(statutsScenarioAtteignables('soumis')).toEqual(['brouillon', 'archive'])
    expect(statutsScenarioAtteignables('elu')).toEqual([])
    expect(statutsScenarioAtteignables('archive')).toEqual([])
    expect(trimestresProposes({ annee: 2026, trimestre: 4 }, 3)).toEqual(['2026-T4', '2027-T1', '2027-T2'])
    expect(trimestresProposes({ annee: 2026, trimestre: 4 }, 2, ['2030-T1'])).toEqual(['2026-T4', '2027-T1', '2030-T1'])
  })
  it('écart signé : plus, moins, zéro', () => {
    expect([2, -1, 0].map(ecartSigne)).toEqual(['+2', '−1', '0'])
  })
  it('un ID de scénario est reconnu, mène à la rubrique Scénarios, et la fiche est configurée', () => {
    expect(estId('SCN-DIG-B')).toBe(true)
    expect(typeDeId('SCN-001')).toBe('scenario')
    expect(rubriqueDeType('scenario')?.route).toBe('/scenarios')
    expect(configurationDe('scenario').sections.map((s) => s.type)).toEqual(['elit'])
    expect(CHAMPS_EDITION.scenario.map((c) => c.cle)).toEqual(['titre', 'tags', 'corps'])
  })
})

const monterAvec = (composant: object, props: object, global: object = {}) =>
  mount(composant, { props, global: { plugins: [i18n], components: { Carte, EtatVide }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, Chargement: true, Erreur: true }, ...global } })

describe('écrans des scénarios', () => {
  const lire = vi.fn()
  const ecrire = vi.fn(async (): Promise<unknown> => ({ id: 'SCN-002' }))
  let roles: string[] = ['architecte']
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => PARAM), charger: async () => undefined, libelle: (c: string) => (c === 'digital' ? 'Digital' : c) }))
    vi.stubGlobal('navigateTo', vi.fn())
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('liste : un scénario par ligne, statut en texte, alertes, élu par ; filtre par portefeuille relu', async () => {
    lire.mockResolvedValue([
      { id: 'SCN-001', titre: 'A', statut: 'elu', portefeuille: 'digital', placements: 3, eluPar: 'DEC-001', alertes: 0 },
      { id: 'SCN-002', titre: 'B', statut: 'brouillon', portefeuille: 'finance', placements: 0, eluPar: null, alertes: 2 },
    ])
    const w = monterAvec(ListeScenarios, {})
    await flushPromises()
    const lignes = w.findAll('tbody tr')
    expect(lignes).toHaveLength(2)
    expect(lignes[0]?.text()).toContain('Élu')
    expect(lignes[0]?.find('a.id').text()).toBe('DEC-001')
    expect(lignes[1]?.text()).toContain('2 alerte(s)')
    await w.find('select').setValue('digital')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('scenarios?portefeuille=digital')
  })
  it('liste vide : état vide explicite ; le bouton de création n\'est pas proposé à un lecteur', async () => {
    lire.mockResolvedValue([])
    roles = ['lecteur']
    const w = monterAvec(ListeScenarios, {})
    await flushPromises()
    expect(w.text()).toContain('Aucun scénario')
    expect(w.find('button.plus').exists()).toBe(false)
  })
  it('ouvrir un scénario émet son ID', async () => {
    lire.mockResolvedValue([{ id: 'SCN-001', titre: 'A', statut: 'brouillon', portefeuille: 'digital', placements: 0, eluPar: null, alertes: 0 }])
    const w = monterAvec(ListeScenarios, {})
    await flushPromises()
    await w.find('tbody th button').trigger('click')
    expect(w.emitted('ouvrir')?.[0]).toEqual(['SCN-001'])
  })

  it('formulaire : refuse un titre vide sans appeler le serveur ; crée avec le mode choisi ; copie : liste du portefeuille', async () => {
    lire.mockResolvedValue([{ id: 'SCN-001', titre: 'A', statut: 'brouillon', portefeuille: 'digital', placements: 0, eluPar: null, alertes: 0 }])
    const w = monterAvec(FormulaireScenario, { portefeuille: 'digital' })
    await flushPromises()
    await w.find('form').trigger('submit')
    expect(w.text()).toContain('obligatoire')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('input[type="text"]').setValue('Scénario B')
    const selects = w.findAll('select')
    await selects[1]?.setValue('copie')
    await flushPromises()
    expect(w.text()).toContain('SCN-001 · A')
    await w.findAll('select')[2]?.setValue('SCN-001')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerScenario', 'POST', { portefeuille: 'digital', titre: 'Scénario B', mode: 'copie', copieDe: 'SCN-001' })
    expect(w.emitted('fait')?.[0]).toEqual(['SCN-002'])
  })
  it('formulaire : un refus du serveur s\'affiche, rien n\'est perdu', async () => {
    lire.mockResolvedValue([])
    ecrire.mockRejectedValueOnce({ statusCode: 400, data: { erreur: { code: 'validation', detail: 'copie_autre_portefeuille' } } })
    const w = monterAvec(FormulaireScenario, { portefeuille: 'digital' })
    await flushPromises()
    await w.find('input[type="text"]').setValue('X')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('même portefeuille')
    expect((w.find('input[type="text"]').element as HTMLInputElement).value).toBe('X')
  })

  it('panneau : placements, bac, alertes calculées par le serveur ; place, enregistre, retire, relit', async () => {
    lire.mockResolvedValue(vue())
    const w = monterAvec(PanneauScenario, { id: 'SCN-001', depart: { annee: 2026, trimestre: 4 } })
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('scenarios/SCN-001')
    expect(w.text()).toContain('2027-T3 → 2027-T4')
    expect(w.text()).toContain('Au-delà de l\'horizon de planification : INI-001-L1')
    expect(w.text()).toContain('lot unique de l\'initiative')
    await w.find('.bac button').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/placerLot', 'POST', { id: 'SCN-001', lot: 'INI-002', debut: '2026-T4', duree: 1 })
    const boutons = w.findAll('tbody button')
    await boutons[1]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/retirerPlacement', 'POST', { id: 'SCN-001', lot: 'INI-001-L1' })
  })
  it('panneau : un scénario élu est en lecture seule (aucun champ, aucun bouton de statut), avec le message', async () => {
    lire.mockResolvedValue(vue({ scenario: { id: 'SCN-001', titre: 'A', statut: 'elu', portefeuille: 'digital', eluPar: 'DEC-001' }, modifiable: false }))
    const w = monterAvec(PanneauScenario, { id: 'SCN-001' })
    await flushPromises()
    expect(w.text()).toContain('dupliquez-le')
    expect(w.find('tbody select').exists()).toBe(false)
    expect(w.findAll('button').map((b) => b.text())).toEqual(['Dupliquer'])
  })
  it('panneau : soumettre, proposer l\'élection (architecte), message de confirmation ; élection ouverte non doublée', async () => {
    lire.mockResolvedValue(vue())
    const w = monterAvec(PanneauScenario, { id: 'SCN-001' })
    await flushPromises()
    const textes = w.findAll('.entete button').map((b) => b.text())
    expect(textes).toEqual(['Soumettre à l\'instance', 'Archiver', 'Proposer l\'élection', 'Dupliquer'])
    await w.findAll('.entete button')[0]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/changerStatutScenario', 'POST', { id: 'SCN-001', vers: 'soumis' })
    await w.findAll('.entete button')[2]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/proposerElection', 'POST', { scenario: 'SCN-001' })
    expect(w.text()).toContain('Décision d\'élection créée')
    lire.mockResolvedValue(vue({ election: { decision: 'DEC-003', statut: 'brouillon' } }))
    const w2 = monterAvec(PanneauScenario, { id: 'SCN-001' })
    await flushPromises()
    expect(w2.text()).toContain('Élection proposée : décision DEC-003 (Brouillon)')
    expect(w2.findAll('.entete button').map((b) => b.text())).not.toContain('Proposer l\'élection')
  })
  it('panneau : le porteur ne propose pas l\'élection ; plusieurs élus : alerte', async () => {
    roles = ['porteur']
    lire.mockResolvedValue(vue({ plusieursElus: true }))
    const w = monterAvec(PanneauScenario, { id: 'SCN-001' })
    await flushPromises()
    expect(w.findAll('.entete button').map((b) => b.text())).not.toContain('Proposer l\'élection')
    expect(w.find('[role="alert"]').text()).toContain('Plusieurs scénarios')
  })
  it('panneau : un refus du serveur s\'affiche en clair', async () => {
    lire.mockResolvedValue(vue())
    ecrire.mockRejectedValueOnce({ statusCode: 409, data: { erreur: { code: 'etat_incompatible' } } })
    const w = monterAvec(PanneauScenario, { id: 'SCN-001' })
    await flushPromises()
    await w.find('.bac button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('pas dans un état')
  })
})

const roadmap = (surcharge: Partial<RoadmapApi> = {}): RoadmapApi => ({
  portefeuilles: [
    { portefeuille: 'digital', source: { type: 'scenario', id: 'SCN-001', statut: 'elu', titre: 'Référence' }, elu: 'SCN-001', alerte: null, placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 1 }] },
    { portefeuille: 'finance', source: { type: 'souhaite' }, elu: null, alerte: null, placements: [] },
  ],
  etat: 'non_arbitree', raisons: { simules: [], nonArbitres: ['finance'] }, composition: null,
  choix: [{ portefeuille: 'digital', scenarios: [{ id: 'SCN-001', titre: 'Référence', statut: 'elu' }, { id: 'SCN-002', titre: 'Variante', statut: 'brouillon' }] }, { portefeuille: 'finance', scenarios: [] }],
  ...surcharge,
})

describe('composition de la roadmap (F02)', () => {
  const lire = vi.fn()
  const ecrire = vi.fn(async (): Promise<unknown> => ({ id: 'CMP-2026-01' }))
  let roles: string[] = ['architecte']
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']
    lire.mockImplementation(async (chemin: string) => (chemin === 'cliches' ? [] : chemin === 'compositions' ? [{ id: 'CMP-2026-01', titre: 'Comité', auteur: 'a', date: '2026-11-30' }] : roadmap()))
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => PARAM), charger: async () => undefined, libelle: (c: string) => (c === 'digital' ? 'Digital' : c === 'finance' ? 'Finance' : c) }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('utilitaires : couleur d\'état, sélection en requête et en corps (le défaut est omis)', () => {
    expect((['officielle', 'simulee', 'non_arbitree'] as const).map(couleurEtatRoadmap)).toEqual(['conforme', 'derogation', 'attente'])
    expect(selectionEnRequete({ digital: 'SCN-002', finance: '', data: 'souhaite' })).toBe('digital:SCN-002,data:souhaite')
    expect(selectionEnCorps({ digital: 'SCN-002', finance: '' })).toEqual([{ portefeuille: 'digital', choix: 'SCN-002' }])
  })
  it('l\'état est toujours affiché, en texte, avec ce qui l\'explique ; un sélecteur par portefeuille', async () => {
    const w = monterAvec(CompositionRoadmap, {})
    await flushPromises()
    expect(w.find('[role="status"]').text()).toContain('Non arbitrée')
    expect(w.text()).toContain('Sans scénario élu : Finance')
    expect(w.findAll('tbody tr')).toHaveLength(2)
    expect(w.text()).toContain('Dates souhaitées (non arbitrées)')
    expect(w.text()).toContain('SCN-001 · Référence')
    expect(w.findAll('tbody select')[0]?.findAll('option').map((o) => o.attributes('value'))).toEqual(['', 'souhaite', 'SCN-001', 'SCN-002'])
  })
  it('changer un sélecteur relit une composition simulée (rien n\'est écrit) et l\'état change', async () => {
    const w = monterAvec(CompositionRoadmap, {})
    await flushPromises()
    lire.mockImplementation(async (chemin: string) => (chemin === 'cliches' ? [] : chemin === 'compositions' ? [] : roadmap({ etat: 'simulee', raisons: { simules: ['digital'], nonArbitres: ['finance'] } })))
    await w.findAll('tbody select')[0]?.setValue('SCN-002')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('roadmap?selection=digital%3ASCN-002')
    expect(w.find('[role="status"]').text()).toContain('Simulée')
    expect(w.text()).toContain('Affichent autre chose que leur scénario élu : Digital')
    expect(ecrire).not.toHaveBeenCalled()
    await w.findAll('button').find((b) => b.text().includes('par défaut'))?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('roadmap')
  })
  it('enregistrer : titre obligatoire, envoie les choix non défaut, affiche l\'ID à partager', async () => {
    const w = monterAvec(CompositionRoadmap, {})
    await flushPromises()
    await w.findAll('tbody select')[0]?.setValue('SCN-002')
    await flushPromises()
    await w.find('form.enregistrer').trigger('submit')
    expect(w.find('[role="alert"]').text()).toContain('obligatoire')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('form.enregistrer input').setValue('Comité DSI')
    await w.find('form.enregistrer').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/enregistrerComposition', 'POST', { titre: 'Comité DSI', selection: [{ portefeuille: 'digital', choix: 'SCN-002' }] })
    expect(w.find('[role="status"]:not(.etat)').text()).toContain('CMP-2026-01')
  })
  it('ouvrir une composition enregistrée relit par son ID ; un lecteur ne peut pas enregistrer', async () => {
    roles = ['lecteur']
    const w = monterAvec(CompositionRoadmap, {})
    await flushPromises()
    expect(w.find('form.enregistrer').exists()).toBe(false)
    lire.mockImplementation(async (chemin: string) => (chemin === 'cliches' ? [] : chemin === 'compositions' ? [{ id: 'CMP-2026-01', titre: 'Comité', auteur: 'a', date: '2026-11-30' }] : roadmap({ composition: { id: 'CMP-2026-01', titre: 'Comité' } })))
    const sel = w.findAll('select').at(-1)
    await sel?.setValue('CMP-2026-01')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('roadmap?composition=CMP-2026-01')
    expect(w.text()).toContain('CMP-2026-01 · Comité')
  })
  it('choix inutilisable : le défaut est affiché avec son avertissement', async () => {
    lire.mockImplementation(async (chemin: string) => (chemin === 'cliches' ? [] : chemin === 'compositions' ? [] : roadmap({ portefeuilles: [{ portefeuille: 'digital', source: { type: 'scenario', id: 'SCN-001', statut: 'elu', titre: 'R' }, elu: 'SCN-001', alerte: 'choix_invalide', placements: [] }] })))
    const w = monterAvec(CompositionRoadmap, {})
    await flushPromises()
    expect(w.text()).toContain('Choix inutilisable')
  })
  it('aucun portefeuille : état vide explicite, l\'état reste affiché', async () => {
    lire.mockImplementation(async (chemin: string) => (chemin === 'cliches' ? [] : chemin === 'compositions' ? [] : roadmap({ portefeuilles: [], etat: 'officielle', raisons: { simules: [], nonArbitres: [] }, choix: [] })))
    const w = monterAvec(CompositionRoadmap, {})
    await flushPromises()
    expect(w.text()).toContain('Aucun portefeuille à composer')
    expect(w.find('[role="status"]').text()).toContain('Officielle')
  })
})

describe('clichés et comparaison (F03)', () => {
  const lire = vi.fn()
  const ecrire = vi.fn(async (): Promise<unknown> => ({ id: 'CLI-2026-01' }))
  let roles: string[] = ['architecte']
  const comparaison = () => ({
    cliche: { id: 'CLI-2026-01', date: '2026-12-01', auteur: 'a.durand', motif: 'Comité DSI', etat: 'non_arbitree' },
    comparaison: {
      apparus: [{ lot: 'INI-003', portefeuille: 'digital', debut: '2027-T1', duree: 1, fin: '2027-T1' }],
      disparus: [],
      glisses: [{ lot: 'INI-001-L1', avant: { portefeuille: 'digital', debut: '2027-T1', duree: 1, fin: '2027-T1' }, apres: { portefeuille: 'digital', debut: '2027-T3', duree: 1, fin: '2027-T3' }, ecartDebut: 2, ecartFin: 2 }],
      inchanges: 4, etat: { avant: 'non_arbitree', apres: 'simulee' },
    },
  })
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); roles = ['architecte']
    lire.mockImplementation(async (chemin: string) => (chemin === 'cliches' ? [{ id: 'CLI-2026-01', date: '2026-12-01', auteur: 'a.durand', motif: 'Comité DSI', etat: 'non_arbitree' }] : comparaison()))
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => PARAM), charger: async () => undefined, libelle: (c: string) => (c === 'digital' ? 'Digital' : c) }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('liste les clichés avec leur motif et leur état figé ; aucune action de modification ni de suppression', async () => {
    const w = monterAvec(ClichesRoadmap, { choix: {}, composition: '' })
    await flushPromises()
    expect(w.findAll('tbody tr')).toHaveLength(1)
    expect(w.text()).toContain('Comité DSI')
    expect(w.text()).toContain('Non arbitrée')
    expect(w.findAll('button').map((b) => b.text())).toEqual(['Figer la roadmap affichée', 'Comparer à la roadmap affichée'])
  })
  it('figer : motif obligatoire (aucun appel sans lui) ; envoie la sélection affichée ; confirme l\'ID', async () => {
    const w = monterAvec(ClichesRoadmap, { choix: { digital: 'SCN-002', finance: '' }, composition: '' })
    await flushPromises()
    await w.find('form').trigger('submit')
    expect(w.find('[role="alert"]').text()).toContain('motif est obligatoire')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('input').setValue('  Comité DSI de décembre ')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerCliche', 'POST', { motif: 'Comité DSI de décembre', selection: [{ portefeuille: 'digital', choix: 'SCN-002' }] })
    expect(w.find('[role="status"]').text()).toContain('CLI-2026-01')
  })
  it('figer depuis une composition enregistrée envoie son ID', async () => {
    const w = monterAvec(ClichesRoadmap, { choix: {}, composition: 'CMP-2026-01' })
    await flushPromises()
    await w.find('input').setValue('Motif')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerCliche', 'POST', { motif: 'Motif', composition: 'CMP-2026-01' })
  })
  it('seul l\'architecte fige', async () => {
    roles = ['porteur']
    const w = monterAvec(ClichesRoadmap, { choix: {}, composition: '' })
    await flushPromises()
    expect(w.find('form').exists()).toBe(false)
  })
  it('comparer : ce qui a glissé (écart signé), apparu, disparu, état et lots inchangés', async () => {
    const w = monterAvec(ClichesRoadmap, { choix: { digital: 'SCN-002' }, composition: '' })
    await flushPromises()
    await w.findAll('tbody button')[0]?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenLastCalledWith('cliches/CLI-2026-01/comparaison?selection=digital%3ASCN-002')
    const texte = w.find('.comparaison').text()
    expect(texte).toContain('INI-001-L1 : 2027-T1 → 2027-T1 → 2027-T3 → 2027-T3 (+2 trimestre(s))')
    expect(texte).toContain('INI-003 (Digital) : 2027-T1 → 2027-T1')
    expect(texte).toContain('État : Non arbitrée → Simulée')
    expect(texte).toContain('4 lot(s) inchangé(s)')
    expect(texte).toContain('Aucun')
  })
})
