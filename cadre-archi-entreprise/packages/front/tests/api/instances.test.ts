import { describe, expect, it } from 'vitest'
import { creerApiInstances } from '~/api/instances'
import { transportMemoire } from '../socle/transport-memoire'

describe('client instances', () => {
  it('lit l’agenda, les transcriptions, les décisions et la jurisprudence, identifiants encodés', async () => {
    const t = transportMemoire()
    const api = creerApiInstances(t)
    await api.lireAgenda()
    await api.lireAgenda({ typeInstance: 'comite_mep' })
    await api.lireEcheances()
    await api.lireTranscription({ revue: 'REV-2027-01' })
    await api.lireFournisseursTranscription()
    await api.lireInvitation({ revue: 'REV-2027-01' })
    await api.lirePropositionsTranscription({ revue: 'REV-2027-01' })
    await api.lireAlertesDecision({ id: 'DEC-001' })
    await api.lireDecisionsEnAttente({ groupe: 'enjeu' })
    await api.lireJurisprudence({ id: 'a/b' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET agenda',
      'GET agenda?typeInstance=comite_mep',
      'GET agenda/echeances',
      'GET instances/REV-2027-01/transcription',
      'GET transcriptions/fournisseurs',
      'GET instances/REV-2027-01/invitation',
      'GET instances/REV-2027-01/propositions',
      'GET decisions/DEC-001/alertes',
      'GET decisions-en-attente?groupe=enjeu',
      'GET jurisprudence/a%2Fb',
    ])
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/planifierRevue': { id: 'REV-2027-02' }, 'commandes/importerTranscription': { transcription: { nombreSegments: 3 } } })
    const api = creerApiInstances(t)
    const action = { libelle: 'Suivre', responsable: 'a.durand', echeance: '2027-03-01', statut: 'fait' }
    expect(await api.planifierRevue({ typeInstance: 'comite_dsi', date: '2027-03-01', dureeMin: 60, titre: 'Comité' })).toEqual({ id: 'REV-2027-02' })
    await api.proposerOrdreDuJour({ revue: 'REV-2027-01' })
    await api.validerOrdreDuJour({ revue: 'REV-2027-01', sujets: [{ id: 'ADR-001', ordre: 1 }] })
    await api.desinscrireAdr({ revue: 'REV-2027-01', id: 'ADR-001' })
    await api.gererActionRevue({ revue: 'REV-2027-01', operation: 'modifier', index: 0, action })
    await api.gererActionRevue({ revue: 'REV-2027-01', operation: 'retirer', index: 0 })
    await api.redigerCompteRendu({ revue: 'REV-2027-01', compteRendu: 'ok' })
    await api.cloreRevue({ revue: 'REV-2027-01', actions: [] })
    expect(await api.importerTranscription({ revue: 'REV-2027-01', fournisseur: 'manuel', reunion: 'R1' })).toEqual({ transcription: { nombreSegments: 3 } })
    await api.importerTranscription({ revue: 'REV-2027-01', fournisseur: 'manuel', fichier: { nom: 'a.vtt', contenuBase64: 'AA==' } })
    await api.importerCommentaires({ revue: 'REV-2027-01', commentaires: [{ objet: 'ADR-001', segments: [1, 2], note: 'n' }] })
    await api.proposerIssuesDepuisTranscription({ revue: 'REV-2027-01' })
    await api.validerPropositionsRevue({ revue: 'REV-2027-01', issues: [{ adr: 'ADR-001', decision: 'ecarter' }], actions: [] })
    await api.validerPropositionsRevue({ revue: 'REV-2027-01', issues: [], actions: [{ index: 0, decision: 'retenir', libelle: 'x', responsable: 'y' }] })
    await api.appliquerIssuesRetenues({ revue: 'REV-2027-01' })
    await api.proposerArbitrage({ nature: 'adherence_conflit', initiatives: ['INI-001', 'INI-002'] })
    await api.gererTacheAdr({ adr: 'ADR-001', operation: 'statut', id: 'T1', statut: 'faite' })
    await api.proposerDecisionsComparables({ initiative: 'INI-001' })
    expect(t.appels.slice(0, 18).map((a) => [a.methode, a.chemin])).toEqual([
      ...['planifierRevue', 'proposerOrdreDuJour', 'validerOrdreDuJour', 'desinscrireAdr', 'gererActionRevue', 'gererActionRevue', 'redigerCompteRendu', 'cloreRevue',
        'importerTranscription', 'importerTranscription', 'importerCommentaires', 'proposerIssuesDepuisTranscription', 'validerPropositionsRevue', 'validerPropositionsRevue',
        'appliquerIssuesRetenues', 'proposerArbitrage', 'gererTacheAdr', 'proposerDecisionsComparables'].map((c) => ['POST', `commandes/${c}`]),
    ])
    await api.inscrireDecision({ revue: 'REV-2027-01', decision: 'DEC-001' })
    await api.replanifierPoint({ decision: 'DEC-001', de: 'REV-2027-01', vers: 'REV-2027-02' })
    await api.soumettreDecision({ id: 'DEC-001' })
    await api.proposerScenariosDossier({ decision: 'DEC-001', source: 'echange', message: 'Deux scénarios' })
    expect(t.appels.slice(-4).map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/inscrireDecision', { revue: 'REV-2027-01', decision: 'DEC-001' }],
      ['POST', 'commandes/replanifierPoint', { decision: 'DEC-001', de: 'REV-2027-01', vers: 'REV-2027-02' }],
      ['POST', 'commandes/soumettreDecision', { id: 'DEC-001' }],
      ['POST', 'commandes/proposerScenariosDossier', { decision: 'DEC-001', source: 'echange', message: 'Deux scénarios' }],
    ])
    expect(t.appels[4]?.corps).toEqual({ revue: 'REV-2027-01', operation: 'modifier', index: 0, action })
    expect(t.appels[5]?.corps).toEqual({ revue: 'REV-2027-01', operation: 'retirer', index: 0 })
    expect(t.appels[9]?.corps).toEqual({ revue: 'REV-2027-01', fournisseur: 'manuel', fichier: { nom: 'a.vtt', contenuBase64: 'AA==' } })
    expect(t.appels[12]?.corps).toEqual({ revue: 'REV-2027-01', issues: [{ adr: 'ADR-001', decision: 'ecarter' }], actions: [] })
  })
})
