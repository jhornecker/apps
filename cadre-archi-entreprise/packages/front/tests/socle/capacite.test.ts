import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ParametrageCapacite from '~/components/capacite/ParametrageCapacite.vue'
import TaillesCharges from '~/components/capacite/TaillesCharges.vue'
import { creerI18n } from '~/i18n/options'
import { couleurVerdict, type ParametresCapaciteApi, type SaisieInitiativeApi } from '~/utils/capacite'

const i18n = creerI18n()
const Carte = { props: ['titre'], template: '<section><h2>{{ titre }}</h2><slot name="action" /><slot /></section>' }
const EtatVide = { props: ['titre', 'texte'], template: '<p>{{ texte }}</p>' }
const IdLink = { props: ['id', 'titre'], template: '<a>{{ id }} {{ titre }}</a>' }
const Pill = { props: ['libelle'], template: '<span class="pill">{{ libelle }}</span>' }
const global = { plugins: [i18n], components: { Carte, EtatVide, IdLink, Pill } }

const PARAMETRES = { devNominal: 3, devMax: 5, engagementMinMois: 12, seuilOccupationNouvelleSquad: 0.7, joursProductifsTrimestre: 55, focalisation: 0.8, toleranceRetardTrimestres: 1, taillesJh: { XS: 20, S: 60, M: 150, L: 400, XL: 1000 } }
const DONNEES: ParametresCapaciteApi = {
  parametres: PARAMETRES,
  portefeuilles: [{
    code: 'digital', libelle: 'Digital', enveloppeSquads: 3, accompagnementPct: 20,
    gabarits: [{ code: 'squad_digital', libelle: null, nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 900000, coutExtensionPersonneAn: 110000, effectifNominal: 5, effectifEtendu: 7, cafNominalJh: 220, cafEtendueJh: 308, parametresEffectifs: { ...PARAMETRES, devMax: 4 } }],
  }],
  equipesTransverses: [], erreur: null,
}

describe('ParametrageCapacite (F01)', () => {
  it('affiche les paramètres, l\'enveloppe, les gabarits avec leur CAF calculée par le serveur et leurs surcharges', () => {
    const w = mount(ParametrageCapacite, { props: { donnees: DONNEES, portefeuille: 'digital', libelle: 'Digital' }, global })
    const t = w.text()
    expect(t).toContain('Enveloppe : 3 squads')
    expect(t).toContain('Accompagnement par défaut : 20 %')
    expect(t).toContain('1 lead, 3 dev, 1 QA')
    expect(t).toMatch(/220\s*\/\s*308/)
    expect(t).toContain('Dev par squad (extension maximale)')
    expect(t).not.toContain('devMax')
    expect(t).toMatch(/Dev par squad \(nominal\)\s*3/)
    expect(t).toMatch(/XL1\D000/)
  })
  it('portefeuille sans gabarit : état vide qui dit ce que fait le calcul ; fichier invalide signalé', () => {
    const w = mount(ParametrageCapacite, { props: { donnees: { ...DONNEES, erreur: 'parametres_caf.devMax : invalide' }, portefeuille: 'finance', libelle: 'Finance' }, global })
    expect(w.text()).toContain('Aucun gabarit paramétré')
    expect(w.text()).toContain('Enveloppe de squads non renseignée')
    expect(w.find('[role="alert"]').text()).toContain('dernier paramétrage valide')
  })
})

const SAISIES: SaisieInitiativeApi[] = [
  { id: 'INI-001', titre: 'Portail', statut: 'en_instruction', priorite: 'p1', taille: 'M', chargeJh: null, confiance: 'haute', accompagnementPct: 20, modifiable: true, lots: [
    { id: 'INI-001-L1', titre: 'Souscription', statut: 'a_planifier', taille: 'S', chargeJh: null, confiance: null },
    { id: 'INI-001-L2', titre: 'Prévoyance', statut: 'a_planifier', taille: null, chargeJh: null, confiance: null },
  ] },
  { id: 'INI-002', titre: 'Autre', statut: 'cloturee', priorite: 'p3', taille: null, chargeJh: null, confiance: null, accompagnementPct: null, modifiable: false, lots: [] },
]
const LOTS = [
  { cle: 'INI-001-L1', initiative: 'INI-001', titreInitiative: 'Portail', titreLot: 'Souscription', statut: 'a_planifier', priorite: 'p1', chargeJh: 60, confiance: 'haute', placement: null },
  { cle: 'INI-001-L2', initiative: 'INI-001', titreInitiative: 'Portail', titreLot: 'Prévoyance', statut: 'a_planifier', priorite: 'p1', chargeJh: null, confiance: null, placement: null },
  { cle: 'INI-002', initiative: 'INI-002', titreInitiative: 'Autre', titreLot: null, statut: 'a_planifier', priorite: 'p3', chargeJh: null, confiance: null, placement: null },
]

describe('TaillesCharges (F02)', () => {
  it('liste initiatives et lots, la charge retenue vient du serveur, un lot sans taille est « non chiffré »', () => {
    const w = mount(TaillesCharges, { props: { saisies: SAISIES, lots: LOTS, occupe: false }, global })
    expect(w.text()).toContain('INI-001-L1')
    expect(w.text()).toContain('60')
    expect(w.findAll('.pill').map((p) => p.text())).toEqual(['Non chiffré', 'Non chiffré'])
    expect(w.text()).toContain('1 lots chiffrés, 2 non chiffrés')
  })
  it('un changement de taille émet la commande ; une initiative en lecture seule n\'a aucun contrôle actif', async () => {
    const w = mount(TaillesCharges, { props: { saisies: SAISIES, lots: LOTS, occupe: false }, global })
    const taille = w.get('select[aria-label="Taille INI-001"]')
    await taille.setValue('L')
    expect(w.emitted('initiative')).toEqual([['INI-001', { taille: 'L' }]])
    await w.get('input[aria-label="Charge (j/h) INI-001-L1"]').setValue('250')
    expect(w.emitted('lot')).toEqual([['INI-001-L1', { chargeJh: 250 }]])
    await w.get('input[aria-label="Accompagnement (%) INI-001"]').setValue('')
    expect(w.emitted('initiative')?.[1]).toEqual(['INI-001', { accompagnementPct: null }])
    expect(w.get('select[aria-label="Taille INI-002"]').attributes('disabled')).toBeDefined()
  })
  it('les contrôles sont inactifs pendant une écriture', () => {
    const w = mount(TaillesCharges, { props: { saisies: SAISIES, lots: LOTS, occupe: true }, global })
    expect(w.findAll('select, input').every((c) => c.attributes('disabled') !== undefined)).toBe(true)
  })
})

describe('couleurs du verdict', () => {
  it('vert, orange, rouge selon l\'état, par les couleurs de statut du thème', () => {
    expect([couleurVerdict('nominal'), couleurVerdict('etendu'), couleurVerdict('ne_rentre_pas')]).toEqual(['conforme', 'attente', 'ecart'])
  })
})

// --- F03 et F04 : verdict, bac à sable, comparaison, lissage -------------------------------------------------------------------------
import { beforeEach, vi } from 'vitest'
import BacASable from '~/components/capacite/BacASable.vue'
import ComparaisonCapacite from '~/components/capacite/ComparaisonCapacite.vue'
import LissageCapacite from '~/components/capacite/LissageCapacite.vue'
import VerdictCapacite from '~/components/capacite/VerdictCapacite.vue'
import { hypothesesVides, type CapaciteScenarioApi, type HypothesesApi, type VueLissageApi } from '~/utils/capacite'

beforeEach(() => {
  vi.stubGlobal('useFormat', () => ({ echeance: (v: string) => v.replace(/^(\d{4})-T(\d)$/, 'T$2 $1') }))
})
const BoutonPlus = { props: ['libelle'], emits: ['click'], template: '<button class="plus" @click="$emit(\'click\')">{{ libelle }}</button>' }
const globalV = { plugins: [i18n], components: { Carte, EtatVide, IdLink, Pill, BoutonPlus } }

const trimestre = (t: string, besoin: number, etat: 'nominal' | 'etendu' | 'ne_rentre_pas', extra: object = {}) => ({
  trimestre: t, besoin, etat, renfort: etat === 'nominal' ? 0 : 2, excedent: etat === 'ne_rentre_pas' ? 3 : 0, inoccupee: 0, squads: 2, capaciteNominale: 10, capaciteEtendue: 14, occupation: besoin / 10, jh: besoin * 44, ...extra,
})
const CAPACITE: CapaciteScenarioApi = {
  scenario: { id: 'SCN-001', titre: 'Scénario A', statut: 'brouillon', portefeuille: 'digital' },
  portefeuille: { code: 'digital', libelle: 'Digital' }, annee: 2027, annees: [2026, 2027, 2028, 2029], hypothetique: false,
  vue: {
    parametres: PARAMETRES, gabarit: 'squad_digital', enveloppe: 2, scenarioElu: false,
    trimestres: [trimestre('2027-T1', 8, 'nominal'), trimestre('2027-T2', 12, 'etendu'), trimestre('2027-T3', 17, 'ne_rentre_pas')],
    verdict: 'ne_rentre_pas', nouvellesSquads: [],
    propositions: [
      { type: 'allonger', trimestres: ['2027-T3'], cibles: [{ initiative: 'INI-001', titre: 'Portail', lots: ['INI-001-L1'] }] },
      { type: 'decaler', trimestres: ['2027-T3'], cibles: [{ initiative: 'INI-002', titre: 'Autre', lots: ['INI-002'] }] },
    ],
    squads: [{ code: 'D3', debut: '2027-07', fin: '2028-06', finEffective: '2028-06', etat: 'proposee', empruntee: false, pretePar: null, decision: null, liberable: null }],
    confiance: { moyenne: 2.4, niveau: 'haute', lotsPris: 3, sansConfiance: 1 },
    nonChiffres: [{ cle: 'INI-003', initiative: 'INI-003' }], aPlacer: [],
    recrutement: { squads: [{ annee: 2027, debut: '2027-T3', nombre: 1 }], renforts: [{ trimestre: '2027-T2', profil: 'dev', personnes: 2 }], totalSquads: 1, picRenforts: 2 },
    cout: { parTrimestre: [], total: { existantes: 1760000, extensions: 100000, nouvelles: 880000, total: 2740000 }, engagementNouvelles: 880000 },
    alertes: [{ code: 'engagement_court', objet: 'D3' }],
  },
  lots: [
    { cle: 'INI-001', initiative: 'INI-001', titreInitiative: 'Portail', titreLot: null, statut: 'en_cours', priorite: 'p1', chargeJh: 500, confiance: 'haute', placement: { debut: '2027-T1', duree: 2 } },
    { cle: 'INI-002', initiative: 'INI-002', titreInitiative: 'Autre', titreLot: null, statut: 'a_planifier', priorite: 'p3', chargeJh: 100, confiance: null, placement: null },
  ],
  saisies: [],
}

describe('VerdictCapacite (F03)', () => {
  const monter = (surcharge: object = {}) => mount(VerdictCapacite, { props: { capacite: CAPACITE, modifiable: true, occupe: false, portefeuilles: [{ code: 'finance', libelle: 'Finance' }], ...surcharge }, global: globalV })
  it('affiche le verdict global, chaque trimestre avec sa pastille, la confiance moyenne et les alertes', () => {
    const w = monter()
    const t = w.text()
    expect(t).toContain('Ça ne rentre pas')
    expect(w.findAll('tbody tr').length).toBeGreaterThanOrEqual(3)
    expect(t).toContain('Nominal')
    expect(t).toContain('Étendu')
    expect(t).toContain('Ne rentre pas')
    expect(t).toMatch(/Confiance moyenne des tailles utilisées : Haute \(2,4\)/)
    expect(t).toContain('1 lots chiffrés sans niveau de confiance')
    expect(t).toContain('1 lots non chiffrés, exclus du calcul')
    expect(t).toContain('La squad D3 est engagée moins que l\'engagement minimum')
    expect(w.findAll('meter').length).toBe(3)
  })
  it('les propositions sont dans l\'ordre, nomment les initiatives ; recrutement et coût viennent du serveur', () => {
    const w = monter()
    const propositions = w.findAll('ol.propositions > li').map((l) => l.text())
    expect(propositions[0]).toContain('Allonger les initiatives en cours')
    expect(propositions[0]).toContain('INI-001 Portail')
    expect(propositions[1]).toContain('Décaler les initiatives les moins prioritaires')
    expect(propositions[1]).toContain('INI-002 Autre')
    const t = w.text()
    expect(t).toContain('1 squad(s) à partir de T3 2027 (année 2027)')
    expect(t).toContain('T2 2027 : 2 dev')
    expect(t).toMatch(/Total\s*2\D740\D000/)
  })
  it('les squads du scénario se retirent et s\'ajoutent par événements ; sans droit, aucun geste', async () => {
    const w = monter()
    await w.get('button.lien').trigger('click')
    expect(w.emitted('retirerSquad')).toEqual([['D3']])
    await w.get('button.plus').trigger('click')
    const champs = w.findAll('form input')
    await champs[0]?.setValue('D4')
    await champs[1]?.setValue('2027-07')
    await champs[2]?.setValue('2028-06')
    await w.get('form').trigger('submit')
    expect(w.emitted('ajouterSquad')).toEqual([[{ code: 'D4', debut: '2027-07', fin: '2028-06', pretePar: null, decision: null }]])
    const lecture = monter({ modifiable: false })
    expect(lecture.find('button.lien').exists()).toBe(false)
    expect(lecture.find('button.plus').exists()).toBe(false)
    expect(lecture.text()).toContain('Ce scénario n\'est plus modifiable')
  })
  it('un verdict hypothétique le dit', () => {
    expect(mount(VerdictCapacite, { props: { capacite: { ...CAPACITE, hypothetique: true }, modifiable: false, occupe: false, portefeuilles: [] }, global: globalV }).text()).toContain('Hypothèses appliquées')
  })
})

describe('BacASable (F03)', () => {
  it('émet les hypothèses à chaque changement, et les réinitialise', async () => {
    const w = mount(BacASable, { props: { capacite: { ...CAPACITE, lots: CAPACITE.lots.slice(0, 1) }, occupe: false }, global: globalV })
    await w.get('select[aria-label="Début INI-001"]').setValue('2027-T3')
    expect(w.emitted('change')?.[0]).toEqual([{ placements: [{ lot: 'INI-001', debut: '2027-T3', duree: 2 }], exclus: [], squads: [] }])
    await w.get('input[aria-label="Durée (trimestres) INI-001"]').setValue('4')
    await w.get('input[aria-label="Exclure INI-001"]').setValue(true)
    await w.get('label.squads input').setValue('2')
    const dernier = w.emitted<[HypothesesApi]>('change')?.at(-1)?.[0]
    expect(dernier?.exclus).toEqual(['INI-001'])
    expect(dernier?.squads?.map((s) => [s.code, s.debut, s.fin])).toEqual([['H1', '2027-01', '2027-12'], ['H2', '2027-01', '2027-12']])
    await w.get('button.lien').trigger('click')
    expect(w.emitted('change')?.at(-1)).toEqual([{ placements: [], exclus: [], squads: [] }])
  })
  it('sans lot placé, un état vide ; helpers purs', () => {
    expect(mount(BacASable, { props: { capacite: { ...CAPACITE, lots: [] }, occupe: false }, global: globalV }).text()).toContain('Aucun lot placé')
    expect(hypothesesVides({})).toBe(true)
    expect(hypothesesVides({ exclus: ['INI-001'] })).toBe(false)
    expect(trimestresDesAnnees([2027])).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4'])
  })
})

describe('ComparaisonCapacite (F03)', () => {
  it('met côte à côte les scénarios et laisse en choisir un ou deux autres', async () => {
    const ligne = (id: string, verdict: 'nominal' | 'ne_rentre_pas') => ({
      scenario: id, titre: `Titre ${id}`, statut: 'brouillon', portefeuille: 'digital', verdict, trimestresNeRentrentPas: verdict === 'nominal' ? 0 : 2, trimestresEtendus: 1, picBesoin: 12.5, squadsProposees: 1,
      recrutement: { squads: [], renforts: [], totalSquads: 1, picRenforts: 3 }, coutTotal: 2000000, confiance: { moyenne: 2, niveau: 'moyenne', lotsPris: 1, sansConfiance: 0 }, propositions: ['decaler'],
    })
    const w = mount(ComparaisonCapacite, {
      props: { lignes: [ligne('SCN-001', 'nominal'), ligne('SCN-002', 'ne_rentre_pas')], choix: [{ id: 'SCN-001', libelle: 'A' }, { id: 'SCN-002', libelle: 'B' }, { id: 'SCN-003', libelle: 'C' }], selection: ['SCN-001', 'SCN-002'] }, global: globalV,
    })
    expect(w.text()).toContain('Ça rentre en nominal')
    expect(w.text()).toContain('Ça ne rentre pas')
    expect(w.text()).toContain('Décaler')
    await w.findAll('select')[1]?.setValue('SCN-003')
    expect(w.emitted('choisir')).toEqual([[['SCN-001', 'SCN-002', 'SCN-003']]])
  })
})

describe('LissageCapacite (F04)', () => {
  const VUE: VueLissageApi = {
    scenario: { id: 'SCN-001', titre: 'Scénario A', portefeuille: 'digital' }, squads: 2, tolerance: 1,
    lots: [
      { cle: 'INI-001', initiative: 'INI-001', debut: '2027-T1', duree: 2, debutIdeal: '2027-T1', retard: 0, horsTolerance: false, fixe: true, nonChiffre: false, extension: false, depasseCapacite: false, titreInitiative: 'Portail', titreLot: null, priorite: 'p1', placementSource: { debut: '2027-T1', duree: 2 } },
      { cle: 'INI-002', initiative: 'INI-002', debut: '2027-T4', duree: 2, debutIdeal: '2027-T1', retard: 3, horsTolerance: true, fixe: false, nonChiffre: false, extension: true, depasseCapacite: false, titreInitiative: 'Autre', titreLot: null, priorite: 'p3', placementSource: null },
    ],
    stats: { squads: 2, besoinPic: 9, besoinPicSimultane: 24, squadsAuPic: 2, squadsAuPicSimultane: 5, retardMax: 3, retardMoyen: 1.5, horsTolerance: 1, occupationMoyenne: 0.8, occupationMinimale: 0.3, nonChiffres: 0 },
    stable: { squads: 3, essais: [], squadsAuPicSimultane: 5, retardMax: 1 },
  }
  const monter = (surcharge: object = {}) => mount(LissageCapacite, { props: { vue: VUE, peutProposer: true, occupe: false, propose: null, decision: null, ...surcharge }, global: globalV })
  it('dit le dimensionnement stable en une phrase, liste les lots avec leur retard et leurs signalements', () => {
    const w = monter()
    expect(w.text()).toContain('Avec 3 squads stables, on livre tout avec au plus 1 trimestre(s) de décalage, au lieu de monter à 5 squads au pic.')
    const lignes = w.findAll('tbody tr').map((l) => l.text())
    expect(lignes[0]).toContain('Ne bouge pas')
    expect(lignes[1]).toContain('Hors tolérance')
    expect(lignes[1]).toContain('En extension')
    expect(lignes[1]).toContain('T4 2027')
  })
  it('recalcule et propose un placement par événements ; propose la décision ensuite, avec l\'issue de l\'assistant', async () => {
    const w = monter()
    await w.get('form input').setValue('4')
    await w.get('form').trigger('submit')
    expect(w.emitted('recalculer')).toEqual([[4, 1]])
    await w.get('button.primaire').trigger('click')
    expect(w.emitted('proposer')).toEqual([[4, 1]])
    const apres = monter({ propose: { id: 'SCN-007', horsTolerance: ['INI-002'] } })
    expect(apres.text()).toContain('Le scénario SCN-007 a été créé.')
    expect(apres.text()).toContain('Lots placés hors tolérance : INI-002.')
    const boutons = apres.findAll('button').filter((b) => b.text().includes('Préparer la décision'))
    await boutons[0]?.trigger('click')
    expect(apres.emitted('decider')).toEqual([['SCN-007']])
    const prete = monter({ propose: { id: 'SCN-007', horsTolerance: [] }, decision: { id: 'DEC-004', mode: 'propose' } })
    expect(prete.text()).toContain('Décision DEC-004 préparée (brouillon).')
    expect(prete.text()).toContain('rédigée par l\'assistant')
  })
  it('un lecteur ne peut pas proposer ; aucun nombre de squads stable est dit', () => {
    const w = monter({ peutProposer: false, vue: { ...VUE, stable: { ...VUE.stable, squads: null } } })
    expect(w.find('button.primaire').exists()).toBe(false)
    expect(w.text()).toContain('Aucun nombre de squads jusqu\'à 30')
  })
})

// --- F05 et F06 : équipes transverses, export et import -----------------------------------------------------------------------------
import BandeTransverse from '~/components/capacite/BandeTransverse.vue'
import EchangesCapacite from '~/components/capacite/EchangesCapacite.vue'
import { couleurOccupation, type AnalyseImportApi, type VueTransverseApi } from '~/utils/capacite'
import { trimestresDesAnnees } from '~/utils/trimestres'

const ZoneDepot = { props: ['acceptees', 'occupe'], emits: ['fichiers', 'refus'], template: '<div class="zone-depot" />' }

const TRANSVERSE: VueTransverseApi = {
  scenario: { id: 'SCN-001', titre: 'A', portefeuille: 'digital' }, annee: 2027, trimestres: ['2027-T1', '2027-T2'],
  equipes: [{
    code: 'archi', libelle: 'Architecture', capaciteJTrimestre: 110, mode: 'pourcentage',
    trimestres: [
      { trimestre: '2027-T1', besoin: 100, capacite: 110, occupation: 0.91, niveau: 'orange', contributions: [{ initiative: 'INI-001', jours: 100, demarre: true }] },
      { trimestre: '2027-T2', besoin: 150, capacite: 110, occupation: 1.36, niveau: 'rouge', contributions: [{ initiative: 'INI-001', jours: 100, demarre: false }, { initiative: 'INI-003', jours: 50, demarre: true }] },
    ],
  }],
  alertes: [{ code: 'complexite_non_validee', initiative: 'INI-002', equipe: null }, { code: 'surcharge_sans_justification', initiative: 'INI-001', equipe: 'archi' }],
  insights: [{ equipe: 'archi', trimestre: '2027-T2', pourcentage: 136, niveau: 'rouge', initiatives: ['INI-001', 'INI-003'], demarrent: 1 }],
  titres: { 'INI-001': 'Portail', 'INI-002': 'Autre', 'INI-003': 'Petit' },
  surcharges: [{ initiative: 'INI-001', equipe: 'archi', pourcentage: 40, jours: null, justification: '' }],
}

describe('BandeTransverse (F06)', () => {
  const monter = (surcharge: object = {}) => mount(BandeTransverse, { props: { vue: TRANSVERSE, modifiable: true, occupe: false, ...surcharge }, global: globalV })
  it('montre l\'occupation par trimestre avec ses couleurs, les insights nommant trimestre et initiatives, et les alertes', () => {
    const w = monter()
    expect(w.text()).toContain('Architecture')
    expect(w.text()).toContain('91 %')
    expect(w.text()).toContain('136 %')
    expect(w.findAll('td.niveau-rouge')).toHaveLength(1)
    expect(w.findAll('td.niveau-orange')).toHaveLength(1)
    expect(w.text()).toContain('T2 2027 : Architecture à 136 %, 1 initiative(s) démarrent.')
    expect(w.text()).toContain('INI-001 Portail')
    expect(w.text()).toContain('INI-002 : complexité non validée')
    expect(w.text()).toContain('la surcharge de Architecture n\'a pas de justification')
    expect(w.text()).toContain('Vert jusqu\'à 85 %')
  })
  it('les surcharges se retirent et se saisissent par événements ; sans droit, aucun geste', async () => {
    const w = monter()
    await w.get('button.lien').trigger('click')
    expect(w.emitted('retirer')).toEqual([['INI-001', 'archi']])
    const selects = w.findAll('form select')
    await selects[0]?.setValue('INI-003')
    await selects[1]?.setValue('archi')
    await w.get('form input[type="number"]').setValue('25')
    await w.get('form input[type="text"]').setValue('Intégration lourde')
    await w.get('form').trigger('submit')
    expect(w.emitted('surcharger')).toEqual([[{ initiative: 'INI-003', equipe: 'archi', pourcentage: 25, jours: null, justification: 'Intégration lourde' }]])
    const lecture = monter({ modifiable: false })
    expect(lecture.find('form').exists()).toBe(false)
    expect(lecture.find('button.lien').exists()).toBe(false)
  })
  it('sans équipe paramétrée : un état vide ; couleurs d\'occupation', () => {
    expect(mount(BandeTransverse, { props: { vue: { ...TRANSVERSE, equipes: [], insights: [], alertes: [], surcharges: [] }, modifiable: true, occupe: false }, global: globalV }).text()).toContain('Aucune équipe transverse n\'est paramétrée.')
    expect(['vert', 'orange', 'rouge'].map((n) => couleurOccupation(n as 'vert'))).toEqual(['conforme', 'attente', 'ecart'])
  })
})

describe('EchangesCapacite (F05)', () => {
  const APERCU: AnalyseImportApi = {
    ecarts: [
      { id: 'tailles|INI-001|taille', feuille: 'tailles', cle: 'INI-001', champ: 'taille', avant: 'M', apres: 'L', ligne: 2 },
      { id: 'tailles|INI-001|charge_jh', feuille: 'tailles', cle: 'INI-001', champ: 'charge_jh', avant: null, apres: 250, ligne: 2 },
    ],
    erreurs: [{ feuille: 'tailles', ligne: 4, code: 'valeur_invalide', champ: 'charge_jh' }],
    feuilles: { tailles: 3, squads: 0, placements: 0 }, ignorees: ['caf'],
  }
  const monter = (surcharge: object = {}) => mount(EchangesCapacite, {
    props: { portefeuille: 'digital', libellePortefeuille: 'Digital', peutImporter: true, occupe: false, apercu: null, resultat: null, exporte: null, refus: [], ...surcharge }, global: { ...globalV, components: { ...globalV.components, ZoneDepot } },
  })
  it('exporte le portefeuille et dit le fichier produit', async () => {
    const w = monter({ exporte: { nom: 'capacite-digital.xlsx', taille: 2048 } })
    await w.get('button.primaire').trigger('click')
    expect(w.emitted('exporter')).toHaveLength(1)
    expect(w.text()).toContain('Exporter le portefeuille Digital (xlsx)')
    expect(w.text()).toContain('capacite-digital.xlsx')
  })
  it('revue des écarts : tout est retenu par défaut, on décoche, on applique les seuls écarts retenus ; les lignes rejetées sont nommées', async () => {
    const w = monter({ apercu: APERCU })
    expect(w.text()).toContain('2 écart(s) avec le référentiel')
    expect(w.text()).toContain('Feuille tailles, ligne 4 : valeur invalide (charge_jh)')
    expect(w.text()).toContain('Feuilles ignorées : caf.')
    const cases = w.findAll('input[type="checkbox"]')
    expect(cases.every((c) => (c.element as HTMLInputElement).checked)).toBe(true)
    await cases[1]?.setValue(false)
    const appliquer = w.get('.pied button.primaire')
    expect(appliquer.text()).toContain('Appliquer 1 écart(s) retenu(s)')
    await appliquer.trigger('click')
    expect(w.emitted('appliquer')).toEqual([[['tailles|INI-001|taille']]])
  })
  it('un lecteur ne peut ni déposer ni appliquer ; aucun écart : le dit ; le résultat s\'affiche', () => {
    const w = monter({ peutImporter: false, apercu: { ...APERCU, ecarts: [] } })
    expect(w.find('.zone-depot').exists()).toBe(false)
    expect(w.text()).toContain('Aucun écart : le fichier correspond au référentiel.')
    const r = monter({ resultat: { appliques: 2, ecartes: 1, objets: ['INI-001'] } })
    expect(r.text()).toContain('2 écart(s) appliqué(s), 1 écarté(s). Objets modifiés : INI-001.')
  })
})
