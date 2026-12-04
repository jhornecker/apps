import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ParametresExercice from '~/components/budget/ParametresExercice.vue'
import ChargesInitiative from '~/components/budget/ChargesInitiative.vue'
import PhasageInitiative from '~/components/budget/PhasageInitiative.vue'
import RunInitiative from '~/components/budget/RunInitiative.vue'
import Cartouche from '~/components/socle/Cartouche.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { creerI18n } from '~/i18n/options'
import {
  bornesPhasage, chargeDeLExercice, consommation, corpsSaisie, eurosVersK, formaterK, formaterMontant, formaterNombre, kVersEuros, lireTrimestre,
  totauxTransverses, trimestresAffiches, trimestresDemarrage,
  type ComplementsInitiativeApi, type LectureExerciceApi, type MontantsInitiativeApi,
} from '~/utils/budget'

const i18n = creerI18n()
const monter = (composant: object, props: object) => mount(composant, { props, global: { plugins: [i18n] } })
const sansEspaceInsecable = (s: string): string => s.replace(new RegExp('[\\u00a0\\u202f]', 'g'), ' ')

describe('utils budget : formats et conversions, aucune règle de gestion', () => {
  it('montants lisibles : M€ dès un million, k€ dès mille, € en dessous', () => {
    expect(sansEspaceInsecable(formaterMontant(2_210_000))).toBe('2,21 M€')
    expect(sansEspaceInsecable(formaterMontant(895_000))).toBe('895 k€')
    expect(sansEspaceInsecable(formaterMontant(850))).toBe('850 €')
    expect(sansEspaceInsecable(formaterMontant(-240_000))).toBe('-240 k€')
  })
  it('k€ seul pour les tableaux, nombres à décimales bornées, conversions de saisie', () => {
    expect(sansEspaceInsecable(formaterK(1_250_000))).toBe('1 250')
    expect(formaterNombre(4.456, 1)).toBe('4,5')
    expect(kVersEuros(12.5)).toBe(12_500)
    expect(eurosVersK(12_500)).toBe(12.5)
    expect(eurosVersK(null)).toBeNull()
  })
  it('trimestres : lecture, trimestres proposés au démarrage, corps de saisie', () => {
    expect(lireTrimestre('2027-T3')).toEqual({ annee: 2027, rang: 3 })
    expect(lireTrimestre('2027')).toBeUndefined()
    expect(trimestresDemarrage(2027)).toHaveLength(16)
    expect(trimestresDemarrage(2027)[0]).toBe('2026-T1')
    expect(corpsSaisie('EXE-2027', 'e1', { enveloppe: 5 })).toEqual({ id: 'EXE-2027', empreinte: 'e1', enveloppe: 5 })
  })
  it('consommation : part, écart et niveau de la barre', () => {
    expect(consommation(50, null)).toBeNull()
    expect(consommation(50, 0)).toBeNull()
    expect(consommation(50, 100)).toMatchObject({ part: 0.5, ecart: 0, niveau: 'ok' })
    expect(consommation(96, 100)?.niveau).toBe('attention')
    expect(consommation(120, 100)).toMatchObject({ ecart: 20, niveau: 'depasse' })
  })
  it('totaux de charge transverse : somme des lignes du serveur', () => {
    expect(totauxTransverses([{ pourcentage: 5, euros: 10, jh: 1 }, { pourcentage: 3, euros: 6, jh: 2 }])).toEqual({ pourcentage: 8, euros: 16, jh: 3 })
  })
})

const exercice = (avecCapacite: boolean): LectureExerciceApi => ({
  empreinte: 'emp-1',
  exercice: {
    id: 'EXE-2027', type: 'exercice', statut: 'ouvert', annee: 2027, debutMois: 1, titre: 'Exercice 2027', enveloppe: 3_000_000, fraisStructure: 400_000, runExistant: 500_000,
    tjInterne: 600, joursProductifsEtpAn: 200, accompagnementExternePct: 10, plafondMonteeChargePct: 30, coutIntegrationEtpJours: 20,
    portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_200_000, tj: 600, capaciteEtp: avecCapacite ? 6 : null }],
    transverses: [{ code: 'securite', libelle: null, pourcentage: 5, capaciteEtp: avecCapacite ? 2 : null, active: true }],
  },
  synthese: {
    detail: { enveloppe: 3_000_000, fraisStructure: 400_000, runExistant: 500_000, reliquatsEngages: 100_000, disponible: 2_000_000 },
    sommeEnveloppes: 1_200_000,
    reserve: 800_000,
    portefeuilles: [{ portefeuille: 'digital', enveloppe: 1_200_000, surReserve: false, reference: 1_200_000, runNouveau: 50_000, referenceApresRun: 1_150_000, tjEffectif: 600, capaciteEtp: avecCapacite ? 6 : null, reliquatsEngages: 100_000 }],
    transversesActives: [],
    joursProductifsTrimestre: 50,
    trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4'],
    alertes: [],
  },
  complements: {
    reliquatsInitiatives: 100_000, chargesFixes: 900_000, demande: 1_000_000, runNouveau: 50_000,
    portefeuilles: { digital: { demande: 1_000_000, ...(avecCapacite ? { capaciteJh: 1_200, capaciteJhTrimestre: 300, capaciteEuros: 720_000 } : {}) } },
    ...(avecCapacite ? { capacite: { etp: 8, jh: 1_600, jhTrimestre: 400, euros: 960_000 } } : {}),
    transverses: { pourcentage: 5, parFonction: {} },
  },
})
const monterExercice = (avecCapacite: boolean, modifiable: boolean) =>
  monter(ParametresExercice, { lecture: exercice(avecCapacite), modifiable, libelle: (c: string) => c, avecCapacite })

describe('Paramètres de l\'exercice (maquette 30)', () => {
  it('affiche le cartouche des chiffres clés dont le disponible calculé par le serveur', () => {
    const w = monterExercice(false, false)
    const cartouche = w.findComponent(Cartouche)
    expect(cartouche.exists()).toBe(true)
    const texte = sansEspaceInsecable(cartouche.text())
    expect(texte).toContain('3,00 M€'.replace(',00', ''))
    expect(texte).toContain('2 M€')
    expect(texte).toContain('900 k€')
  })
  it('extension Capacité inactive : aucun chiffre ni colonne en ETP', () => {
    const sans = monterExercice(false, false)
    const avec = monterExercice(true, false)
    expect(sans.findComponent(Cartouche).text()).not.toMatch(/ETP/)
    expect(avec.findComponent(Cartouche).text()).toMatch(/ETP/)
    expect(sans.text()).not.toContain(i18n.global.t('budget.param.capacite_titre'))
    expect(avec.text()).toContain(i18n.global.t('budget.param.capacite_titre'))
  })
  it('lecture seule : aucun champ éditable ; modifiable : les champs de saisie sont proposés', () => {
    expect(monterExercice(false, false).findAll('button').length).toBeLessThan(monterExercice(false, true).findAll('button').length)
    expect(monterExercice(false, true).findAllComponents(ChampSaisie).length).toBeGreaterThan(0)
  })
})

describe('ChampSaisie', () => {
  it('lecture seule : la valeur seule, sans champ ; modifiable : un champ qui valide à la sortie', async () => {
    const lecture = monter(ChampSaisie, { modelValue: 12, modifiable: false, etiquette: 'Enveloppe' })
    expect(lecture.find('input').exists()).toBe(false)
    expect(lecture.text()).toContain('12')
    const edition = monter(ChampSaisie, { modelValue: 12, modifiable: true, etiquette: 'Enveloppe', effacable: true })
    const champ = edition.get('input')
    await champ.setValue('15,5')
    await champ.trigger('blur')
    await champ.setValue('')
    await champ.trigger('blur')
    expect(edition.emitted('valider')).toEqual([[15.5], [null]])
  })
})

const montants = (): MontantsInitiativeApi => ({
  initiative: 'INI-001', chiffree: true, provisoire: false, debutEffectif: '2027-T1', dureeReference: 4, dureeEffective: 4, etalee: false, finEffective: '2027-T4', debutRun: '2028-T1',
  coutSaisi: 800_000,
  accompagnement: { demande: 80_000, alloue: 80_000, nature: 'opex' },
  coutTotalDemande: 880_000, coutTotalAlloue: 880_000, reduction: 0,
  sousEnveloppesAllouees: [{ libelle: 'Socle', montant: 800_000, nature: 'capex', source: 'interne' }],
  partAnterieure: 0, buildExercice: 880_000, report: 0, runExercice: 0, totalExercice: 880_000,
  compositionExercice: { interne: 800_000, externe: 0, accompagnement: 80_000, capex: 800_000, opex: 80_000, chargeInterneEuros: 800_000 },
  phasage: [{ trimestre: '2027-T1', build: 220_000 }, { trimestre: '2027-T2', build: 220_000 }, { trimestre: '2027-T3', build: 220_000 }, { trimestre: '2027-T4', build: 220_000 }],
  trimestresExercice: ['2027-T1', '2027-T2', '2027-T3', '2027-T4'].map((trimestre, i) => ({
    trimestre, build: 220_000, run: 0, total: 220_000, chargeInterneEuros: 200_000, chargeInterneJh: 330 + i, transverses: [],
  })),
  statutBudget: 'qualifiee', alertes: [],
})
const complementsInitiative = (): ComplementsInitiativeApi => ({
  tj: 600, tjTransverse: 600, joursProductifsTrimestre: 50, accompagnementPct: 10,
  composition: { interne: 800_000, externe: 0, accompagnement: 80_000, capex: 800_000, opex: 80_000 },
  partsExercice: { sousEnveloppes: [800_000], accompagnement: 80_000 },
  chargeInterne: { euros: 800_000, jh: 1_333 },
  transverses: [{ code: 'securite', pourcentage: 5, surcharge: false, euros: 40_000, jh: 67 }, { code: 'data', pourcentage: 8, surcharge: true, euros: 64_000, jh: 107 }],
})

describe('Onglet Budget de l\'initiative (maquette 31)', () => {
  it('helpers d\'affichage : bornes, trimestres affichés (exercice puis quatre suivants), charge de l\'exercice', () => {
    const m = montants()
    expect(bornesPhasage(m).exercice).toEqual({ debut: '2027-T1', fin: '2027-T4' })
    expect(bornesPhasage(m).report).toBeNull()
    expect(trimestresAffiches(m)).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4'])
    expect(chargeDeLExercice(m)).toEqual({ jh: 1_326, pic: { jh: 333, etp: undefined } })
  })
  it('phasage : un quart par trimestre, décompte et total de l\'exercice du serveur', () => {
    const w = monter(PhasageInitiative, { montants: montants(), runAnnuel: null, annee: 2027 })
    expect(w.findAll('[data-trimestre]')).toHaveLength(8)
    expect(sansEspaceInsecable(w.get('[data-testid="total-exercice"]').text())).toBe('880')
  })
  it('phasage : sans chiffrage, un message plutôt qu\'un tableau vide', () => {
    const w = monter(PhasageInitiative, { montants: { ...montants(), chiffree: false }, runAnnuel: null, annee: 2027 })
    expect(w.findAll('[data-trimestre]')).toHaveLength(0)
    expect(w.find('dl').exists()).toBe(false)
  })
  it('charge interne et transverse : % surchargés signalés, lecture seule sans saisie', () => {
    const w = monter(ChargesInitiative, { montants: montants(), complements: complementsInitiative(), annee: 2027, libelle: 'Digital', modifiable: false })
    expect(w.findAll('tr[data-fonction]')).toHaveLength(2)
    expect(w.text()).toContain('Data')
    expect(w.find('button').exists()).toBe(false)
  })
  it('charge transverse modifiable : vider un % rétablit celui de l\'exercice', async () => {
    const w = monter(ChargesInitiative, { montants: montants(), complements: complementsInitiative(), annee: 2027, libelle: 'Digital', modifiable: true })
    const champs = w.findAllComponents(ChampSaisie)
    expect(champs).toHaveLength(2)
    champs[1]?.vm.$emit('valider', null)
    expect(w.emitted('surcharger')?.[0]).toEqual(['data', null])
  })
  it('run nouveau : sans run, un seul champ ; un run affiche début et nature', () => {
    const sans = monter(RunInitiative, { run: null, modifiable: true })
    expect(sans.findAllComponents(ChampSaisie)).toHaveLength(1)
    const avec = monter(RunInitiative, { run: { annuel: 120_000, debut: 'livraison', nature: 'licences' }, modifiable: false })
    expect(avec.text()).toContain('120')
    expect(avec.find('button').exists()).toBe(false)
  })
  it('run nouveau : saisir un montant sans run annonce un run complet en euros ; vider retire le run', () => {
    const w = monter(RunInitiative, { run: null, modifiable: true })
    const champ = w.getComponent(ChampSaisie)
    champ.vm.$emit('valider', 30)
    champ.vm.$emit('valider', null)
    expect(w.emitted('changer')?.[0]).toEqual([{ debut: 'livraison', nature: 'autre', annuel: 30_000 }])
    expect(w.emitted('changer')?.[1]).toEqual([null])
  })
})
