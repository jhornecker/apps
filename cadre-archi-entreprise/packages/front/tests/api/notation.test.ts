import { describe, expect, it } from 'vitest'
import { creerApiNotation } from '~/api/notation'
import { transportMemoire } from '../socle/transport-memoire'

describe('client notation', () => {
  it('lit la notation, le parc, la carte, les seuils et les évaluations sur les bons chemins', async () => {
    const t = transportMemoire()
    const api = creerApiNotation(t)
    await api.lireOngletNotation({ id: 'APP-001' })
    await api.lireSyntheseNotation({ id: 'APP-001' })
    await api.lireApercuNotation({ id: 'APP-001', requete: 'dette=forte' })
    await api.lireNotationParc({ requete: '' })
    await api.lireNotationParc({ requete: 'tri=sante&sens=asc' })
    await api.lireCarteTime({ requete: '' })
    await api.lireCarteTime({ requete: 'criticite=haute' })
    await api.lireEcranSeuilsNotation()
    await api.lireApercuSeuilsNotation({ requete: 'delaiRevueMois=6' })
    await api.lireEvaluation({ id: 'EVA-001' })
    await api.lireOngletEvaluations({ id: 'APP-001' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET applications/APP-001/notation/onglet',
      'GET applications/APP-001/notation/synthese',
      'GET applications/APP-001/notation/apercu?dette=forte',
      'GET notation/parc',
      'GET notation/parc?tri=sante&sens=asc',
      'GET notation/carte-time',
      'GET notation/carte-time?criticite=haute',
      'GET parametrage/notation/ecran',
      'GET parametrage/notation/apercu?delaiRevueMois=6',
      'GET evaluations/EVA-001',
      'GET applications/APP-001/evaluations/onglet',
    ])
  })

  it('encode les identifiants dans les chemins', async () => {
    const t = transportMemoire()
    await creerApiNotation(t).lireOngletNotation({ id: 'a/b' })
    expect(t.appels[0]?.chemin).toBe('applications/a%2Fb/notation/onglet')
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire()
    const api = creerApiNotation(t)
    const appels: [string, () => Promise<unknown>, unknown][] = [
      ['noterApplication', () => api.noterApplication({ id: 'APP-001', criticite: 'haute' }), { id: 'APP-001', criticite: 'haute' }],
      ['renseignerCriteres', () => api.renseignerCriteres({ id: 'APP-001', nombreUtilisateurs: 12 }), { id: 'APP-001', nombreUtilisateurs: 12 }],
      ['retenirNotes', () => api.retenirNotes({ id: 'APP-001', sante: { mode: 'proposee' } }), { id: 'APP-001', sante: { mode: 'proposee' } }],
      ['marquerNotationRevue', () => api.marquerNotationRevue({ id: 'APP-001' }), { id: 'APP-001' }],
      ['modifierSeuilsNotation', () => api.modifierSeuilsNotation({ seuils: { delaiRevueMois: 6 } }), { seuils: { delaiRevueMois: 6 } }],
      ['demanderPropositionsNotation', () => api.demanderPropositionsNotation({ sansNote: true }), { sansNote: true }],
      ['retenirPropositionsNotation', () => api.retenirPropositionsNotation({ id: 'APP-001', criteres: ['dette'] }), { id: 'APP-001', criteres: ['dette'] }],
      ['ecarterPropositionNotation', () => api.ecarterPropositionNotation({ id: 'APP-001', critere: 'dette' }), { id: 'APP-001', critere: 'dette' }],
      ['exporterNotationParc', () => api.exporterNotationParc(), {}],
      ['previsualiserImportNotation', () => api.previsualiserImportNotation({ nom: 'a.xlsx', contenuBase64: 'QQ==' }), { nom: 'a.xlsx', contenuBase64: 'QQ==' }],
      ['appliquerImportNotation', () => api.appliquerImportNotation({ nom: 'a.xlsx', contenuBase64: 'QQ==', retenus: ['APP-001'] }), { nom: 'a.xlsx', contenuBase64: 'QQ==', retenus: ['APP-001'] }],
      ['noterArchitecture', () => api.noterArchitecture({ id: 'APP-001', note: 4, commentaire: null }), { id: 'APP-001', note: 4, commentaire: null }],
      ['evaluerFamilles', () => api.evaluerFamilles({ id: 'APP-001', avis: [{ cible: 'F1', avis: null }] }), { id: 'APP-001', avis: [{ cible: 'F1', avis: null }] }],
      ['lancerEvaluation', () => api.lancerEvaluation({ application: 'APP-001' }), { application: 'APP-001' }],
      ['modifierGraphe', () => api.modifierGraphe({ id: 'EVA-001', graphe: { elements: [] } }), { id: 'EVA-001', graphe: { elements: [] } }],
      ['importerGrapheMarkdown', () => api.importerGrapheMarkdown({ id: 'EVA-001', markdown: '# x' }), { id: 'EVA-001', markdown: '# x' }],
      ['trancherContradiction', () => api.trancherContradiction({ id: 'EVA-001', cle: 'c1', issue: 'retenue' }), { id: 'EVA-001', cle: 'c1', issue: 'retenue' }],
      ['validerGraphe', () => api.validerGraphe({ id: 'EVA-001' }), { id: 'EVA-001' }],
      ['enregistrerVerdict', () => api.enregistrerVerdict({ id: 'EVA-001', regle: 'REG-A-01', statut: null }), { id: 'EVA-001', regle: 'REG-A-01', statut: null }],
      ['creerNcDepuisEvaluation', () => api.creerNcDepuisEvaluation({ id: 'EVA-001', regles: ['REG-A-01'] }), { id: 'EVA-001', regles: ['REG-A-01'] }],
      ['redigerAdrEvaluation', () => api.redigerAdrEvaluation({ id: 'EVA-001', decideur: 'a.durand' }), { id: 'EVA-001', decideur: 'a.durand' }],
      ['validerEvaluation', () => api.validerEvaluation({ id: 'EVA-001' }), { id: 'EVA-001' }],
      ['telechargerSchemaEvaluation', () => api.telechargerSchemaEvaluation({ id: 'EVA-001', niveau: 'c4' }), { id: 'EVA-001', niveau: 'c4' }],
      ['proposerVerdicts', () => api.proposerVerdicts({ id: 'EVA-001' }), { id: 'EVA-001' }],
      ['retenirVerdictsProposes', () => api.retenirVerdictsProposes({ id: 'EVA-001' }), { id: 'EVA-001' }],
      ['ecarterVerdictPropose', () => api.ecarterVerdictPropose({ id: 'EVA-001', regle: 'REG-A-01' }), { id: 'EVA-001', regle: 'REG-A-01' }],
    ]
    for (const [, appel] of appels) await appel()
    expect(t.appels).toEqual(appels.map(([nom, , corps]) => ({ methode: 'POST', chemin: `commandes/${nom}`, corps })))
  })
})
