import { describe, expect, it } from 'vitest'
import { enteteAccordee } from '../src/chat/tableau/entete-champ.ts'
import { libelleChamp } from '../src/chat/modele/libelles-modele.ts'
import { initiative, jouer } from './chat-masse-outils.ts'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { PARAMETRAGE, type Env } from './chat-masse-outils.ts'
import { monde } from './outils.ts'

// UX-E13-L5 (n° 6) : le modèle propose, le code contrôle l'accord entre l'en-tête et le champ. Données fictives.

const accord = (entete: string, cle: string): boolean => enteteAccordee(entete, cle, libelleChamp(cle), 'montant')

describe('accord de l’en-tête avec le champ', () => {
  it('un en-tête qui dit le champ (libellé ou synonyme) s’accorde', () => {
    expect(accord('Priorité', 'priorite')).toBe(true)
    expect(accord('Prio', 'priorite')).toBe(true)
    expect(accord('Statut', 'statut')).toBe(true)
    expect(accord('Capex interne (€)', 'sousEnveloppes')).toBe(true)
    expect(accord('Build', 'sousEnveloppes')).toBe(true)
    expect(accord('Charge (JH)', 'chargeJh')).toBe(true)
  })
  it('un en-tête qui parle d’autre chose ne s’accorde pas, même proche d’un montant', () => {
    expect(accord('Coût par personne (€)', 'sousEnveloppes')).toBe(false)
    expect(accord('Coût unitaire', 'sousEnveloppes')).toBe(false)
    expect(accord('Commentaire du comité', 'priorite')).toBe(false)
    expect(accord('', 'priorite')).toBe(false)
  })
})

describe('une colonne dont l’en-tête ne dit pas le champ devient une question oui ou non', () => {
  const demarrer = (colonnes: string): Env => {
    const m = monde(['architecte'], 'a.durand')
    const assistant = new AssistantFactice([colonnes], true, [{ appels: [{ nom: 'preparer_masse_source', entree: { source: { genre: 'texte_colle', message: 0 } } }] }])
    const conversations = new DepotConversationsMemoire()
    const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
    const deps = { ...m.deps, portefeuilles, ecrivainPortefeuilles: portefeuilles, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() }
    return { m, assistant, conversations, portefeuilles, diagnostics: [], cas: composerUseCases(deps as never), utilisateur: 'a.durand' } as unknown as Env
  }

  it('« Mystère » associé à la priorité : question entete_incertain, rien n’est appliqué avant la réponse', async () => {
    const e = demarrer(JSON.stringify({ colonnes: [{ rang: 1, role: 'identifiant', champ: null }, { rang: 2, role: 'champ', champ: 'priorite' }] }))
    for (const n of [101, 102, 103]) await e.m.poser(initiative(n))
    const r = await jouer(e, 'ID;Mystère\nINI-101;p1\nINI-102;p2\nINI-103;p1')
    const t = r.stocke?.tableaux.at(-1)
    expect(t?.questions).toMatchObject([{ nature: 'colonne', code: 'entete_incertain', entete: 'Mystère', champ: 'priorite', reponse: null }])
    expect(r.stocke?.propositions).toHaveLength(0)
  })

  it('un en-tête qui dit le champ ne pose aucune question et sert l’association « en-tête → champ »', async () => {
    const e = demarrer(JSON.stringify({ colonnes: [{ rang: 1, role: 'identifiant', champ: null }, { rang: 2, role: 'champ', champ: 'priorite' }] }))
    for (const n of [101, 102, 103]) await e.m.poser(initiative(n))
    const r = await jouer(e, 'ID;Priorité\nINI-101;p1\nINI-102;p2\nINI-103;p1')
    const p = r.stocke?.propositions.at(-1)
    if (p?.masse?.origine.genre !== 'source') throw new Error('source attendue')
    expect(p.masse.origine.source.associations).toEqual([{ rang: 2, entete: 'Priorité', champ: 'priorite' }])
  })
})
