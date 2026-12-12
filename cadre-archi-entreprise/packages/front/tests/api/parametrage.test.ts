import { describe, expect, it } from 'vitest'
import { creerApiParametrage } from '~/api/parametrage'
import { transportMemoire } from '../socle/transport-memoire'

describe('client paramétrage', () => {
  it('lit personnes, équipes, portefeuilles, notifications, licence et extensions sur les bons chemins', async () => {
    const t = transportMemoire()
    const api = creerApiParametrage(t)
    await api.lirePersonnes()
    await api.lireAccesPersonnes()
    await api.rechercherPersonnes({ q: 'Inès & co' })
    await api.lireEquipes()
    await api.lireEcartEquipes({ trimestre: '2027-T1' })
    await api.lireApercuEcartEquipes({ requete: 'trimestre=2027-T1&portefeuille=digital&enveloppe=100' })
    await api.lireApercuCoutEquipe({ requete: 'coutInternes=1000' })
    await api.lirePortefeuilles()
    await api.lireReglagesNotifications()
    await api.lirePreferencesNotifications()
    await api.lireLicence()
    await api.lireExtensions()
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET parametrage/personnes',
      'GET parametrage/personnes/acces',
      'GET personnes/recherche?q=In%C3%A8s%20%26%20co',
      'GET equipes',
      'GET equipes/ecart?trimestre=2027-T1',
      'GET equipes/ecart/apercu?trimestre=2027-T1&portefeuille=digital&enveloppe=100',
      'GET equipes/apercu-cout?coutInternes=1000',
      'GET portefeuilles',
      'GET notifications/reglages',
      'GET notifications/preferences',
      'GET licence',
      'GET extensions',
    ])
  })

  it('gère les personnes : invitation en POST, rôle en PATCH, retrait en DELETE sans corps, identifiant encodé', async () => {
    const t = transportMemoire()
    const api = creerApiParametrage(t)
    await api.inviterPersonne({ adresse: 'a@b.fr', nom: 'A', role: 'lecteur' })
    await api.changerRolePersonne({ id: 'u/1', role: 'architecte' })
    await api.retirerPersonne({ id: 'u/1' })
    expect(t.appels).toEqual([
      { methode: 'POST', chemin: 'parametrage/personnes', corps: { adresse: 'a@b.fr', nom: 'A', role: 'lecteur' } },
      { methode: 'PATCH', chemin: 'parametrage/personnes/u%2F1', corps: { role: 'architecte' } },
      { methode: 'DELETE', chemin: 'parametrage/personnes/u%2F1' },
    ])
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire({ 'commandes/rattacherEquipe': { lots: 2 } })
    const api = creerApiParametrage(t)
    const portefeuille = { code: 'digital', libelle: 'Digital', proprietaire: null, instance: null, plafondP1: 3 }
    await api.creerEquipe({ libelle: 'Socle', portefeuille: null, personnes: 4, internes: 2 })
    await api.modifierEquipe({ code: 'socle', libelle: 'Socle', portefeuille: 'digital', personnes: 4, internes: null, coutInternes: null, externes: null, coutExternes: null, debut: null, fin: null, active: true })
    expect(await api.rattacherEquipe({ texte: 'squad A', equipe: 'socle' })).toEqual({ lots: 2 })
    await api.affecterEquipeInitiative({ initiative: 'INI-001', equipe: null })
    await api.creerPortefeuille(portefeuille)
    await api.modifierPortefeuille(portefeuille)
    await api.rattacherInitiative({ id: 'INI-001', portefeuille: null })
    await api.definirPreferencesNotifications({ alertes: true, mode: 'hebdomadaire' })
    await api.envoyerAlertes()
    await api.exporterReferentiel()
    await api.transformerTags({ type: 'initiative', transformation: { type: 'renommer_famille', de: 'a', vers: 'b' } })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/creerEquipe', { libelle: 'Socle', portefeuille: null, personnes: 4, internes: 2 }],
      ['POST', 'commandes/modifierEquipe', { code: 'socle', libelle: 'Socle', portefeuille: 'digital', personnes: 4, internes: null, coutInternes: null, externes: null, coutExternes: null, debut: null, fin: null, active: true }],
      ['POST', 'commandes/rattacherEquipe', { texte: 'squad A', equipe: 'socle' }],
      ['POST', 'commandes/affecterEquipeInitiative', { initiative: 'INI-001', equipe: null }],
      ['POST', 'commandes/creerPortefeuille', portefeuille],
      ['POST', 'commandes/modifierPortefeuille', portefeuille],
      ['POST', 'commandes/rattacherInitiative', { id: 'INI-001', portefeuille: null }],
      ['POST', 'commandes/definirPreferencesNotifications', { alertes: true, mode: 'hebdomadaire' }],
      ['POST', 'commandes/envoyerAlertes', {}],
      ['POST', 'commandes/exporterReferentiel', {}],
      ['POST', 'commandes/transformerTags', { type: 'initiative', transformation: { type: 'renommer_famille', de: 'a', vers: 'b' } }],
    ])
  })
})
