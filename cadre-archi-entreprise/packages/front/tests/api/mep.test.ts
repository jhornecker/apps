import { describe, expect, it } from 'vitest'
import { creerApiMep } from '~/api/mep'
import { transportMemoire } from '../socle/transport-memoire'

describe('client mises en production', () => {
  it('lit la vue d’une initiative et celle d’une séance du comité, identifiants encodés', async () => {
    const t = transportMemoire()
    const api = creerApiMep(t)
    await api.lireMisesEnProduction({ id: 'INI-001' })
    await api.lireSeanceMep({ seance: 'REV-2027-01' })
    await api.lireSeanceMep({ seance: 'a/b' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET objets/INI-001/mises-en-production',
      'GET instances/REV-2027-01/mises-en-production',
      'GET instances/a%2Fb/mises-en-production',
    ])
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/ajouterRelease': { releases: [{ id: 'INI-001-R1' }] } })
    const api = creerApiMep(t)
    await api.definirDocumentGouvernance({ initiative: 'INI-001', type: 'hld', url: 'https://x', libelle: 'HLD' })
    expect(await api.ajouterRelease({ initiative: 'INI-001', version: '1.0', lot: null, prevue: '2027-06-01' })).toEqual({ releases: [{ id: 'INI-001-R1' }] })
    await api.modifierRelease({ release: 'INI-001-R1', commentaire: 'ok' })
    await api.inscrireRelease({ release: 'INI-001-R1', seance: 'REV-2027-01' })
    await api.retirerInscription({ release: 'INI-001-R1' })
    await api.deciderRelease({ release: 'INI-001-R1', seance: 'REV-2027-01', decision: 'rejetee', nc: { intitule: 'x', description: 'y', bloquante: true } })
    await api.requalifierNc({ nc: 'NC-001', bloquante: false })
    await api.leverNcComite({ nc: 'NC-001' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/definirDocumentGouvernance', { initiative: 'INI-001', type: 'hld', url: 'https://x', libelle: 'HLD' }],
      ['POST', 'commandes/ajouterRelease', { initiative: 'INI-001', version: '1.0', lot: null, prevue: '2027-06-01' }],
      ['POST', 'commandes/modifierRelease', { release: 'INI-001-R1', commentaire: 'ok' }],
      ['POST', 'commandes/inscrireRelease', { release: 'INI-001-R1', seance: 'REV-2027-01' }],
      ['POST', 'commandes/retirerInscription', { release: 'INI-001-R1' }],
      ['POST', 'commandes/deciderRelease', { release: 'INI-001-R1', seance: 'REV-2027-01', decision: 'rejetee', nc: { intitule: 'x', description: 'y', bloquante: true } }],
      ['POST', 'commandes/requalifierNc', { nc: 'NC-001', bloquante: false }],
      ['POST', 'commandes/leverNcComite', { nc: 'NC-001' }],
    ])
  })
})

describe('client fiche de passage (UX-E37)', () => {
  it('envoie les gestes de la fiche et le verdict avec réserves tels quels', async () => {
    const t = transportMemoire()
    const api = creerApiMep(t)
    await api.marquerPointPassage({ release: 'INI-001-R1', seance: 'INS-22', point: 'perimetre_version', etat: 'fait', note: 'ok' })
    await api.ajouterEntreePassage({ release: 'INI-001-R1', seance: 'INS-22', rubrique: 'exploitation', libelle: 'Prévenir le support' })
    await api.retirerEntreePassage({ release: 'INI-001-R1', seance: 'INS-22', entree: 'aj_1' })
    await api.deciderRelease({ release: 'INI-001-R1', seance: 'INS-22', decision: 'validee_sous_reserve', reserves: [{ libelle: 'x', responsable: 'p.morel', echeance: '2027-01-23' }] })
    await api.ouvrirNcComite({ initiative: 'INI-001', release: 'INI-001-R1', intitule: 'x', bloquante: true })
    expect(t.appels.map((a) => [a.methode, a.chemin])).toEqual([
      ['POST', 'commandes/marquerPointPassage'], ['POST', 'commandes/ajouterEntreePassage'], ['POST', 'commandes/retirerEntreePassage'], ['POST', 'commandes/deciderRelease'], ['POST', 'commandes/ouvrirNcComite'],
    ])
    expect(t.appels[3]?.corps).toMatchObject({ decision: 'validee_sous_reserve', reserves: [{ responsable: 'p.morel' }] })
  })
})
