import type { Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, type CommandesCatalogue, type TourScripte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E18-F08 : l'assistant propose une commande du catalogue ; carte jouée à blanc ; seul le clic rejoue la vraie commande.
const catalogue: CommandesCatalogue = {
  propose: (nom) => ['modifierObjet', 'ajouterLot', 'lierInitiative', 'modulerTrimestres'].includes(nom),
  valider: (_nom, brut) => (typeof brut === 'object' && brut !== null ? { ok: true, entree: brut as Record<string, unknown> } : { ok: false, chemin: '', code: 'invalide' }),
  effets: () => [],
  resume: (nom) => `Commande ${nom}`,
}
const propose = (commande: string, entree: object): TourScripte => ({ appels: [{ nom: 'proposer_commande', entree: { commande, entree } }] })

const demarrer = async (roles: readonly Role[], tours: readonly TourScripte[], id = 'a.durand', extensions?: readonly string[]) => {
  const m = monde(roles, id)
  await m.poser(objets.initiative(), objets.enjeu())
  const assistant = new AssistantFactice([], true, tours)
  const conversations = new DepotConversationsMemoire()
  const deps = { ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe(), commandes: catalogue, ...(extensions === undefined ? {} : { extensions }) }
  return { m, conversations, assistant, cas: composerUseCases(deps as never), utilisateur: id }
}
type Env = Awaited<ReturnType<typeof demarrer>>

const dire = async (e: Env, texte: string) => {
  const c = await e.cas.creerConversation()
  const conversation = c.ok ? c.valeur.id : ''
  const pret = await e.cas.envoyerMessage({ conversation, texte })
  if (pret.ok) await pret.valeur.executer(() => undefined)
  const stocke = await e.conversations.lire(e.utilisateur, conversation)
  return { conversation, proposition: stocke?.propositions.at(-1) }
}
const titre = async (e: Env) => { const l = await e.m.depot.lire('INI-001' as never); return l.ok ? l.valeur.titre : undefined }

describe('proposer_commande puis confirmer', () => {
  it('propose sans rien écrire : la carte montre les champs changés, le vrai objet est inchangé', async () => {
    const e = await demarrer(['architecte'], [propose('modifierObjet', { id: 'INI-001', champs: { titre: 'Portail refondu' } }), { texte: 'ok' }])
    const { proposition } = await dire(e, 'Renomme le portail')
    expect(proposition?.commande).toMatchObject({ commande: 'modifierObjet', sansApercu: false, bilan: null })
    expect(proposition?.commande?.differences[0]).toMatchObject({ id: 'INI-001', nature: 'modification' })
    expect(proposition?.commande?.differences[0]?.champs).toContain('titre')
    expect(await titre(e)).toBe('Portail distributeur')
  })

  it('le clic rejoue la vraie commande avec la trace de l’assistant', async () => {
    const e = await demarrer(['architecte'], [propose('modifierObjet', { id: 'INI-001', champs: { titre: 'Portail refondu' } }), { texte: 'ok' }])
    const { conversation, proposition } = await dire(e, 'Renomme le portail')
    const r = await e.cas.confirmerCommande({ conversation, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'executee', commande: { bilan: { statut: 'appliquee' } } } })
    expect(await titre(e)).toBe('Portail refondu')
    const versions = await e.m.depot.versions('INI-001' as never)
    expect(versions.at(-1)?.note?.canal).toBe('assistant')
    expect(versions.at(-1)?.note?.saisie).toBe(`${conversation}.${proposition?.id}`)
  })

  it('jeton à usage unique : un second clic est refusé et n’écrit pas deux fois', async () => {
    const e = await demarrer(['architecte'], [propose('ajouterLot', { initiative: 'INI-001', titre: 'Lot pilote' }), { texte: 'ok' }])
    const { conversation, proposition } = await dire(e, 'Ajoute un lot')
    const entree = { conversation, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' }
    expect((await e.cas.confirmerCommande(entree)).ok).toBe(true)
    expect((await e.cas.confirmerCommande(entree)).ok).toBe(false)
    const l = await e.m.depot.lire('INI-001' as never)
    expect(l.ok && (l.valeur as { lots: unknown[] }).lots).toHaveLength(1)
  })

  it('un objet modifié entre la carte et le clic donne conflit_modification, rien n’est écrit', async () => {
    const e = await demarrer(['architecte'], [propose('modifierObjet', { id: 'INI-001', champs: { titre: 'Portail refondu' } }), { texte: 'ok' }])
    const { conversation, proposition } = await dire(e, 'Renomme')
    await e.cas.modifierObjet({ id: 'INI-001', champs: { titre: 'Autre titre' } } as never)
    const r = await e.cas.confirmerCommande({ conversation, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'conflit_modification' } } })
    expect(await titre(e)).toBe('Autre titre')
  })

  it('une commande inconnue du catalogue ou hors droits est refusée avant la carte', async () => {
    const e = await demarrer(['porteur'], [propose('creerEquipe', { nom: 'x' }), { texte: 'non' }], 'p.martin')
    const { proposition } = await dire(e, 'Crée une équipe')
    expect(proposition).toBeUndefined()
    const e2 = await demarrer(['porteur'], [propose('lierInitiative', { id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } }), { texte: 'non' }], 'p.martin')
    const r = await dire(e2, 'Lie')
    // le porteur qui n'est pas le sien : la simulation reprend le refus de la vraie commande
    expect(r.proposition).toBeUndefined()
  })

  it('sans catalogue branché, l’outil n’existe pas', async () => {
    const m = monde(['architecte'])
    const assistant = new AssistantFactice([], true, [{ texte: 'ok' }])
    const cas = composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations: new DepotConversationsMemoire(), aleatoire: new AleatoireFixe() } as never)
    const c = await cas.creerConversation()
    const pret = await cas.envoyerMessage({ conversation: c.ok ? c.valeur.id : '', texte: 'x' })
    if (pret.ok) await pret.valeur.executer(() => undefined)
    expect(assistant.demandesTours[0]?.outils.map((o) => o.nom)).not.toContain('proposer_commande')
  })

  it('modulation donnée par l’utilisateur : la carte montre la répartition sans l’écrire, le clic l’écrit', async () => {
    const e = await demarrer(['architecte'], [propose('modulerTrimestres', { id: 'INI-001', trimestres: [{ trimestre: '2027-T1', montant: 1_365_000 }, { trimestre: '2027-T2', montant: 265_000 }] }), { texte: 'Je confirme ?' }], 'a.durand', ['architecture', 'budget'])
    await e.m.poser(objets.initiative({ demarrage: '2027-T1', dureeTrimestres: 4 }))
    const { conversation, proposition } = await dire(e, 'Mets 1 365 k€ en T1 2027 et 265 k€ en T2')
    expect(proposition?.commande).toMatchObject({ commande: 'modulerTrimestres', sansApercu: false })
    expect(proposition?.commande?.differences[0]).toMatchObject({ id: 'INI-001', nature: 'modification' })
    const avant = await e.m.depot.lire('INI-001' as never)
    expect(avant.ok ? ((avant.valeur as { modulation?: unknown[] }).modulation ?? []) : null).toEqual([])
    const r = await e.cas.confirmerCommande({ conversation, proposition: proposition?.id ?? '', jeton: proposition?.jeton ?? '' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    const apres = await e.m.depot.lire('INI-001' as never)
    expect(apres.ok && (apres.valeur as { modulation?: unknown[] }).modulation).toEqual([{ trimestre: '2027-T1', montant: 1_365_000 }, { trimestre: '2027-T2', montant: 265_000 }])
  })
})
