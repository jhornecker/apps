import { describe, expect, it } from 'vitest'
import { creerApiBudget } from '~/api/budget'
import { creerApiRoadmap } from '~/api/roadmap'
import { transportMemoire } from '../socle/transport-memoire'

const resume = (t: ReturnType<typeof transportMemoire>): string[] => t.appels.map((a) => `${a.methode} ${a.chemin}`)

describe('client budget : exercice, snapshots, passage, clôture', () => {
  it('lit l’exercice, ses listes et ses synthèses, identifiants encodés', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.listerExercices()
    await api.lireExercice({ exercice: 'EXE-2027' })
    await api.lireExercice({ exercice: 'a/b' })
    await api.listerSnapshots({ exercice: 'EXE-2027' })
    await api.listerArbitragesBudgetaires({ exercice: 'EXE-2027' })
    await api.lireSynthesesCampagnes({ exercice: 'EXE-2027' })
    await api.lirePassageExercice({ exercice: 'EXE-2027' })
    expect(resume(t)).toEqual([
      'GET budget/exercices',
      'GET budget/exercices/EXE-2027',
      'GET budget/exercices/a%2Fb',
      'GET budget/exercices/EXE-2027/snapshots',
      'GET budget/exercices/EXE-2027/arbitrages',
      'GET budget/exercices/EXE-2027/syntheses-campagnes',
      'GET budget/exercices/EXE-2027/passage',
    ])
  })

  it('ne met dans la requête de l’historique que les filtres donnés, dans l’ordre objet, auteur, depuis', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.lireHistoriqueExercice({ exercice: 'EXE-2027' })
    await api.lireHistoriqueExercice({ exercice: 'EXE-2027', depuis: '2027-01-08T10:00:00Z', auteur: 'Alice', objet: 'INI-001' })
    expect(resume(t)).toEqual([
      'GET budget/exercices/EXE-2027/historique',
      'GET budget/exercices/EXE-2027/historique?objet=INI-001&auteur=Alice&depuis=2027-01-08T10%3A00%3A00Z',
    ])
  })

  it('lit un snapshot (comparaison, acte) et la clôture d’une campagne', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.comparerSnapshot({ id: 'CLI-1' })
    await api.previsualiserActe({ id: 'CLI-1' })
    await api.previsualiserCloture({ campagne: 'EXE-2027-T1' })
    expect(resume(t)).toEqual([
      'GET budget/snapshots/CLI-1/comparaison',
      'GET budget/snapshots/CLI-1/acte',
      'GET budget/campagnes/EXE-2027-T1/cloture',
    ])
  })

  it('envoie les saisies de l’exercice en POST avec leur corps tel quel', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.definirParametresExercice({ id: 'EXE-2027', empreinte: 'e1', enveloppe: null, ventilation: true })
    await api.definirParametresPortefeuilleExercice({ id: 'EXE-2027', empreinte: 'e1', portefeuille: 'digital', enveloppe: 700 })
    await api.definirFonctionTransverse({ id: 'EXE-2027', empreinte: 'e1', code: 'securite', capaciteEtp: null })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/definirParametresExercice', { id: 'EXE-2027', empreinte: 'e1', enveloppe: null, ventilation: true }],
      ['POST', 'commandes/definirParametresPortefeuilleExercice', { id: 'EXE-2027', empreinte: 'e1', portefeuille: 'digital', enveloppe: 700 }],
      ['POST', 'commandes/definirFonctionTransverse', { id: 'EXE-2027', empreinte: 'e1', code: 'securite', capaciteEtp: null }],
    ])
  })

  it('envoie l’acte, le passage, la clôture et la revue du reste à faire', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.acterSnapshot({ id: 'CLI-1', seance: 'INS-004', titre: 'Arbitrage' })
    await api.ouvrirExerciceSuivant({ exercice: 'EXE-2027', empreinte: 'e1', titre: 'Exercice 2028' })
    await api.ouvrirExerciceSuivant({ exercice: 'EXE-2027', titre: 'Exercice 2028' })
    await api.cloturerCampagne({ campagne: 'EXE-2027-T1', empreinte: 'e1', titre: 'Clôture' })
    await api.cloturerExercice({ exercice: 'EXE-2027', empreinte: 'e1', titre: 'Clôture annuelle', seance: 'INS-004', motif: 'ok' })
    await api.reviserResteAFaire({ id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', campagne: 'EXE-2027-T1', resteAFaire: 1000, dureeRestante: 2, featuresLivreesPct: null })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/acterSnapshot', { id: 'CLI-1', seance: 'INS-004', titre: 'Arbitrage' }],
      ['POST', 'commandes/ouvrirExerciceSuivant', { exercice: 'EXE-2027', empreinte: 'e1', titre: 'Exercice 2028' }],
      ['POST', 'commandes/ouvrirExerciceSuivant', { exercice: 'EXE-2027', titre: 'Exercice 2028' }],
      ['POST', 'commandes/cloturerCampagne', { campagne: 'EXE-2027-T1', empreinte: 'e1', titre: 'Clôture' }],
      ['POST', 'commandes/cloturerExercice', { exercice: 'EXE-2027', empreinte: 'e1', titre: 'Clôture annuelle', seance: 'INS-004', motif: 'ok' }],
      ['POST', 'commandes/reviserResteAFaire', { id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', campagne: 'EXE-2027-T1', resteAFaire: 1000, dureeRestante: 2, featuresLivreesPct: null }],
    ])
  })

  it('exporte les slides du budget et du coût par équipe (client roadmap)', async () => {
    const t = transportMemoire()
    const api = creerApiRoadmap(t)
    await api.exporterSlideBudget({ exercice: 'EXE-2027' })
    await api.exporterSlideCoutEquipes({ trimestre: '2027-T1' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/exporterSlideBudget', { exercice: 'EXE-2027' }],
      ['POST', 'commandes/exporterSlideCoutEquipes', { trimestre: '2027-T1' }],
    ])
  })

})

describe('client budget : campagnes, grille, roadmap, fiche d’arbitrage, chiffrage', () => {
  it('lit la synthèse, la grille et le coût × valeur d’une campagne, critères et identifiants encodés', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.lireSyntheseCampagne({ campagne: 'EXE-2027-T1' })
    await api.lireGrilleCampagne({ campagne: 'EXE-2027-T1', affichage: 'classique', tri: null })
    await api.lireGrilleCampagne({ campagne: 'EXE-2027-T1', affichage: 'portefeuille', tri: { colonne: 'priorite', sens: 'asc' } })
    await api.lireGrilleCampagne({ campagne: 'EXE-2027-T1', affichage: 'classique', tri: { colonne: 'build', sens: 'asc' } })
    await api.lireCoutValeurCampagne({ campagne: 'EXE-2027-T1', portefeuille: null })
    await api.lireCoutValeurCampagne({ campagne: 'EXE-2027-T1', portefeuille: 'dig ital' })
    expect(resume(t)).toEqual([
      'GET budget/campagnes/EXE-2027-T1/synthese',
      'GET budget/campagnes/EXE-2027-T1/grille',
      'GET budget/campagnes/EXE-2027-T1/grille?affichage=portefeuille&tri=priorite%3Aasc',
      'GET budget/campagnes/EXE-2027-T1/grille?tri=build%3Aasc',
      'GET budget/campagnes/EXE-2027-T1/cout-valeur',
      'GET budget/campagnes/EXE-2027-T1/cout-valeur?portefeuille=dig%20ital',
    ])
  })

  it('lit l’aperçu d’ouverture avec sa requête, et les trois roadmaps avec ou sans campagne', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.lireApercuOuverture({ exercice: 'EXE-2027', requete: 'nature=periode&debut=3&duree=1' })
    await api.lireRoadmapCampagne({ exercice: 'EXE-2027', campagne: null })
    await api.lireRoadmapBudget({ exercice: 'EXE-2027', campagne: 'EXE-2027-T1' })
    await api.lireRoadmapCapacitaire({ exercice: 'EXE-2027', campagne: 'EXE-2027-T1' })
    expect(resume(t)).toEqual([
      'GET budget/exercices/EXE-2027/apercu-ouverture?nature=periode&debut=3&duree=1',
      'GET budget/exercices/EXE-2027/roadmap',
      'GET budget/exercices/EXE-2027/roadmap-budget?campagne=EXE-2027-T1',
      'GET budget/exercices/EXE-2027/roadmap-capacitaire?campagne=EXE-2027-T1',
    ])
  })

  it('lit la fiche d’arbitrage, son aperçu, le reste à faire et les montants d’une initiative', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.lireFicheArbitrage({ id: 'INI-001', exercice: 'EXE-2027' })
    await api.lireFicheArbitrage({ id: 'INI-001', exercice: 'EXE-2027', campagne: 'EXE-2027-T1' })
    await api.previsualiserArbitrage({ id: 'INI-001', exercice: 'EXE-2027', coutTotal: 600_000 })
    await api.previsualiserArbitrage({ id: 'INI-001', exercice: 'EXE-2027', build: 120_000 })
    await api.lireApercuResteAFaire({ id: 'INI-001', exercice: 'EXE-2027', resteAFaire: 700_000, duree: 3 })
    await api.lireMontantsInitiative({ id: 'a/b', exercice: 'EXE-2027' })
    expect(resume(t)).toEqual([
      'GET budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027',
      'GET budget/initiatives/INI-001/fiche-arbitrage?exercice=EXE-2027&campagne=EXE-2027-T1',
      'GET budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&coutTotal=600000',
      'GET budget/initiatives/INI-001/apercu-arbitrage?exercice=EXE-2027&build=120000',
      'GET budget/initiatives/INI-001/reste-a-faire?exercice=EXE-2027&resteAFaire=700000&duree=3',
      'GET budget/initiatives/a%2Fb/montants?exercice=EXE-2027',
    ])
  })

  it('envoie les commandes de campagne et de lissage en POST avec leur corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/ouvrirCampagne': { campagne: 'EXE-2027-T3' } })
    const api = creerApiBudget(t)
    expect(await api.ouvrirCampagne({ exercice: 'EXE-2027', empreinte: 'e1', nature: 'periode', debut: 3, dureeTrimestres: 1, portefeuilles: ['digital'] })).toEqual({ campagne: 'EXE-2027-T3' })
    await api.modifierCampagne({ campagne: 'EXE-2027-T3', empreinte: 'e1', nature: 'annuelle', debut: 1, dureeTrimestres: 4 })
    await api.retenirDansCampagne({ id: 'INI-001', empreinte: 'e1', campagne: 'EXE-2027-T1' })
    await api.retirerDeCampagne({ id: 'INI-001', empreinte: 'e1' })
    await api.proposerLissageCampagne({ exercice: 'EXE-2027', campagne: 'EXE-2027-T1' })
    await api.appliquerLissageCampagne({ exercice: 'EXE-2027', decalages: [{ initiative: 'INI-001', de: '2027-T1', a: '2027-T2', empreinte: 'e1' }] })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/ouvrirCampagne', { exercice: 'EXE-2027', empreinte: 'e1', nature: 'periode', debut: 3, dureeTrimestres: 1, portefeuilles: ['digital'] }],
      ['POST', 'commandes/modifierCampagne', { campagne: 'EXE-2027-T3', empreinte: 'e1', nature: 'annuelle', debut: 1, dureeTrimestres: 4 }],
      ['POST', 'commandes/retenirDansCampagne', { id: 'INI-001', empreinte: 'e1', campagne: 'EXE-2027-T1' }],
      ['POST', 'commandes/retirerDeCampagne', { id: 'INI-001', empreinte: 'e1' }],
      ['POST', 'commandes/proposerLissageCampagne', { exercice: 'EXE-2027', campagne: 'EXE-2027-T1' }],
      ['POST', 'commandes/appliquerLissageCampagne', { exercice: 'EXE-2027', decalages: [{ initiative: 'INI-001', de: '2027-T1', a: '2027-T2', empreinte: 'e1' }] }],
    ])
  })

  it('envoie les gestes d’arbitrage et le chiffrage d’une initiative en POST avec leur corps tel quel', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.retenirInitiative({ id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', priorite: 'p1' })
    await api.definirStatutBudget({ id: 'INI-001', empreinte: 'e1', statut: 'non_retenue' })
    await api.definirPriorite({ id: 'INI-001', priorite: 'p2' })
    await api.definirDemarrage({ id: 'INI-001', demarrage: '2027-T2' })
    await api.definirDemarrage({ id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', demarrage: null, dureeTrimestres: 3 })
    await api.definirEtalement({ id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', build: null })
    await api.acterAjustement({ id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', coutTotal: 600_000, motif: 'revue' })
    await api.definirAnnotationArbitrage({ id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', annotation: null })
    await api.definirSousEnveloppes({ id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', sousEnveloppes: [{ libelle: null, montant: 1, nature: 'capex', source: 'interne' }] })
    await api.definirRunInitiative({ id: 'INI-001', empreinte: 'e1', run: null })
    await api.definirTransversesInitiative({ id: 'INI-001', empreinte: 'e1', transversesPct: { securite: 5 } })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/retenirInitiative', { id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', priorite: 'p1' }],
      ['POST', 'commandes/definirStatutBudget', { id: 'INI-001', empreinte: 'e1', statut: 'non_retenue' }],
      ['POST', 'commandes/definirPriorite', { id: 'INI-001', priorite: 'p2' }],
      ['POST', 'commandes/definirDemarrage', { id: 'INI-001', demarrage: '2027-T2' }],
      ['POST', 'commandes/definirDemarrage', { id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', demarrage: null, dureeTrimestres: 3 }],
      ['POST', 'commandes/definirEtalement', { id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', build: null }],
      ['POST', 'commandes/acterAjustement', { id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', coutTotal: 600_000, motif: 'revue' }],
      ['POST', 'commandes/definirAnnotationArbitrage', { id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', annotation: null }],
      ['POST', 'commandes/definirSousEnveloppes', { id: 'INI-001', empreinte: 'e1', exercice: 'EXE-2027', sousEnveloppes: [{ libelle: null, montant: 1, nature: 'capex', source: 'interne' }] }],
      ['POST', 'commandes/definirRunInitiative', { id: 'INI-001', empreinte: 'e1', run: null }],
      ['POST', 'commandes/definirTransversesInitiative', { id: 'INI-001', empreinte: 'e1', transversesPct: { securite: 5 } }],
    ])
  })
})

describe('client budget : consommé et atterrissage (UX-E36)', () => {
  it('lit l’atterrissage (avec « étaler ») et le suivi, et envoie les commandes par leur nom', async () => {
    const t = transportMemoire()
    const api = creerApiBudget(t)
    await api.lireAtterrissage({ id: 'INI-1' })
    await api.lireAtterrissage({ id: 'INI-1', etalerJusqua: '2028-T2' })
    await api.lireSuiviConsomme({ exercice: 'EX-2027' })
    await api.releverConsomme({ id: 'INI-1', empreinte: 'e', trimestre: '2027-T1', euros: 40_000 })
    await api.retirerRallonge({ decision: 'DEC-1' })
    expect(resume(t)).toEqual([
      'GET budget/initiatives/INI-1/landing',
      'GET budget/initiatives/INI-1/landing?etalerJusqua=2028-T2',
      'GET budget/consumption-follow-up?exercice=EX-2027',
      'POST commandes/releverConsomme',
      'POST commandes/retirerRallonge',
    ])
  })
})
