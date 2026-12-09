import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, NIVEAU_USAGE, PERMISSIONS, USAGES_ASSISTANT } from '../src/index.ts'
import { lireTableau } from '../src/chat/outils-tableau-lecture.ts'
import { EntreeLireTableau, EntreeRetirerFichierChat, LigneCitee, OPERATIONS_SYNTHESE, REFUS_LIRE_TABLEAU, SortieLignesTableau, SortiePlanTableau } from '../src/chat/tableau/schemas.ts'
import { LIMITES_CHAT } from '../src/chat/limites.ts'
import { monde } from './outils.ts'

// UX-E13-L6, étape Contrat : sorties du modèle (plan, lignes), outil `lire_tableau`, retrait d'un fichier (§ 22). Les corps sont des bouchons (`non_implemente`).

const preuve = (a = 'D12', b = '1 200') => ({ a, b })

describe('sortie du plan (tableau_plan)', () => {
  const bloc = (surcharge: object = {}) => ({ type: 'initiative', feuille: 'Budget', role: 'objets', entetes: [1], debut: 2, fin: 40, identite: { id: 'A', titre: 'B', parent: null }, colonnes: ['C', 'D'], unites: [{ colonnes: ['D'], preuve: preuve('D1', 'en k€') }], ...surcharge })
  it('accepte des lettres de colonnes et une preuve par unité', () => {
    expect(SortiePlanTableau.safeParse({ ignorees: ['Synthèse'], blocs: [bloc()] }).success).toBe(true)
  })
  it('rejette entière une forme invalide : type inconnu, colonne en minuscule, clé de plus', () => {
    for (const mauvais of [bloc({ type: 'scenario' }), bloc({ colonnes: ['c'] }), bloc({ extra: 1 }), bloc({ unites: [{ colonnes: ['D'], preuve: { a: 'D1' } }] })]) {
      expect(SortiePlanTableau.safeParse({ ignorees: [], blocs: [mauvais] }).success).toBe(false)
    }
  })
})

describe('sortie des lignes (tableau_lignes)', () => {
  const ligne = (surcharge: object = {}) => ({ y: 'initiative', f: 'Budget', r: null, id: preuve('A5', 'INI-001'), t: preuve('B5', 'Portail partenaires'), v: [{ c: 'coutBuild', p: [preuve('D5')] }], ...surcharge })
  it('chaque valeur cite une cellule et son texte brut ; la preuve de l\'en-tête est facultative (nulle par défaut)', () => {
    const lu = SortieLignesTableau.parse({ l: [ligne()], x: [{ f: 'Budget', l: [41, 45], r: 'total' }] })
    expect(lu.l[0]?.v[0]?.h).toBeNull()
  })
  it('exige une identité (ID ou nom) et une seule cellule quand la valeur est un en-tête', () => {
    expect(LigneCitee.safeParse(ligne({ id: null, t: null })).success).toBe(false)
    expect(LigneCitee.safeParse(ligne({ id: null })).success).toBe(true)
    expect(LigneCitee.safeParse(ligne({ v: [{ c: 'statut', p: [preuve('D5', 'a'), preuve('E5', 'b')], h: preuve('D1', 'Statut') }] })).success).toBe(false)
  })
  it('refuse une adresse mal formée, une raison de non-reprise inconnue, un texte brut vide', () => {
    expect(LigneCitee.safeParse(ligne({ v: [{ c: 'coutBuild', p: [preuve('d5')] }] })).success).toBe(false)
    expect(LigneCitee.safeParse(ligne({ v: [{ c: 'coutBuild', p: [preuve('D5', '  ')] }] })).success).toBe(false)
    expect(SortieLignesTableau.safeParse({ l: [], x: [{ f: 'Budget', l: [1, 2], r: 'parce que' }] }).success).toBe(false)
  })
})

describe('outil lire_tableau (bouchon)', () => {
  it('l\'entrée désigne la source sans la recopier ; une plage mal formée est refusée', () => {
    expect(EntreeLireTableau.safeParse({ source: { genre: 'document', fichier: 'F1' }, plage: 'A1:N60' }).success).toBe(true)
    expect(EntreeLireTableau.safeParse({ source: { genre: 'document', fichier: 'F1' }, plage: 'A1' }).success).toBe(false)
    expect(EntreeLireTableau.safeParse({ source: { genre: 'document', fichier: 'F1' }, synthese: { colonne: 'D', operation: 'moyenne' } }).success).toBe(false)
    expect(OPERATIONS_SYNTHESE).toEqual(['nombre', 'somme', 'min', 'max'])
    expect(REFUS_LIRE_TABLEAU).toContain('non_implemente')
  })
  it('rend toujours le refus non_implemente, en lecture seule (aucune transformation de la conversation)', async () => {
    const r = await lireTableau.executer({} as never, { source: { genre: 'texte_colle', message: 0 } })
    expect(r.erreur).toBe(true)
    expect(JSON.parse(r.contenu)).toEqual({ ok: false, erreur: { code: 'non_implemente' } })
    expect(r.transformer).toBeUndefined()
    expect(lireTableau.action).toBe('lireConversation')
  })
})

describe('usages, niveaux et limites de la lecture', () => {
  it('les deux usages de la lecture sont de niveau analyse', () => {
    expect(NIVEAU_USAGE.tableau_plan).toBe('analyse')
    expect(NIVEAU_USAGE.tableau_lignes).toBe('analyse')
    expect(USAGES_ASSISTANT).toContain('tableau_plan')
  })
  it('les limites de la lecture sont celles du LLD (§ 5.2)', () => {
    expect(LIMITES_CHAT).toMatchObject({ paquetsParalleles: 4, paquetsLecture: 60, lectureLancementMs: 150_000, apercuLignes: 40, apercuCaracteres: 60_000, celluleTranscrite: 200 })
  })
})

describe('retirerFichierChat (bouchon, § 22)', () => {
  const demarrer = (roles: Parameters<typeof monde>[0]) => {
    const m = monde(roles, 'a.durand')
    const assistant = new AssistantFactice(['ok'], true, [{ texte: 'ok' }])
    const conversations = new DepotConversationsMemoire()
    return { conversations, cas: composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() } as never) }
  }
  it('l\'entrée est un rang F<n> : jamais un nom ni un chemin', () => {
    expect(EntreeRetirerFichierChat.safeParse({ conversation: 'CNV-0123456789ab', fichier: 'F2' }).success).toBe(true)
    for (const fichier of ['../etc/passwd', 'budget.xlsx', 'F0', '']) expect(EntreeRetirerFichierChat.safeParse({ conversation: 'CNV-0123456789ab', fichier }).success, fichier).toBe(false)
    expect(EntreeRetirerFichierChat.safeParse({ conversation: 'CNV-0123456789ab', fichier: 'F1', nom: 'x' }).success).toBe(false)
  })
  it('le lecteur est refusé ; les autres rôles atteignent le bouchon, qui répond non_implemente', async () => {
    expect(PERMISSIONS.retirerFichierChat).not.toContain('lecteur')
    const e = demarrer(['lecteur'])
    const c = await e.conversations.creer('a.durand', '2026-12-09T10:00:00.000Z')
    expect(await e.cas.retirerFichierChat({ conversation: c.id, fichier: 'F1' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'retirerFichierChat' } })
    const f = demarrer(['architecte'])
    const d = await f.conversations.creer('a.durand', '2026-12-09T10:00:00.000Z')
    const r = await f.cas.retirerFichierChat({ conversation: d.id, fichier: 'F1' })
    expect(r.ok).toBe(false)
    expect(JSON.stringify(r)).toContain('non_implemente')
  })
  it('une entrée invalide est refusée avant tout', async () => {
    const f = demarrer(['architecte'])
    const d = await f.conversations.creer('a.durand', '2026-12-09T10:00:00.000Z')
    const r = await f.cas.retirerFichierChat({ conversation: d.id, fichier: 'budget.xlsx' })
    expect(r.ok).toBe(false)
    expect(JSON.stringify(r)).toContain('entree_invalide')
  })
})
