import type { ObjetId, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, type TourScripte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E13-L1, F02 : proposer et confirmer une modification par conversation. Adaptateurs en mémoire, assistant factice scripté, données fictives.

const proposer = (entree: unknown): TourScripte => ({ appels: [{ nom: 'proposer_modification', entree }] })

const demarrer = (roles: readonly Role[], tours: readonly TourScripte[], id = 'a.durand', extensions?: readonly string[]) => {
  const m = monde(roles, id)
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const deps = { ...m.deps, ...(extensions === undefined ? {} : { extensions }), assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() }
  return { m, assistant, conversations, cas: composerUseCases(deps as never) }
}
type Env = ReturnType<typeof demarrer>

const jouer = async (e: Env, texte: string, conv?: string) => {
  const creee = conv === undefined ? await e.cas.creerConversation() : undefined
  const id = conv ?? (creee?.ok === true ? creee.valeur.id : '')
  const pret = await e.cas.envoyerMessage({ conversation: id, texte })
  const evenements: string[] = []
  if (pret.ok) await pret.valeur.executer((ev) => evenements.push(ev.type))
  const stocke = await e.conversations.lire(e.m.identite.utilisateur()?.id ?? 'a.durand', id)
  const outils = stocke?.messages.filter((x) => x.role === 'outils').at(-1)
  const retour = outils?.role === 'outils' ? JSON.parse(outils.resultats[0]?.contenu ?? '{}') as { ok: boolean; erreur?: Record<string, unknown>; donnee?: Record<string, unknown> } : { ok: false }
  return { id, stocke, retour, evenements, pret }
}

const initiative = (surcharge: object = {}) => objets.initiative({ statut: 'en_instruction', priorite: 'p2', portefeuille: 'distribution', ...surcharge })

describe('proposer_modification : la proposition n\'écrit rien et la valeur est traduite par le code', () => {
  it('« haute » devient p1 ; une ligne avant → après ; jamais le jeton rendu au modèle', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'haute' }] })])
    await e.m.poser(initiative())
    const avant = JSON.stringify(await e.m.depot.lire('INI-001' as ObjetId))
    const r = await jouer(e, 'Passe INI-001 en priorité haute')
    expect(r.retour.ok).toBe(true)
    const p = r.stocke?.propositions[0]
    expect(p).toMatchObject({ statut: 'en_attente', modification: { cible: 'INI-001', type: 'initiative', changements: [{ champ: 'priorite', valeur: 'p1' }] } })
    expect(p?.modification?.lignes[0]).toMatchObject({ champ: 'priorite', avant: { genre: 'code', code: 'p2' }, apres: { genre: 'code', code: 'p1' } })
    expect(JSON.stringify(r.retour)).not.toContain(p?.jeton ?? 'x')
    expect(JSON.stringify(await e.m.depot.lire('INI-001' as ObjetId))).toBe(avant)
    expect(r.evenements).toContain('proposition')
  })

  it('refuse sans rien enregistrer : champ inconnu, valeur inconnue (codes proches), objet introuvable, déjà à cette valeur', async () => {
    const cas: [unknown, string][] = [
      [{ objet: 'INI-001', changements: [{ champ: 'couleur', valeur: 'rouge' }] }, 'champ_inconnu'],
      [{ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'zzz' }] }, 'valeur_inconnue'],
      [{ objet: 'INI-099', changements: [{ champ: 'titre', valeur: 'x' }] }, 'objet_introuvable'],
      [{ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p2' }] }, 'deja_a_cette_valeur'],
      [{ objet: 'INI-001', changements: [{ champ: 'titre', valeur: 'a' }, { champ: 'titre', valeur: 'b' }] }, 'champ_en_double'],
    ]
    for (const [entree, code] of cas) {
      const e = demarrer(['architecte'], [proposer(entree)])
      await e.m.poser(initiative())
      const r = await jouer(e, 'Modifie')
      expect(r.retour.erreur?.['code'], code).toBe(code)
      expect(r.stocke?.propositions).toHaveLength(0)
    }
  })

  it('une sous-enveloppe sans source ni nature est refusée avec la question à poser (precision_requise)', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'sousEnveloppes', valeur: [{ montant: '500 k' }] }] })], 'a.durand', ['architecture', 'budget'])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Ajoute 500 k')
    expect(r.retour.erreur).toMatchObject({ code: 'precision_requise', ambiguite: 'nature_sous_enveloppe' })
    expect(r.stocke?.propositions).toHaveLength(0)
  })

  it('un porteur ne propose pas sur l\'initiative d\'un autre (pas_sur_cet_objet), l\'écriture n\'a pas lieu', async () => {
    const e = demarrer(['porteur'], [proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p1' }] })], 'm.martin')
    await e.m.poser(initiative({ porteur: 'a.durand', statut: 'en_instruction' }))
    const r = await jouer(e, 'Passe en p1')
    expect(r.retour.erreur?.['code']).toBe('pas_sur_cet_objet')
  })

  it('une nouvelle proposition remplace la précédente en attente', async () => {
    const t = proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p1' }] })
    const e = demarrer(['architecte'], [t, proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p3' }] })])
    await e.m.poser(initiative())
    const a = await jouer(e, 'p1')
    const b = await jouer(e, 'plutôt p3', a.id)
    expect(b.stocke?.propositions.map((p) => p.statut)).toEqual(['remplacee', 'en_attente'])
  })
})

describe('confirmerModification : les commandes existantes, avec les droits de l\'utilisateur, tracées', () => {
  const lire = async (e: Env, id: string) => { const l = await e.m.depot.lire(id as ObjetId); return l.ok ? (l.valeur as unknown as Record<string, unknown>) : {} }

  it('applique, trace canal et saisie, remplit le bilan ; un second clic est refusé', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: '1' }, { champ: 'titre', valeur: 'Portail distributeur v2' }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'p1 et renomme')
    const p = r.stocke?.propositions[0]
    e.m.horloge.avancer()
    const fait = await e.cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: p?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee', erreur: null, jeton: null } })
    expect(fait.ok && fait.valeur.modification?.bilan.map((b) => [b.commande, b.statut])).toEqual([['modifierObjet', 'appliquee'], ['definirPriorite', 'appliquee']])
    expect(await lire(e, 'INI-001')).toMatchObject({ priorite: 'p1', titre: 'Portail distributeur v2' })
    const versions = await e.m.depot.versions('INI-001' as ObjetId)
    expect(versions.filter((v) => v.note?.canal === 'assistant').map((v) => v.note?.saisie)).toContain(`${r.id}.PRO-1`)
    expect(await e.cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: p?.jeton ?? '' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('l\'objet a changé entre la proposition et la confirmation : conflit_modification, rien n\'est écrit', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p1' }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'p1')
    e.m.horloge.avancer()
    await e.cas.modifierObjet({ id: 'INI-001' as ObjetId, champs: { titre: 'Autre titre' } })
    const fait = await e.cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: r.stocke?.propositions[0]?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'conflit_modification' } } })
    expect(await lire(e, 'INI-001')).toMatchObject({ priorite: 'p2' })
  })

  it('un mauvais jeton est refusé et la proposition reste en attente', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p1' }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'p1')
    expect(await e.cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: 'b'.repeat(48) })).toMatchObject({ ok: false, erreur: { detail: 'jeton_invalide' } })
    expect((await e.conversations.lire('a.durand', r.id))?.propositions[0]?.statut).toBe('en_attente')
  })

  it('un lot : titre et statut passent par modifierLot puis changerStatutLot', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001-L1', changements: [{ champ: 'statut', valeur: 'planifié' }, { champ: 'titre', valeur: 'Cadrage détaillé' }] })])
    await e.m.poser(initiative({ compteurLots: 1, lots: [{ id: 'INI-001-L1', titre: 'Cadrage', statut: 'a_planifier' }] }))
    const r = await jouer(e, 'planifie le lot')
    const fait = await e.cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: r.stocke?.propositions[0]?.jeton ?? '' })
    expect(fait.ok && fait.valeur.modification?.bilan.map((b) => b.commande)).toEqual(['modifierLot', 'changerStatutLot'])
    expect(fait.ok && fait.valeur.erreur).toBeNull()
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    expect(((await lire(e, 'INI-001')) as { lots: { statut: string; titre: string }[] }).lots[0]).toMatchObject({ statut: 'planifie', titre: 'Cadrage détaillé' })
  })

  it('un champ sans changement réel est « inchangee » : aucune version d\'historique en trop', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p1' }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'p1')
    e.m.horloge.avancer()
    await e.cas.definirPriorite({ id: 'INI-001' as never, priorite: 'p1' })
    const avant = (await e.m.depot.versions('INI-001' as ObjetId)).length
    const fait = await e.cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: r.stocke?.propositions[0]?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'conflit_modification' } } })
    expect((await e.m.depot.versions('INI-001' as ObjetId)).length).toBe(avant)
  })
})

describe('le « oui » tapé : reconnu par le code, le modèle n\'est pas appelé', () => {
  const lancer = async (reponse: string) => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: 'p1' }] }), { texte: 'Je réponds au modèle' }])
    await e.m.poser(initiative())
    const r = await jouer(e, 'p1')
    const appels = e.assistant.demandesTours.length
    const suite = await jouer(e, reponse, r.id)
    return { e, r, suite, appelsModele: e.assistant.demandesTours.length - appels }
  }

  it('« Oui » confirme avec le canal saisie, pose un bloc resultat et n\'appelle pas le modèle', async () => {
    const { e, suite, appelsModele } = await lancer('Oui !')
    expect(appelsModele).toBe(0)
    expect(suite.evenements).toEqual(['debut', 'resultat', 'fin'])
    expect(suite.stocke?.propositions[0]?.statut).toBe('executee')
    expect(suite.stocke?.messages.at(-1)).toMatchObject({ role: 'assistant', texte: '', blocs: [{ type: 'resultat', proposition: 'PRO-1' }] })
    expect((await e.m.depot.lire('INI-001' as ObjetId))).toMatchObject({ ok: true, valeur: { priorite: 'p1' } })
  })

  it('« oui mais en P2 » n\'est pas un acquiescement : le message va au modèle, rien n\'est écrit', async () => {
    const { e, suite, appelsModele } = await lancer('oui mais en P2')
    expect(appelsModele).toBeGreaterThan(0)
    expect(suite.stocke?.propositions[0]?.statut).toBe('en_attente')
    expect((await e.m.depot.lire('INI-001' as ObjetId))).toMatchObject({ ok: true, valeur: { priorite: 'p2' } })
  })

  it('un « oui » sans carte à confirmer va au modèle comme un message ordinaire', async () => {
    const e = demarrer(['architecte'], [{ texte: 'Bonjour' }])
    const r = await jouer(e, 'oui')
    expect(r.stocke?.messages.at(-1)).toMatchObject({ role: 'assistant', texte: 'Bonjour' })
  })
})


describe('extension inactive : l\'objet masqué n\'existe pas pour la modification (comme lireFiche)', () => {
  const masques: [string, () => ReturnType<typeof objets.adr>, string, readonly string[]][] = [
    ['décision d\'architecture sans l\'extension architecture', () => objets.adr(), 'ADR-001', ['budget']],
    ['instance de revue d\'architecture sans l\'extension architecture', () => objets.revue(), 'REV-2026-12', ['budget']],
    ['décision d\'arbitrage budgétaire sans l\'extension budget', () => objets.adr({ id: 'ADR-002', typeDecision: 'arbitrage_budgetaire', statut: 'acceptee', typeInstance: 'comite_portefeuille', arbitrageBudgetaire: { exercice: 'EXE-2027', snapshot: 'CLI-2027-01', campagne: 'EXE-2027-T1', depuis: null, comparaison: { ecarts: [], apresLaPhoto: [], sortiesDeLaCampagne: [], synthese: { enveloppesModifiees: 0, initiativesModifiees: 0, buildExerciceAvant: 0, buildExerciceApres: 0 } } } }), 'ADR-002', ['architecture']],
  ]
  for (const [nom, fabrique, id, extensions] of masques) {
    it(`proposer : ${nom} → objet_introuvable, rien rendu ni écrit`, async () => {
      const e = demarrer(['architecte'], [proposer({ objet: id, changements: [{ champ: 'titre', valeur: 'Nouveau titre' }] })], 'a.durand', extensions)
      await e.m.poser(fabrique())
      const avant = JSON.stringify(await e.m.depot.lire(id as ObjetId))
      const r = await jouer(e, 'Renomme')
      expect(r.retour.erreur?.['code']).toBe('objet_introuvable')
      expect(JSON.stringify(r.retour)).not.toMatch(/Choix du SaaS|Design authority/)
      expect(r.stocke?.propositions).toHaveLength(0)
      expect(JSON.stringify(await e.m.depot.lire(id as ObjetId))).toBe(avant)
    })
  }

  it('confirmer : l\'extension se désactive entre la proposition et la confirmation → objet_introuvable, rien n\'est écrit', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'ADR-001', changements: [{ champ: 'titre', valeur: 'Nouveau titre' }] })], 'a.durand', ['architecture'])
    await e.m.poser(objets.adr())
    const r = await jouer(e, 'Renomme')
    expect(r.stocke?.propositions[0]?.statut).toBe('en_attente')
    const avant = JSON.stringify(await e.m.depot.lire('ADR-001' as ObjetId))
    const deps = { ...e.m.deps, extensions: ['budget'] as const, conversationnel: e.assistant, assistant: e.assistant, conversations: e.conversations, aleatoire: new AleatoireFixe() }
    const cas = composerUseCases(deps as never)
    const fait = await cas.confirmerModification({ conversation: r.id, proposition: 'PRO-1', jeton: r.stocke?.propositions[0]?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'objet_introuvable' } } })
    expect(JSON.stringify(await e.m.depot.lire('ADR-001' as ObjetId))).toBe(avant)
  })

  it('la priorité ne s\'efface pas : null → valeur_invalide, jamais de repli sur p3', async () => {
    const e = demarrer(['architecte'], [proposer({ objet: 'INI-001', changements: [{ champ: 'priorite', valeur: null }] })])
    await e.m.poser(initiative())
    const r = await jouer(e, 'Efface la priorité')
    expect(r.retour.erreur).toMatchObject({ code: 'valeur_invalide', champ: 'priorite' })
    expect(r.stocke?.propositions).toHaveLength(0)
  })
})
