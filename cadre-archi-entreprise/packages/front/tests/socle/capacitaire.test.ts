import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import BandeTransverseCompacte from '~/components/capacite/BandeTransverseCompacte.vue'
import CapaciteRoadmap from '~/components/capacite/CapaciteRoadmap.vue'
import VueSquads from '~/components/capacite/VueSquads.vue'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import PagePlanification from '~/pages/planification.vue'
import PageRoadmap from '~/pages/roadmap.vue'
import { creerI18n } from '~/i18n/options'
import {
  barreEngagement, classeVerdict, echelleBande, moisDepuis, segmentsTrimestre, texteInsightCapacite,
  type BandeCapaciteApi, type BlocSquadApi, type LigneSquadApi, type VueCapacitaireRoadmapApi, type VueCapacitaireSquadsApi,
} from '~/utils/capacitaire'
import { estVue, VUES } from '~/utils/planification'
import { estVueRoadmap, VUES_ROADMAP } from '~/utils/roadmap'

const i18n = creerI18n()
const T = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
const IdLink = { props: ['id', 'titre'], template: '<a class="id">{{ id }}</a>' }
const NuxtLink = { props: ['to'], template: '<a :href="to"><slot /></a>' }
const monter = (composant: object, props: object, global: object = {}) =>
  mount(composant, { props, global: { plugins: [i18n], components: { Carte, EtatVide, Pill }, stubs: { IdLink, NuxtLink, Chargement: true, Erreur: true }, ...global } })
const lib = (q: string): string => q

describe('utils capacitaire : géométrie et phrases, aucun calcul métier', () => {
  const trim = (besoin: number, nominal: number, etendue: number, excedent = 0) => ({ besoin, capaciteNominale: nominal, capaciteEtendue: etendue, excedent })
  it('échelle : la plus grande valeur affichée, au moins 1', () => {
    expect(echelleBande([] as never)).toBe(1)
    expect(echelleBande([{ ...trim(3, 5, 7) }, { ...trim(9, 5, 7, 2) }] as never)).toBe(9)
    expect(echelleBande([{ ...trim(0, 0, 0) }] as never)).toBe(1)
  })
  it('segments empilés : nominal utilisé, inoccupé, extension, hors capacité, d’après les chiffres du serveur', () => {
    expect(segmentsTrimestre(trim(3, 5, 7), 10)).toEqual({ utilise: 0.3, inoccupe: 0.2, extension: 0, horsCapacite: 0, plafond: 0.7, besoin: 0.3 })
    const s = segmentsTrimestre(trim(9, 5, 7, 2), 10)
    expect(s).toMatchObject({ utilise: 0.5, inoccupe: 0, extension: 0.2, horsCapacite: 0.2, plafond: 0.7, besoin: 0.9 })
    expect(segmentsTrimestre(trim(1, 0, 0), 0)).toMatchObject({ utilise: 0, plafond: 0 })
  })
  it('mois depuis janvier de l’année de départ ; barre d’engagement : minimum plein puis période libérable, tronquée aux bords', () => {
    expect(moisDepuis(2027, '2027-01')).toBe(0)
    expect(moisDepuis(2027, '2028-06')).toBe(17)
    expect(barreEngagement(2027, { code: 'D3', debut: '2027-07', finEffective: '2028-12', etat: 'engagee' }, 12)).toEqual({ code: 'D3', etat: 'engagee', x: 25, minimum: 50, libre: 25 })
    expect(barreEngagement(2027, { code: 'D1', debut: '2026-01', finEffective: '2027-06', etat: 'engagee' }, 12)).toMatchObject({ x: 0, minimum: 0, libre: 25 })
    expect(barreEngagement(2027, { code: 'D9', debut: '2030-01', finEffective: '2030-12', etat: 'proposee' }, 12)).toBeNull()
    expect(barreEngagement(2027, { code: 'D8', debut: '2025-01', finEffective: '2025-12', etat: 'proposee' }, 12)).toBeNull()
  })
  it('couleurs de verdict : mêmes que l’écran de capacité', () => {
    expect([classeVerdict('nominal'), classeVerdict('etendu'), classeVerdict('ne_rentre_pas')]).toEqual(['conforme', 'attente', 'ecart'])
  })
  it('phrase d’un insight : trimestres, portefeuille et listes composés ; code inconnu affiché tel quel', () => {
    const tr = { t: (c: string, p?: Record<string, unknown>) => i18n.global.t(c, p ?? {}), te: (c: string) => i18n.global.te(c), trimestre: (q: string) => `T${q.slice(6)} ${q.slice(0, 4)}`, portefeuille: (c: string) => c.toUpperCase(), nombre: (v: number) => String(v), montant: (v: number) => `${String(v)} €` }
    expect(texteInsightCapacite({ code: 'capa_ne_rentre_pas', ton: 'alerte', params: { portefeuille: 'digital', trimestres: ['2027-T4'], pic: 9 } }, 'capacite.roadmap.insight', tr)).toBe('DIGITAL : ne rentre pas (T4 2027), pic de 9 personnes')
    expect(texteInsightCapacite({ code: 'capa_decaler', ton: 'info', params: { portefeuille: 'digital', initiatives: ['INI-003', 'INI-004'] } }, 'capacite.roadmap.insight', tr)).toBe('DIGITAL : décaler INI-003, INI-004, les moins prioritaires')
    expect(texteInsightCapacite({ code: 'bandeau_cout', ton: 'neutre', params: { cout: 1650000 } }, 'capacite.squads.insight', tr)).toBe('Coût projeté : 1650000 €')
    expect(texteInsightCapacite({ code: 'inconnu', ton: 'neutre', params: {} }, 'capacite.squads.insight', tr)).toBe('inconnu')
  })
  it('sans extension, les vues par défaut sont inchangées : deux vues, la vue capacitaire est inconnue', () => {
    expect(VUES).toEqual(['simplifiee', 'dependances'])
    expect(VUES_ROADMAP).toEqual(['simplifiee', 'dependances'])
    expect(estVue('capacitaire')).toBe(false)
    expect(estVueRoadmap('capacitaire')).toBe(false)
    expect(estVue('capacitaire', true)).toBe(true)
    expect(estVueRoadmap('capacitaire', true)).toBe(true)
  })
})

const bloc = (cle: string, debut: string, duree: number, extra: Partial<BlocSquadApi> = {}): BlocSquadApi => ({
  cle, initiative: cle.replace(/-L\d+$/, ''), titreInitiative: `Initiative ${cle}`, titreLot: null, debut, duree, priorite: 'p1', rang: null, chargeJh: 440, dev: 2.5, relais: [], voie: 0, ...extra,
})
const ligne = (code: string, numero: number, blocs: BlocSquadApi[], extra: Partial<LigneSquadApi> = {}): LigneSquadApi => ({
  code, numero, origine: 'enveloppe', etat: null, empruntee: false, occupation: 0.88, pic: 1, voies: 1,
  parTrimestre: T.map((q) => ({ trimestre: q, charge: 2.5, nominal: 5, etendue: 7, etat: 'nominal' as const })), blocs, ...extra,
})
const squads = (extra: Partial<VueCapacitaireSquadsApi['repartition']> = {}): VueCapacitaireSquadsApi => ({
  scenario: { id: 'SCN-001', titre: 'scénario B', statut: 'brouillon', portefeuille: 'digital' }, annee: 2027, trimestres: T, verdict: 'ne_rentre_pas', enveloppe: 2,
  repartition: {
    lignes: [
      ligne('S1', 1, [bloc('INI-022', '2027-T1', 2), bloc('INI-030', '2027-T3', 2, { voie: 1, relais: ['INI-012'] })], { voies: 2, occupation: 0.88 }),
      ligne('S2', 2, [bloc('INI-012', '2027-T1', 4, { priorite: 'p2' })], { occupation: 1, pic: 1.4 }),
      ligne('D3', 3, [], { origine: 'scenario', etat: 'proposee', occupation: 0, pic: 0, parTrimestre: T.map((q, i) => ({ trimestre: q, charge: 0, nominal: i === 2 ? 5 : 0, etendue: i === 2 ? 7 : 0, etat: i === 2 ? ('nominal' as const) : ('absente' as const) })) }),
    ],
    horsCapacite: [{ ...bloc('INI-021', '2027-T3', 2), cause: 'capacite' as const }],
    voiesHorsCapacite: 1, relais: 1, nonChiffres: ['INI-099'], aPlacer: [], horsFenetre: [],
    alertes: [{ code: 'non_chiffres', nombre: 1 }], ...extra,
  },
  origines: { 'INI-022': 'metier', 'INI-030': 'technique', 'INI-012': 'metier', 'INI-021': 'metier' },
  insights: [{ code: 'squad_pleine', ton: 'alerte', params: { squad: 'S2', pourcentage: 140 } }, { code: 'hors_capacite', ton: 'alerte', params: { n: 1, initiatives: ['INI-021'], fragmentes: 0 } }, { code: 'relais', ton: 'info', params: { n: 1 } }],
  bandeau: [{ code: 'bandeau_ne_rentre_pas', ton: 'alerte', params: { squads: 3, n: 1 } }, { code: 'bandeau_decaler', ton: 'info', params: { initiatives: ['INI-021'] } }, { code: 'bandeau_cout', ton: 'neutre', params: { cout: 1650000 } }],
})

describe('VueSquads : une ligne par squad (L4-E04-F03)', () => {
  const props = (v = squads(), detaillee = false) => ({ vue: v, origines: ['metier', 'technique'], detaillee, libelleTrimestre: lib })
  it('étiquettes : squad de l’enveloppe numérotée, squad du scénario par son code, occupation, ligne « hors capacité » avec son sous-titre', () => {
    const w = monter(VueSquads, props())
    const etiquettes = w.findAll('.etiquette-ligne').map((e) => e.text())
    expect(etiquettes[0]).toContain('Squad 1')
    expect(etiquettes[0]).toContain('88 %')
    expect(etiquettes[0]).toContain('enveloppe')
    expect(etiquettes[1]).toContain('Squad 2 · 100 %')
    expect(etiquettes[2]).toContain('D3')
    expect(etiquettes[2]).toContain('scénario · proposée')
    expect(etiquettes[3]).toContain('Hors capacité')
    expect(etiquettes[3]).toContain('à décaler ou à externaliser')
    expect(w.find('.occupation').attributes('title')).toContain('pic à 100 %')
  })
  it('un bloc par lot, sur la ligne de sa squad, coloré par origine ; deux lots simultanés d’une squad sur deux voies ; relais nommé', () => {
    const w = monter(VueSquads, props())
    const blocs = w.findAll('.bloc')
    expect(blocs).toHaveLength(4)
    const par = Object.fromEntries(blocs.map((b) => [b.find('.id').text(), b]))
    expect(par['INI-022']?.attributes('style')).toContain('grid-row: 1')
    expect(par['INI-030']?.attributes('style')).toContain('grid-row: 2')
    expect(par['INI-012']?.attributes('style')).toContain('grid-row: 3')
    expect(par['INI-021']?.attributes('style')).toContain('grid-row: 5')
    expect(par['INI-022']?.classes()).toContain('origine--1')
    expect(par['INI-030']?.classes()).toContain('origine--2')
    expect(par['INI-030']?.find('.etiquette-relais').text()).toBe('relais ← INI-012')
    expect(par['INI-022']?.find('.etiquette-relais').exists()).toBe(false)
    expect(par['INI-021']?.classes()).toContain('hors-bloc')
    expect(par['INI-012']?.text()).toContain('P2')
  })
  it('trimestres où une squad du scénario n’existe pas : fond hachuré ; fond rouge pour le hors capacité', () => {
    const w = monter(VueSquads, props())
    expect(w.findAll('.absente')).toHaveLength(7)
    expect(w.find('.fond-hors').exists()).toBe(true)
  })
  it('compacte : ID et titre ; détaillée : charge en dev, durée et cause du hors capacité', () => {
    expect(monter(VueSquads, props()).find('.ligne-2').exists()).toBe(false)
    const w = monter(VueSquads, props(squads(), true))
    expect(w.findAll('.ligne-2').map((x) => x.text())).toContain('2,5 dev · 2 trimestres')
    expect(w.findAll('.ligne-2').map((x) => x.text())).toContain('le besoin dépasse la capacité étendue')
  })
  it('chaque bloc se lit au clavier : libellé d’accessibilité avec dates et charge', () => {
    const b = monter(VueSquads, props()).findAll('.bloc')[0]
    expect(b?.attributes('aria-label')).toBe('INI-022 : Initiative INI-022, 2027-T1 à 2027-T2, 2,5 dev')
    expect(monter(VueSquads, props()).findAll('.bloc').at(-1)?.attributes('aria-label')).toContain('Hors capacité : le besoin dépasse la capacité étendue')
  })
  it('pas de ligne « hors capacité » quand tout rentre ; aucune couleur ni texte en dur', () => {
    const w = monter(VueSquads, props(squads({ horsCapacite: [], voiesHorsCapacite: 1 })))
    expect(w.text()).not.toContain('Hors capacité')
    expect(w.find('.fond-hors').exists()).toBe(false)
  })
})

const bande = (portefeuille: string, source: BandeCapaciteApi['source'], extra: Partial<BandeCapaciteApi['vue']> = {}, insights: BandeCapaciteApi['insights'] = []): BandeCapaciteApi => ({
  portefeuille, source, insights,
  vue: {
    parametres: { devNominal: 3, devMax: 5, engagementMinMois: 12, seuilOccupationNouvelleSquad: 0.7, joursProductifsTrimestre: 55, focalisation: 0.8, toleranceRetardTrimestres: 1, taillesJh: { XS: 20, S: 60, M: 150, L: 400, XL: 1000 } },
    gabarit: 'sq', enveloppe: 1, scenarioElu: false, verdict: 'ne_rentre_pas',
    trimestres: [3, 4, 6, 9, 5, 5, 2, 1].map((b, i) => ({ trimestre: T[i] ?? '', besoin: b, etat: 'nominal' as const, renfort: Math.max(0, Math.min(b, 7) - 5), excedent: Math.max(0, b - 7), inoccupee: Math.max(0, 5 - b), squads: 1, capaciteNominale: 5, capaciteEtendue: 7, occupation: b / 5, jh: b * 44 })),
    nouvellesSquads: [{ debut: '2027-T4', debutMois: '2027-10', finMois: '2028-09', nombre: 1, occupation: 0.8 }], propositions: [],
    squads: [{ code: 'D3', debut: '2027-07', fin: '2028-12', finEffective: '2028-12', etat: 'proposee', empruntee: false, pretePar: null, decision: null, liberable: '2028-T3' }],
    confiance: { moyenne: 2, niveau: 'moyenne', lotsPris: 1, sansConfiance: 0 }, nonChiffres: [], aPlacer: [], recrutement: { squads: [], renforts: [], totalSquads: 0, picRenforts: 0 },
    cout: { parTrimestre: [], total: { existantes: 0, extensions: 0, nouvelles: 0, total: 0 }, engagementNouvelles: 0 }, alertes: [], ...extra,
  },
})
const roadmap = (): VueCapacitaireRoadmapApi => ({
  etat: 'simulee', fenetre: { annee: 2027, trimestres: T }, resume: { squads: 4, squadsAn: 7.5, coutTotal: 5760000 },
  bandes: [
    bande('digital', { type: 'scenario', id: 'SCN-001', statut: 'brouillon', titre: 'scénario B' }, {}, [
      { code: 'capa_ne_rentre_pas', ton: 'alerte', params: { portefeuille: 'digital', trimestres: ['2027-T4'], pic: 9 } },
      { code: 'capa_ajouter_squad', ton: 'info', params: { portefeuille: 'digital', nombre: 1, debut: '2027-T4' } },
    ]),
    bande('data', { type: 'souhaite' }, { verdict: 'nominal', enveloppe: null, nouvellesSquads: [], squads: [] }, [{ code: 'capa_non_arbitre', ton: 'info', params: { portefeuille: 'data' } }]),
  ],
  transverse: {
    equipes: [{ code: 'archi', libelle: 'Architecture', capaciteJTrimestre: 110, mode: 'pourcentage', trimestres: T.map((q, i) => ({ trimestre: q, besoin: i === 2 ? 154 : 40, capacite: 110, occupation: i === 2 ? 1.4 : 0.36, niveau: i === 2 ? ('rouge' as const) : ('vert' as const), contributions: [] })) }],
    alertes: [], insights: [{ equipe: 'archi', trimestre: '2027-T3', pourcentage: 140, niveau: 'rouge', initiatives: ['INI-001'], demarrent: 4 }], titres: { 'INI-001': 'Portail' },
  },
})
const libP = (c: string): string => (c === 'digital' ? 'Digital' : c === 'data' ? 'Data' : c)

describe('CapaciteRoadmap : courbe par portefeuille (L4-E09-F03)', () => {
  const props = (v = roadmap()) => ({ vue: v, libelleTrimestre: lib, libellePortefeuille: libP })
  it('bandeau des règles de dimensionnement, résumé calculé et légende', () => {
    const w = monter(CapaciteRoadmap, props())
    const t = w.text()
    expect(t).toContain('Règles de dimensionnement')
    for (const attendu of ['Squad nominale 3 dev', 'Extension jusqu’à 5 dev', 'Au-delà : nouvelle squad', 'Engagement minimum 12 mois', 'Paramétrage']) expect(t).toContain(attendu.replace('’', "'"))
    expect(t).toMatch(/4 squads · 7,5 squads-an sur 2 ans · coût projeté 5\s?760\s?000/)
    for (const l of ['besoin (nominal utilisé)', 'engagé, inoccupé', 'extension', 'hors capacité', 'plafond (capacité étendue)', 'engagement minimum', 'période libérable']) expect(w.find('.legende').text()).toContain(l)
    expect(w.find('a[href="/capacite?onglet=parametrage"]').exists()).toBe(true)
  })
  it('une bande par portefeuille : nom, source (scénario ou dates souhaitées), enveloppe, verdict', () => {
    const w = monter(CapaciteRoadmap, props())
    const etiquettes = w.findAll('.etiquette-bande').map((e) => e.text())
    expect(etiquettes[0]).toContain('Digital')
    expect(etiquettes[0]).toContain('scénario scénario B')
    expect(etiquettes[0]).toContain('Enveloppe 1 squad(s)')
    expect(etiquettes[0]).toContain('Ça ne rentre pas')
    expect(etiquettes[1]).toContain('dates souhaitées')
    expect(etiquettes[1]).toContain('Enveloppe non renseignée')
    expect(etiquettes[1]).toContain('Ça rentre en nominal')
  })
  it('courbe : un segment par trimestre (nominal, inoccupé, extension, hors capacité), le plafond et la courbe du besoin ; une alternative texte par bande', () => {
    const w = monter(CapaciteRoadmap, props())
    const svg = w.findAll('svg.graphe')[0]
    expect(svg?.findAll('rect.seg.nominal')).toHaveLength(8)
    expect(svg?.findAll('line.plafond')).toHaveLength(8)
    expect(svg?.findAll('path.besoin')).toHaveLength(1)
    // T4 2027 : besoin 9 > étendue 7, hors capacité de 2 ; T1 : besoin 3 < nominal 5, inoccupé de 2
    const hauteurs = svg?.findAll('rect.seg.hors').map((r) => Number(r.attributes('height')))
    expect(hauteurs?.[3]).toBeGreaterThan(0)
    expect(hauteurs?.[0]).toBe(0)
    const inoccupes = svg?.findAll('rect.seg.inoccupe').map((r) => Number(r.attributes('height')))
    expect(inoccupes?.[0]).toBeGreaterThan(0)
    expect(inoccupes?.[3]).toBe(0)
    expect(svg?.attributes('aria-label')).toContain("2027-T4 : besoin 9, nominal 5, extension jusqu'à 7, hors capacité 2")
    expect(svg?.attributes('role')).toBe('img')
  })
  it('barres de squads : engagement minimum puis période libérable ; « proposée » tant que non arbitré ; nouvelle squad proposée par le calcul', () => {
    const w = monter(CapaciteRoadmap, props())
    const barres = w.findAll('.barre-engagement')
    expect(barres.map((b) => b.text())).toEqual(['D3 · proposée', 'X1 · proposée par le calcul'])
    expect(barres.every((b) => b.classes().includes('proposee'))).toBe(true)
    expect(barres[0]?.attributes('title')).toBe('D3 : 2027-07 à 2028-12 · libérable dès 2028-T3')
    expect(barres[0]?.attributes('style')).toContain('left: 25%')
    expect(w.findAll('.barre-libre').length).toBeGreaterThan(0)
    expect(barres[0]?.attributes('aria-label')).toContain('libérable dès 2028-T3')
  })
  it('lecture du capacitaire : phrases composées des codes calculés (portefeuilles nommés), tons conservés', () => {
    const w = monter(CapaciteRoadmap, props())
    const lecture = w.find('.lecture')
    expect(lecture.find('h2').text()).toBe('Lecture du capacitaire')
    expect(lecture.findAll('li').map((l) => l.text())).toEqual([
      'Digital : ne rentre pas (2027-T4), pic de 9 personnes', 'Digital : ajouter 1 squad(s) pour un an dès 2027-T4', 'Data non arbitré : besoin estimé sur les dates souhaitées',
    ])
    expect(lecture.findAll('li')[0]?.classes()).toContain('ton-alerte')
  })
  it('bande « Ressources transverses » : occupation par trimestre, rouge au-delà de 100 %, insight qui nomme trimestre et initiatives', () => {
    const w = monter(CapaciteRoadmap, props())
    const t = w.find('.transverse')
    expect(t.text()).toContain('Architecture')
    expect(t.findAll('tbody td').map((c) => c.find('.pill').text())[2]).toBe('140 %')
    expect(t.findAll('tbody td .pill')[2]?.classes()).toContain('pill--ecart')
    expect(t.findAll('tbody td .pill')[0]?.classes()).toContain('pill--conforme')
    expect(t.find('.insight-rouge').text()).toContain('2027-T3 : Architecture à 140 %, 4 initiative(s) démarrent')
    expect(t.find('.id').text()).toBe('INI-001')
  })
  it('aucun portefeuille : message explicite, pas de courbe', () => {
    const w = monter(CapaciteRoadmap, props({ ...roadmap(), bandes: [] }))
    expect(w.text()).toContain('La composition de la roadmap ne contient aucun portefeuille.')
    expect(w.findAll('svg.graphe')).toHaveLength(0)
  })
})

describe('BandeTransverseCompacte', () => {
  it('sans équipe paramétrée : message ; sans tension : « aucune tension »', () => {
    const w = monter(BandeTransverseCompacte, { vue: { equipes: [], insights: [], titres: {} }, trimestres: T, libelleTrimestre: lib })
    expect(w.text()).toContain('Aucune équipe transverse paramétrée.')
    const calme = roadmap().transverse
    const w2 = monter(BandeTransverseCompacte, { vue: { ...calme, insights: [] }, trimestres: T, libelleTrimestre: lib })
    expect(w2.text()).toContain('Aucune tension sur les équipes transverses.')
  })
})

describe('page de planification : vue capacitaire derrière l’extension', () => {
  const lire = vi.fn()
  const ecrire = vi.fn(async (): Promise<unknown> => ({}))
  let actives: string[] = ['architecture']
  let requete: Record<string, unknown> = {}
  const planification = () => ({
    scenario: { id: 'SCN-001', titre: 'scénario B', statut: 'brouillon', portefeuille: 'digital', eluPar: null }, modifiable: true, fenetre: { annee: 2027, trimestres: T, annees: [2026, 2027, 2028] },
    initiatives: [], lots: [], lignes: 0, bac: [], occupation: { initiatives: { enParallele: T.map(() => 0), livraisons: T.map(() => 0) }, lots: { enParallele: T.map(() => 0), livraisons: T.map(() => 0) } },
    insights: { bandeau: [], lecture: [] }, dependances: { lignes: [], liens: [], externes: [], insights: { bandeau: [], lecture: [] } }, alertes: [], etatRoadmap: 'simulee', election: null,
  })
  const transverse = () => ({ scenario: { id: 'SCN-001', titre: 'scénario B', portefeuille: 'digital' }, annee: 2027, trimestres: T, ...roadmap().transverse, surcharges: [] })
  const PARAM = { origines: ['metier', 'technique'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }] }
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); actives = ['architecture']; requete = {}
    lire.mockImplementation(async (chemin: string) => {
      if (chemin === 'scenarios') return [{ id: 'SCN-001', titre: 'scénario B', statut: 'brouillon', portefeuille: 'digital', placements: 0, eluPar: null, alertes: 0 }]
      if (chemin.startsWith('capacite/SCN-001/squads')) return squads()
      if (chemin.startsWith('capacite/SCN-001/transverse')) return transverse()
      return planification()
    })
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => actives), charger: async () => undefined, active: (e: string) => actives.includes(e) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => PARAM), charger: async () => undefined, libelle: libP }))
    vi.stubGlobal('useRoute', () => ({ query: requete }))
    vi.stubGlobal('navigateTo', vi.fn())
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('extension inactive : deux vues, aucune lecture de capacité, aucun libellé de capacité, même avec ?vue=capacitaire', async () => {
    requete = { vue: 'capacitaire' }
    const w = monter(PagePlanification, {})
    await flushPromises()
    expect(w.findAll('[role="radio"]').map((r) => r.text())).toEqual(['Simplifiée', 'Dépendances'])
    expect(lire.mock.calls.map((c) => String(c[0])).filter((c) => c.startsWith('capacite'))).toEqual([])
    expect(w.text()).not.toMatch(/capacit|squad/i)
  })
  it('extension active : troisième vue « Capacitaire » ; son ouverture lit les squads et les ressources transverses du scénario et de l’année affichés', async () => {
    actives = ['architecture', 'capacite']
    const w = monter(PagePlanification, {})
    await flushPromises()
    expect(w.findAll('[role="radio"]').map((r) => r.text())).toEqual(['Simplifiée', 'Dépendances', 'Capacitaire'])
    expect(lire.mock.calls.map((c) => String(c[0])).filter((c) => c.startsWith('capacite'))).toEqual([])
    await w.findAll('[role="radio"]')[2]?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('capacite/SCN-001/squads?annee=2027')
    expect(lire).toHaveBeenCalledWith('capacite/SCN-001/transverse?annee=2027')
    const t = w.text()
    expect(t).toContain('Squad 1')
    expect(t).toContain('Hors capacité')
    expect(t).toContain('Ne rentre pas avec 3 squads : 1 lot(s) hors capacité')
    expect(t).toContain('Décaler INI-021, les moins prioritaires')
    expect(t).toMatch(/Coût projeté : 1\s?650\s?000/)
    expect(t).toContain('Lecture du scénario')
    expect(t).toContain('S2 à 140 % : aucune marge')
    expect(t).toContain('1 lot(s) sans taille ni charge')
    expect(t).toContain('Ressources transverses')
    expect(w.find('a[href="/capacite?scenario=SCN-001"]').exists()).toBe(true)
    expect(w.text()).not.toContain('Initiatives à placer')
    expect(ecrire).not.toHaveBeenCalled()
  })
  it('l’URL ouvre la vue capacitaire seulement avec l’extension, et la bascule compacte/détaillée est offerte', async () => {
    actives = ['architecture', 'capacite']
    requete = { vue: 'capacitaire' }
    const w = monter(PagePlanification, {})
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('capacite/SCN-001/squads?annee=2027')
    expect(w.findAll('[role="radio"]').map((r) => r.text())).toEqual(['Simplifiée', 'Dépendances', 'Capacitaire', 'Compacte', 'Détaillée'])
    await w.findAll('[role="radio"]')[4]?.trigger('click')
    expect(w.find('.ligne-2').exists()).toBe(true)
  })
  it('erreur de lecture de la capacité : dite, l’écran reste utilisable', async () => {
    actives = ['architecture', 'capacite']
    requete = { vue: 'capacitaire' }
    lire.mockImplementation(async (chemin: string) => {
      if (chemin === 'scenarios') return [{ id: 'SCN-001', titre: 'scénario B', statut: 'brouillon', portefeuille: 'digital', placements: 0, eluPar: null, alertes: 0 }]
      if (chemin.startsWith('capacite')) throw new Error('indisponible')
      return planification()
    })
    const w = monter(PagePlanification, {})
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('La capacité n\'a pas pu être lue.')
  })
  it('aucune squad ni lot : état vide qui dit quoi faire', async () => {
    actives = ['architecture', 'capacite']
    requete = { vue: 'capacitaire' }
    const vide = squads({ lignes: [], horsCapacite: [], alertes: [{ code: 'aucune_squad', nombre: 0 }] })
    lire.mockImplementation(async (chemin: string) => (chemin === 'scenarios' ? [{ id: 'SCN-001', titre: 'B', statut: 'brouillon', portefeuille: 'digital', placements: 0, eluPar: null, alertes: 0 }] : chemin.startsWith('capacite/SCN-001/squads') ? vide : chemin.startsWith('capacite') ? transverse() : planification()))
    const w = monter(PagePlanification, {})
    await flushPromises()
    expect(w.text()).toContain('Aucune squad')
    expect(w.text()).toContain('Aucune squad : tout lot chiffré est hors capacité.')
  })
})

describe('page de la roadmap : vue capacitaire derrière l’extension', () => {
  const lire = vi.fn()
  const ecrire = vi.fn(async (): Promise<unknown> => ({}))
  let actives: string[] = ['architecture']
  let requete: Record<string, unknown> = {}
  const vueRoadmap = () => ({
    etat: 'simulee', raisons: { simules: ['digital'], nonArbitres: ['data'] }, composition: null,
    choix: [{ portefeuille: 'digital', scenarios: [{ id: 'SCN-001', titre: 'scénario B', statut: 'brouillon' }] }, { portefeuille: 'data', scenarios: [] }],
    selection: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'data', choix: 'souhaite' }],
    fenetre: { annee: 2027, trimestres: T, annees: [2026, 2027, 2028] }, filtres: { origine: null, maturite: null, priorite: null }, affichees: 0, total: 0, masquees: 0,
    bandes: [{ portefeuille: 'digital', source: { type: 'scenario', id: 'SCN-001', statut: 'brouillon', titre: 'scénario B' }, elu: null, alerte: null, lignes: 1, lignesMetro: 1, horsFenetre: 0, barres: [] }],
    insights: { simplifiee: { bandeau: [], lecture: [] }, dependances: { bandeau: [], lecture: [] } }, correspondances: [], noeuds: [], flux: { portefeuilles: [], cellules: [], centre: null },
  })
  beforeEach(() => {
    lire.mockReset(); ecrire.mockClear(); actives = ['architecture']; requete = {}
    lire.mockImplementation(async (chemin: string) => (chemin.startsWith('capacitaire/roadmap') ? roadmap() : vueRoadmap()))
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => actives), charger: async () => undefined, active: (e: string) => actives.includes(e) }))
    vi.stubGlobal('useParametrage', () => ({ parametrage: computed(() => ({ origines: ['metier'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'data', libelle: 'Data' }] })), charger: async () => undefined, libelle: libP }))
    vi.stubGlobal('useRoute', () => ({ query: requete }))
    vi.stubGlobal('navigateTo', vi.fn())
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('extension inactive : deux vues, aucune lecture de capacité, aucun libellé, même avec ?vue=capacitaire', async () => {
    requete = { vue: 'capacitaire' }
    const w = monter(PageRoadmap, {})
    await flushPromises()
    expect(w.findAll('[role="radio"]').map((r) => r.text())).toEqual(['Simplifiée', 'Dépendances'])
    expect(lire.mock.calls.map((c) => String(c[0])).filter((c) => c.startsWith('capacitaire'))).toEqual([])
    expect(w.text()).not.toMatch(/capacit|squad|plafond|nominal/i)
  })
  it('extension active : vue « Capacitaire » ; sa lecture rejoue la sélection affichée et l’année ; les filtres propres aux autres vues disparaissent', async () => {
    actives = ['architecture', 'capacite']
    const w = monter(PageRoadmap, {})
    await flushPromises()
    expect(w.findAll('[role="radio"]').map((r) => r.text())).toEqual(['Simplifiée', 'Dépendances', 'Capacitaire'])
    expect(lire.mock.calls.map((c) => String(c[0])).filter((c) => c.startsWith('capacitaire'))).toEqual([])
    expect(w.findAll('.entete select')).toHaveLength(4)
    await w.findAll('[role="radio"]')[2]?.trigger('click')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('capacitaire/roadmap?selection=digital%3ASCN-001%2Cdata%3Asouhaite&annee=2027')
    expect(w.text()).toContain('Règles de dimensionnement')
    expect(w.text()).toContain('Lecture du capacitaire')
    expect(w.text()).toContain('Ressources transverses')
    expect(w.findAll('.entete select')).toHaveLength(1)
    expect(w.text()).toContain('Exporter')
  })
  it('l’URL ouvre la vue capacitaire avec l’extension ; une erreur de lecture est dite', async () => {
    actives = ['architecture', 'capacite']
    requete = { vue: 'capacitaire' }
    lire.mockImplementation(async (chemin: string) => {
      if (chemin.startsWith('capacitaire')) throw new Error('indisponible')
      return vueRoadmap()
    })
    const w = monter(PageRoadmap, {})
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('La vue capacitaire n\'a pas pu être lue.')
  })
})
