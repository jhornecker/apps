import type { ObjetId, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, type TourScripte } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L1, F03 : la création par le chat porte `canal: assistant` et le repère de la saisie (RG-TRC-06) ; le filtre de l'historique.

const demarrer = (roles: readonly Role[], tours: readonly TourScripte[]) => {
  const m = monde(roles)
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const deps = { ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() }
  return { m, conversations, cas: composerUseCases(deps) }
}

const creerParLeChat = async (e: ReturnType<typeof demarrer>) => {
  const c = await e.cas.creerConversation()
  const conversation = c.ok ? c.valeur.id : ''
  const pret = await e.cas.envoyerMessage({ conversation, texte: 'Crée une initiative' })
  if (pret.ok) await pret.valeur.executer(() => undefined)
  const vue = await e.cas.lireConversation({ id: conversation })
  const jeton = vue.ok ? (vue.valeur.propositions[0]?.jeton ?? '') : ''
  const fait = await e.cas.confirmerProposition({ conversation, proposition: 'PRO-1', jeton })
  return { conversation, fait }
}

describe('trace des créations par le chat (RG-TRC-06)', () => {
  const tour: TourScripte = { appels: [{ nom: 'proposer_creation', entree: { objets: [{ cle: 'o1', type: 'initiative', champs: { titre: 'Portail partenaires', categorie: 'evolution' } }] } }] }

  it('la version qui suit la création porte le canal et le repère <conversation>.<PRO-n>', async () => {
    const e = demarrer(['architecte'], [tour])
    const { conversation, fait } = await creerParLeChat(e)
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    const id = fait.ok ? (fait.valeur.resultat[0]?.id ?? '') : ''
    const versions = await e.m.depot.versions(id as never)
    expect(versions.at(-1)?.note).toMatchObject({ canal: 'assistant', saisie: `${conversation}.PRO-1` })
  })

  it('lireHistoriqueObjet avec canal=assistant ne garde que les écritures de l\'assistant', async () => {
    const e = demarrer(['architecte'], [tour])
    const { fait } = await creerParLeChat(e)
    const id = (fait.ok ? fait.valeur.resultat[0]?.id : undefined) as ObjetId
    e.m.horloge.avancer()
    expect((await e.cas.modifierObjet({ id, champs: { titre: 'Portail partenaires v2' } })).ok).toBe(true)
    const tout = await e.cas.lireHistoriqueObjet({ id })
    const assistant = await e.cas.lireHistoriqueObjet({ id, canal: 'assistant' })
    expect(tout.ok && tout.valeur.entrees.length).toBeGreaterThan(assistant.ok ? assistant.valeur.entrees.length : 99)
    expect(assistant.ok && assistant.valeur.entrees.length).toBeGreaterThan(0)
    expect(assistant.ok && assistant.valeur.entrees.every((l) => l.note?.canal === 'assistant')).toBe(true)
  })
})
