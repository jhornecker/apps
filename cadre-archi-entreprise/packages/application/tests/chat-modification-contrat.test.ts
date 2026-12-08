import { champSaisie, COMMANDES_SAISIE, Conversation, NoteModification, Proposition, type Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, DepotObjetsMemoire, HorlogeFixe, PERMISSIONS,
  carteModele, decrireModele, revaliderContexte, tracerSaisie, visibiliteModele, vueProposition, EntreeProposerModification, OUTILS_MODIFICATION,
} from '../src/index.ts'
import { gap } from '../src/contrats/index.ts'
import { monde } from './outils.ts'

// UX-E13-L1, commit de contrat : droits, trace, vue, bouchons. Le comportement complet est testé par les branches back et front.

const trier = (r: readonly Role[]): Role[] => [...r].sort()
const T = '2026-11-29T10:00:00.000Z'
const JETON = 'a'.repeat(48)
const modification = {
  cible: 'INI-011', type: 'initiative', titre: 'Observabilité de la plateforme', empreinte: 'e1',
  changements: [{ champ: 'priorite', valeur: 'p1' }],
  lignes: [{ champ: 'priorite', avant: { genre: 'code', code: 'p2' }, apres: { genre: 'code', code: 'p1' }, derive: false }],
  alertes: [], infos: [],
}
const propositionModif = Proposition.parse({ id: 'PRO-1', jeton: JETON, creeLe: T, expireLe: '2027-01-01T00:00:00.000Z', statut: 'en_attente', fondeeSurDonnees: false, objets: [], synthese: [], modification })

describe('droits de la saisie par l\'assistant (RG-ASS-01)', () => {
  it('proposerModification et confirmerModification sont l\'union des rôles des commandes du catalogue', () => {
    const union = trier([...new Set(COMMANDES_SAISIE.flatMap((c) => PERMISSIONS[c]))])
    expect(trier(PERMISSIONS.proposerModification)).toEqual(union)
    expect(trier(PERMISSIONS.confirmerModification)).toEqual(union)
  })
  it('chaque commande du catalogue est une action de la matrice et un use case de la composition', () => {
    const composes = Object.keys(composerUseCases({} as Parameters<typeof composerUseCases>[0]))
    for (const c of COMMANDES_SAISIE) {
      expect(Object.keys(PERMISSIONS), c).toContain(c)
      expect(composes, c).toContain(c)
    }
  })
  it('annuler une proposition est ouvert à tous (elle n\'écrit que dans la conversation de l\'utilisateur)', () => {
    expect(trier(PERMISSIONS.annulerProposition)).toEqual(trier(PERMISSIONS.envoyerMessage))
  })
})

describe('tracerSaisie (RG-TRC-02, F03)', () => {
  const saisie = 'CNV-0123456789ab.PRO-3'
  it('pose canal et saisie sur chaque écriture, sans note : { action }', async () => {
    const horloge = new HorlogeFixe()
    const depot = new DepotObjetsMemoire(horloge)
    await depot.ecrire(gap('Premier'), 'a.durand')
    const trace = tracerSaisie(depot, { saisie: saisie as never, action: 'modifierObjet' })
    horloge.avancer()
    await trace.ecrire(gap('Second'), 'a.durand')
    expect((await depot.versions(gap().id)).at(-1)?.note).toEqual({ action: 'modifierObjet', motif: null, snapshot: null, canal: 'assistant', saisie })
  })
  it('garde le motif d\'une commande qui en pose un ; les autres méthodes passent telles quelles', async () => {
    const horloge = new HorlogeFixe()
    const depot = new DepotObjetsMemoire(horloge)
    await depot.ecrire(gap('Premier'), 'a.durand')
    const trace = tracerSaisie(depot, { saisie: saisie as never, action: 'definirPriorite' })
    horloge.avancer()
    await trace.ecrire(gap('Second'), 'a.durand', NoteModification.parse({ action: 'definirPriorite', motif: 'Décision du comité' }))
    expect((await depot.versions(gap().id)).at(-1)?.note).toMatchObject({ motif: 'Décision du comité', canal: 'assistant', saisie })
    expect((await trace.lire(gap().id)).ok).toBe(true)
    expect(await trace.lister('gap')).toHaveLength(1)
  })
  it('une écriture à la main n\'a pas de canal', async () => {
    const depot = new DepotObjetsMemoire(new HorlogeFixe())
    await depot.ecrire(gap('Premier'), 'a.durand')
    await depot.ecrire(gap('Second'), 'a.durand', NoteModification.parse({ action: 'modifierObjet' }))
    expect((await depot.versions(gap().id)).at(-1)?.note).toMatchObject({ canal: null, saisie: null })
  })
})

describe('vue d\'une modification proposée', () => {
  it('ne rend ni l\'empreinte ni les changements normalisés ; non modifiable ; jeton tant qu\'en attente', () => {
    const v = vueProposition(propositionModif)
    expect(v.modifiable).toBe(false)
    expect(v.jeton).toBe(JETON)
    expect(v.modification).toEqual({ cible: 'INI-011', type: 'initiative', titre: 'Observabilité de la plateforme', lignes: modification.lignes, alertes: [], infos: [], bilan: [] })
    expect(JSON.stringify(v)).not.toContain('empreinte')
    expect(vueProposition({ ...propositionModif, statut: 'executee' }).jeton).toBeNull()
  })
})

describe('entrée de proposer_modification', () => {
  it('accepte texte, nombre, liste, sous-enveloppes et run ; refuse 0 ou plus de 12 changements, un champ inconnu de la forme, un ID libre', () => {
    const ok = { objet: 'INI-001', changements: [{ champ: 'sousEnveloppes', valeur: [{ montant: '500 k', nature: 'capex', source: 'externe' }] }, { champ: 'run', valeur: { annuel: 50_000 } }, { champ: 'priorite', valeur: '1' }] }
    expect(EntreeProposerModification.safeParse(ok).success).toBe(true)
    expect(EntreeProposerModification.safeParse({ ...ok, changements: [] }).success).toBe(false)
    expect(EntreeProposerModification.safeParse({ ...ok, changements: Array.from({ length: 13 }, () => ({ champ: 'titre', valeur: 'x' })) }).success).toBe(false)
    expect(EntreeProposerModification.safeParse({ ...ok, objet: '../etc' }).success).toBe(false)
    expect(EntreeProposerModification.safeParse({ ...ok, canal: 'assistant' }).success).toBe(false)
    expect(EntreeProposerModification.safeParse({ objet: 'INI-009-L1', changements: [{ champ: 'titre', valeur: 'Lot' }], mode: 'ajouter' }).success).toBe(true)
  })
})

describe('bouchons du contrat', () => {
  const demarrer = (roles: readonly Role[], id = 'a.durand') => {
    const m = monde(roles, id)
    const assistant = new AssistantFactice([], true, [{ texte: 'ok' }])
    const conversations = new DepotConversationsMemoire()
    const deps = { ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() }
    return { m, assistant, conversations, cas: composerUseCases(deps) }
  }
  const avecModification = async (e: ReturnType<typeof demarrer>) => {
    const c = await e.conversations.creer('a.durand', T)
    await e.conversations.ecrire({ ...c, propositions: [propositionModif] })
    return c.id
  }

  it('confirmerModification : contrôle le rôle puis rend non_implemente (bouchon pour dev-back)', async () => {
    const e = demarrer(['architecte'])
    const conversation = await avecModification(e)
    expect(await e.cas.confirmerModification({ conversation, proposition: 'PRO-1', jeton: JETON })).toEqual({ ok: false, erreur: { code: 'validation', chemin: '', detail: 'non_implemente' } })
    const l = demarrer(['lecteur'])
    expect(await l.cas.confirmerModification({ conversation: await avecModification(l), proposition: 'PRO-1', jeton: JETON })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('confirmerProposition refuse une modification (proposition_incoherente) ; modifierProposition aussi ; annulerProposition l\'annule', async () => {
    const e = demarrer(['architecte'])
    const conversation = await avecModification(e)
    expect(await e.cas.confirmerProposition({ conversation, proposition: 'PRO-1', jeton: JETON })).toMatchObject({ ok: false, erreur: { detail: 'proposition_incoherente' } })
    expect(await e.cas.modifierProposition({ conversation, proposition: 'PRO-1', jeton: JETON, modifications: [] })).toMatchObject({ ok: false, erreur: { detail: 'modification_non_modifiable' } })
    expect(await e.cas.annulerProposition({ conversation, proposition: 'PRO-1' })).toMatchObject({ ok: true, valeur: { statut: 'annulee', modification: { cible: 'INI-011' } } })
  })
  it('un lecteur peut annuler une proposition de sa conversation', async () => {
    const e = demarrer(['lecteur'])
    const conversation = await avecModification(e)
    expect(await e.cas.annulerProposition({ conversation, proposition: 'PRO-1' })).toMatchObject({ ok: true, valeur: { statut: 'annulee' } })
  })
  it('proposer_modification est offert à l\'architecte, au porteur et au décideur, pas au lecteur', async () => {
    for (const [role, attendu] of [['architecte', true], ['porteur', true], ['decideur', true], ['lecteur', false]] as const) {
      const e = demarrer([role])
      const c = await e.cas.creerConversation()
      const pret = await e.cas.envoyerMessage({ conversation: c.ok ? c.valeur.id : '', texte: 'Bonjour' })
      if (pret.ok) await pret.valeur.executer(() => undefined)
      expect(e.assistant.demandesTours[0]?.outils.map((o) => o.nom).includes('proposer_modification'), role).toBe(attendu)
    }
    expect(OUTILS_MODIFICATION.map((o) => o.nom)).toEqual(['proposer_modification'])
  })
  it('le contexte envoyé est accepté ; le bouchon ne garde rien (page: ignore), sans contexte : null', async () => {
    const e = demarrer(['architecte'])
    const c = await e.cas.creerConversation()
    const id = c.ok ? c.valeur.id : ''
    const pret = await e.cas.envoyerMessage({ conversation: id, texte: 'La priorité est 1', contexte: { page: 'fiche', objet: 'INI-007', onglet: 'synthese' } })
    if (pret.ok) await pret.valeur.executer(() => undefined)
    const relue = await e.conversations.lire('a.durand', id)
    expect(Conversation.safeParse(relue).success).toBe(true)
    expect(relue?.messages[0]).toMatchObject({ role: 'utilisateur', contexte: { page: 'ignore' } })
    const sans = await e.cas.creerConversation()
    const idSans = sans.ok ? sans.valeur.id : ''
    const pret2 = await e.cas.envoyerMessage({ conversation: idSans, texte: 'Bonjour' })
    if (pret2.ok) await pret2.valeur.executer(() => undefined)
    expect((await e.conversations.lire('a.durand', idSans))?.messages[0]).toMatchObject({ contexte: null })
  })
  it('revaliderContexte (bouchon) : null sans contexte, ignore sinon ; lireHistoriqueObjet accepte le canal', async () => {
    const m = monde(['architecte'])
    const cas = { lireFiche: () => Promise.reject(new Error('non')), listerObjets: () => Promise.reject(new Error('non')) }
    expect(await revaliderContexte(cas as never, {}, undefined)).toBeNull()
    expect(await revaliderContexte(cas as never, {}, { page: 'autre' })).toEqual({ page: 'ignore' })
    await m.poser(gap())
    const cu = composerUseCases({ ...m.deps })
    expect((await cu.lireHistoriqueObjet({ id: gap().id, canal: 'assistant' })).ok).toBe(true)
  })
  it('decrireModele et carteModele (bouchons) : aucun type, jamais de fausse description ; visibilité : un champ d\'extension inactive disparaît', async () => {
    expect(await decrireModele({ visibilite: visibiliteModele({}, { id: 'u', roles: ['architecte'] }) }, { niveau: 'carte' })).toEqual({ types: [] })
    expect(carteModele({ types: [] })).toBe('')
    const sans = visibiliteModele({ extensions: ['architecture'] }, { id: 'u', roles: ['architecte'] })
    const avec = visibiliteModele({ extensions: ['architecture', 'budget'] }, { id: 'u', roles: ['architecte'] })
    const run = champSaisie('initiative', 'run')
    if (run === undefined) throw new Error('champ run absent du catalogue')
    expect(sans.champVisible('initiative', run)).toBe(false)
    expect(avec.champVisible('initiative', run)).toBe(true)
    expect(sans.typeVisible('lot')).toBe(true)
  })
})
