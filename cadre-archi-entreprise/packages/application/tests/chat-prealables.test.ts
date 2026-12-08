import type { ObjetId, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { PERMISSIONS } from '../src/securite/permissions.ts'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, ParametragePortefeuillesMemoire, type TourScripte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L2, F04 : à la confirmation, le portefeuille choisi « créer » est créé avec les droits de l'utilisateur AVANT la saisie ; un échec
// n'écrit rien d'autre. Adaptateurs en mémoire, assistant factice scripté, données fictives.

const portefeuille = (valeur: string): TourScripte => ({ appels: [{ nom: 'proposer_modification', entree: { objet: 'INI-001', changements: [{ champ: 'portefeuille', valeur }] } }] })
const PARAMETRAGE = { portefeuilles: [{ code: 'finance', libelle: 'Finance' }], origines: ['metier'] }

const demarrer = (roles: readonly Role[], tours: readonly TourScripte[], id = 'a.durand', ecrivain?: unknown) => {
  const m = monde(roles, id)
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const diagnostics: Record<string, unknown>[] = []
  const deps = { ...m.deps, portefeuilles, ecrivainPortefeuilles: ecrivain ?? portefeuilles, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe(), diagnostic: (e: Record<string, unknown>) => { diagnostics.push(e) } }
  return { m, conversations, portefeuilles, diagnostics, cas: composerUseCases(deps as never), utilisateur: id }
}
type Env = ReturnType<typeof demarrer>

const envoyer = async (e: Env, texte: string, conv: string, reponse?: unknown) => {
  const pret = await e.cas.envoyerMessage({ conversation: conv, texte, ...(reponse === undefined ? {} : { reponse: reponse as never }) })
  if (pret.ok) await pret.valeur.executer(() => undefined)
}

/** Question puis clic « créer » : la proposition en attente porte le préalable. */
const preparer = async (e: Env) => {
  await e.m.poser(objets.initiative({ statut: 'en_instruction', priorite: 'p2', portefeuille: 'finance', origine: 'metier' }))
  const c = await e.cas.creerConversation()
  const id = c.ok ? c.valeur.id : ''
  await envoyer(e, 'Mets INI-001 dans Digital', id)
  await envoyer(e, 'Créer le portefeuille « Digital »', id, { correspondance: 'COR-1', choix: { genre: 'creer' } })
  const stocke = await e.conversations.lire(e.utilisateur, id)
  return { id, proposition: stocke?.propositions[0] }
}
const codes = async (e: Env) => (await e.portefeuilles.lire()).parametrage.portefeuilles.map((x) => x.code)
const lire = async (e: Env) => { const l = await e.m.depot.lire('INI-001' as ObjetId); return l.ok ? (l.valeur as unknown as Record<string, unknown>) : {} }

describe('confirmerModification : le portefeuille est créé avant la saisie (RG-PRE)', () => {
  it('architecte : creerPortefeuille puis modifierObjet, bilan dans l\'ordre, portefeuille créé et initiative rangée', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Digital')])
    const { id, proposition } = await preparer(e)
    expect(await codes(e)).toEqual(['finance'])
    const r = await e.cas.confirmerModification({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'executee', erreur: null } })
    if (r.ok) expect(r.valeur.modification?.bilan.map((b) => [b.commande, b.statut])).toEqual([['creerPortefeuille', 'appliquee'], ['modifierObjet', 'appliquee']])
    expect(await codes(e)).toEqual(['finance', 'digital'])
    expect((await lire(e))['portefeuille']).toBe('digital')
    expect(e.diagnostics).toContainEqual({ evenement: 'chat_confirmation', canal: 'bouton', statut: 'executee', etapes: 1, prealables: 1 })
  })

  it('code pris entre la proposition et la confirmation : échec du préalable, la saisie est non_tentee, rien d\'écrit', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Digital')])
    const { id, proposition } = await preparer(e)
    expect(await e.portefeuilles.ajouter({ code: 'digital', libelle: 'Digital (autre)', proprietaire: null, instance: null, plafondP1: null })).toBe(true)
    const avant = JSON.stringify(await lire(e))
    const r = await e.cas.confirmerModification({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'validation', detail: 'code_en_double' } } })
    if (r.ok) expect(r.valeur.modification?.bilan.map((b) => [b.commande, b.statut])).toEqual([['creerPortefeuille', 'echec'], ['modifierObjet', 'non_tentee']])
    expect(JSON.stringify(await lire(e))).toBe(avant)
    expect(await codes(e)).toEqual(['finance', 'digital'])
  })

  it('préalable forgé dans une proposition de porteur : creerPortefeuille refuse (non_autorise), rien n\'est écrit', async () => {
    const tour: TourScripte = { appels: [{ nom: 'proposer_modification', entree: { objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p1' }] } }] }
    const e = demarrer(['porteur'], [tour], 'm.martin')
    await e.m.poser(objets.initiative({ statut: 'en_instruction', priorite: 'p2', portefeuille: 'finance', porteur: 'm.martin' }))
    const c = await e.cas.creerConversation()
    const id = c.ok ? c.valeur.id : ''
    await envoyer(e, 'Passe INI-001 en p1', id)
    const stocke = await e.conversations.lire('m.martin', id)
    const p = stocke?.propositions[0]
    if (stocke === undefined || p === undefined) throw new Error('proposition absente')
    await e.conversations.ecrire({ ...stocke, propositions: [{ ...p, prealables: [{ genre: 'creer_portefeuille', code: 'pirate', libelle: 'Pirate', correspondance: 'COR-1' }] }] })
    const r = await e.cas.confirmerModification({ conversation: id, proposition: p.id, jeton: p.jeton })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'non_autorise' } } })
    expect(await codes(e)).toEqual(['finance'])
    expect((await lire(e))['priorite']).toBe('p2')
  })
})

/** Écrivain du paramétrage dont l'écriture lève (fichier illisible, volume en lecture seule). */
const ecrivainQuiLeve = { ajouter: (): Promise<boolean> => Promise.reject(new Error('volume en lecture seule')) }

/** Retire à tous les rôles une action le temps d'un test (la matrice est lue à chaque appel), puis la rétablit. */
const sansDroit = async (action: keyof typeof PERMISSIONS, essai: () => Promise<void>): Promise<void> => {
  const matrice = PERMISSIONS as Record<string, readonly string[]>
  const avant = matrice[action]
  matrice[action] = ['decideur']
  try {
    await essai()
  } finally {
    matrice[action] = avant ?? []
  }
}

describe('robustesse des préalables (audit L2)', () => {
  it('modification : l\'écrivain du paramétrage lève : proposition en échec parametrage_non_modifiable, jamais laissée en cours, saisie non tentée', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Digital')], 'a.durand', ecrivainQuiLeve)
    const { id, proposition } = await preparer(e)
    const r = await e.cas.confirmerModification({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'parametrage_non_modifiable' } } })
    if (r.ok) expect(r.valeur.modification?.bilan.map((b) => [b.commande, b.statut])).toEqual([['creerPortefeuille', 'echec'], ['modifierObjet', 'non_tentee']])
    expect((await e.conversations.lire(e.utilisateur, id))?.propositions[0]?.statut).toBe('echec')
    expect(await codes(e)).toEqual(['finance'])
    expect((await lire(e))['portefeuille']).toBe('finance')
    expect(e.diagnostics).toContainEqual(expect.objectContaining({ evenement: 'chat_confirmation', statut: 'echec' }))
  })

  it('modification : une étape sera refusée : aucun portefeuille n\'est créé, le bilan dit l\'étape refusée', async () => {
    const e = demarrer(['architecte'], [portefeuille('Digital'), portefeuille('Digital')])
    const { id, proposition } = await preparer(e)
    await sansDroit('modifierObjet', async () => {
      const r = await e.cas.confirmerModification({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
      expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'non_autorise' } } })
      if (r.ok) expect(r.valeur.modification?.bilan).toEqual([{ commande: 'creerPortefeuille', statut: 'non_tentee', erreur: null }, { commande: 'modifierObjet', statut: 'echec', erreur: { code: 'non_autorise' } }])
    })
    expect(await codes(e)).toEqual(['finance'])
    expect((await lire(e))['portefeuille']).toBe('finance')
  })
})

describe('robustesse des préalables d\'une création (audit L2)', () => {
  const creation: TourScripte = { appels: [{ nom: 'proposer_creation', entree: { objets: [{ cle: 'o1', type: 'initiative', champs: { titre: 'Refonte du portail', categorie: 'evolution', portefeuille: 'Digital' } }] } }] }
  const preparerCreation = async (e: Env) => {
    const c = await e.cas.creerConversation()
    const id = c.ok ? c.valeur.id : ''
    await envoyer(e, 'Crée une initiative dans Digital', id)
    await envoyer(e, 'Créer le portefeuille « Digital »', id, { correspondance: 'COR-1', choix: { genre: 'creer' } })
    return { id, proposition: (await e.conversations.lire(e.utilisateur, id))?.propositions[0] }
  }

  it('l\'écrivain du paramétrage lève : échec parametrage_non_modifiable, aucun objet créé, jamais en cours', async () => {
    const e = demarrer(['architecte'], [creation, creation], 'a.durand', ecrivainQuiLeve)
    const { id, proposition } = await preparerCreation(e)
    const r = await e.cas.confirmerProposition({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'parametrage_non_modifiable' }, resultat: [] } })
    expect(await e.m.depot.lister('initiative')).toEqual([])
  })

  it('une commande sera refusée : aucun portefeuille n\'est créé', async () => {
    const e = demarrer(['architecte'], [creation, creation])
    const { id, proposition } = await preparerCreation(e)
    await sansDroit('creerInitiative', async () => {
      const r = await e.cas.confirmerProposition({ conversation: id, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
      expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'non_autorise' }, resultat: [] } })
    })
    expect(await codes(e)).toEqual(['finance'])
    expect(await e.m.depot.lister('initiative')).toEqual([])
  })
})
