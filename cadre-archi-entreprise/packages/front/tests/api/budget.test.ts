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
    await api.definirParametresPortefeuilleExercice({ id: 'EXE-2027', empreinte: 'e1', portefeuille: 'digital', tj: 700 })
    await api.definirFonctionTransverse({ id: 'EXE-2027', empreinte: 'e1', code: 'securite', capaciteEtp: null })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/definirParametresExercice', { id: 'EXE-2027', empreinte: 'e1', enveloppe: null, ventilation: true }],
      ['POST', 'commandes/definirParametresPortefeuilleExercice', { id: 'EXE-2027', empreinte: 'e1', portefeuille: 'digital', tj: 700 }],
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
