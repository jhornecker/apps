import type { ObjetId, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, type TourScripte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// Assistant et Excel, lot 1 : l'assistant remplit les pourcentages transverses et la répartition par trimestre de l'initiative.
// Le modèle propose, le code normalise, la carte montre avant → après, et rien n'est écrit avant le « oui ». Données fictives.

const proposer = (entree: unknown): TourScripte => ({ appels: [{ nom: 'proposer_modification', entree }] })

const demarrer = (roles: readonly Role[], tours: readonly TourScripte[]) => {
  const m = monde(roles, 'a.durand')
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const deps = { ...m.deps, extensions: ['architecture', 'budget'], assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() }
  return { m, conversations, cas: composerUseCases(deps as never) }
}
type Env = ReturnType<typeof demarrer>

const jouer = async (e: Env, texte: string) => {
  const creee = await e.cas.creerConversation()
  const id = creee.ok ? creee.valeur.id : ''
  const pret = await e.cas.envoyerMessage({ conversation: id, texte })
  if (pret.ok) await pret.valeur.executer(() => undefined)
  const stocke = await e.conversations.lire('a.durand', id)
  const outils = stocke?.messages.filter((x) => x.role === 'outils').at(-1)
  const retour = outils?.role === 'outils' ? JSON.parse(outils.resultats[0]?.contenu ?? '{}') as { ok: boolean; erreur?: Record<string, unknown> } : { ok: false }
  return { id, stocke, retour }
}

const lire = async (e: Env, id: string) => { const l = await e.m.depot.lire(id as ObjetId); return l.ok ? (l.valeur as unknown as Record<string, unknown>) : {} }
const initiative = (surcharge: object = {}) => objets.initiative({ statut: 'en_instruction', priorite: 'p2', portefeuille: 'distribution', demarrage: '2027-T1', dureeTrimestres: 4, ...surcharge })

describe('pourcentages transverses de l\'initiative par l\'assistant', () => {
  it('« sécu 5 % » et « Archi : 8 » deviennent securite 5 et architecture 8 ; rien n\'est écrit avant le oui, puis le code écrit', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'transversesPct', valeur: [{ fonction: 'sécu', pourcentage: '5 %' }, { fonction: 'Archi', pourcentage: 8 }] }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Transverses : sécu 5 %, archi 8')
    expect(r.retour.ok).toBe(true)
    const p = r.stocke?.propositions[0]
    expect(p?.modification?.lignes[0]).toMatchObject({ champ: 'transversesPct', avant: { genre: 'vide' }, apres: { genre: 'pourcentages', lignes: [{ code: 'architecture', pourcentage: 8 }, { code: 'securite', pourcentage: 5 }] } })
    expect((await lire(e, 'INI-001'))['transversesPct']).toEqual({})
    const fait = await e.cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: p?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    expect((await lire(e, 'INI-001'))['transversesPct']).toEqual({ architecture: 8, securite: 5 })
  })

  it('une fonction inconnue ou un pourcentage hors 0-100 est refusé sans rien écrire', async () => {
    for (const valeur of [[{ fonction: 'cuisine', pourcentage: 5 }], [{ fonction: 'data', pourcentage: 140 }]]) {
      const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'transversesPct', valeur }] })])
      await e.m.poser(initiative())
      const r = await jouer(e, 'Transverses')
      expect(r.retour.ok, JSON.stringify(valeur)).toBe(false)
      expect(r.stocke?.propositions ?? []).toHaveLength(0)
    }
  })
})

describe('répartition par trimestre de l\'initiative par l\'assistant', () => {
  it('« T2 2027 : 265 k€ » devient 2027-T2 = 265 000 € ; la carte donne le total, le oui écrit la modulation', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'modulation', valeur: [{ trimestre: 'T2 2027', montant: '265 k€' }, { trimestre: '2027-T1', montant: 1_365_000 }] }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Répartis : T1 1 365 k€, T2 265 k€')
    expect(r.retour.ok).toBe(true)
    const p = r.stocke?.propositions[0]
    expect(p?.modification?.lignes[0]).toMatchObject({ champ: 'modulation', apres: { genre: 'repartition', lignes: [{ trimestre: '2027-T1', montant: 1_365_000 }, { trimestre: '2027-T2', montant: 265_000 }], total: 1_630_000 } })
    const fait = await e.cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: p?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    expect(fait.ok && fait.valeur.modification?.bilan.map((b) => [b.commande, b.statut])).toEqual([['modulerTrimestres', 'appliquee']])
  })

  it('un trimestre illisible est refusé sans rien écrire', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'modulation', valeur: [{ trimestre: 'printemps', montant: 10 }] }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Répartis')
    expect(r.retour.ok).toBe(false)
  })
})
