import { describe, expect, it } from 'vitest'
import { creerApiChat, PREFIXES, urlArbitrageChat } from '~/api/chat'
import { transportMemoire } from '../socle/transport-memoire'

describe('client chat', () => {
  it('lit l’état, les conversations, une conversation et une page de lignes (chemins encodés, filtre facultatif)', async () => {
    const t = transportMemoire()
    const api = creerApiChat(t)
    await api.lireEtatChat()
    await api.listerConversations()
    await api.lireConversation({ id: 'CNV 1/x' })
    await api.lireLignesMasse({ conversation: 'CNV-1', proposition: 'PRO-1', page: 2 })
    await api.lireLignesMasse({ conversation: 'CNV-1', proposition: 'PRO-1', page: 1, issue: 'echec' })
    expect(t.appels).toEqual([
      { methode: 'GET', chemin: 'chat/etat' },
      { methode: 'GET', chemin: 'chat/conversations' },
      { methode: 'GET', chemin: 'chat/conversations/CNV%201%2Fx' },
      { methode: 'GET', chemin: 'chat/conversations/CNV-1/propositions/PRO-1/lignes?page=2' },
      { methode: 'GET', chemin: 'chat/conversations/CNV-1/propositions/PRO-1/lignes?page=1&issue=echec' },
    ])
  })

  it('envoie le message en flux par le transport, avec son signal', async () => {
    const t = transportMemoire({ 'chat/messages': new Response('') })
    const signal = new AbortController().signal
    await creerApiChat(t).envoyerMessage({ conversation: 'CNV-1', texte: 'Bonjour' }, signal)
    expect(t.flux).toHaveBeenCalledWith('chat/messages', { conversation: 'CNV-1', texte: 'Bonjour' }, signal)
    expect(t.appels).toEqual([{ methode: 'POST', chemin: 'chat/messages', corps: { conversation: 'CNV-1', texte: 'Bonjour' } }])
  })

  it('écrit les commandes de conversation, de fichier et de proposition avec leur corps', async () => {
    const t = transportMemoire()
    const api = creerApiChat(t)
    const e = { conversation: 'CNV-1', proposition: 'PRO-1' }
    await api.creerConversation()
    await api.supprimerConversation({ id: 'CNV-1' })
    await api.deposerFichierChat({ conversation: 'CNV-1', nom: 'a.xlsx', contenuBase64: 'QQ==' })
    await api.retirerFichierChat({ conversation: 'CNV-1', fichier: 'FIC-1' })
    await api.confirmerProposition({ ...e, jeton: 'J' })
    await api.confirmerModification({ ...e, jeton: 'J' })
    await api.confirmerMasse({ ...e, jeton: 'J' })
    await api.reprendreMasse(e)
    await api.arreterMasse(e)
    await api.annulerProposition(e)
    expect(t.appels).toEqual([
      { methode: 'POST', chemin: 'commandes/creerConversation', corps: {} },
      { methode: 'POST', chemin: 'commandes/supprimerConversation', corps: { id: 'CNV-1' } },
      { methode: 'POST', chemin: 'commandes/deposerFichierChat', corps: { conversation: 'CNV-1', nom: 'a.xlsx', contenuBase64: 'QQ==' } },
      { methode: 'POST', chemin: 'commandes/retirerFichierChat', corps: { conversation: 'CNV-1', fichier: 'FIC-1' } },
      { methode: 'POST', chemin: 'commandes/confirmerProposition', corps: { ...e, jeton: 'J' } },
      { methode: 'POST', chemin: 'commandes/confirmerModification', corps: { ...e, jeton: 'J' } },
      { methode: 'POST', chemin: 'commandes/confirmerMasse', corps: { ...e, jeton: 'J' } },
      { methode: 'POST', chemin: 'commandes/reprendreMasse', corps: e },
      { methode: 'POST', chemin: 'commandes/arreterMasse', corps: e },
      { methode: 'POST', chemin: 'commandes/annulerProposition', corps: e },
    ])
  })

  it('le lien du fichier d’arbitrage passe par le BFF, identifiants encodés', () => {
    expect(urlArbitrageChat({ conversation: 'CNV-1', proposition: 'PRO 1' })).toBe('/api/chat/conversations/CNV-1/propositions/PRO%201/arbitrage.xlsx')
    expect(PREFIXES).toEqual(['chat/'])
  })
})
