import { describe, expect, it } from 'vitest'
import type { CorrespondanceColonne, Role } from '@cadre/domaine'
import { AleatoireFixe, AssistantFactice, DepotConversationsMemoire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { classerLignes } from '../src/chat/tableau/classer.ts'
import { champsDuType } from '../src/chat/tableau/colonnes.ts'
import type { TableauLu } from '../src/chat/tableau/lire-tableau.ts'
import { initiative, PARAMETRAGE } from './chat-masse-outils.ts'
import { monde } from './outils.ts'

// UX-E13-L5 (n° 23) : `classerLignes` : chaque ligne tombe dans une seule classe. Données fictives, adaptateurs en mémoire.

const col = (rang: number, entete: string, role: CorrespondanceColonne['role'], champ: string | null = null): CorrespondanceColonne =>
  ({ rang, entete, role, champ, etat: 'sure', raison: null, unite: champ === null ? null : 'euros', format: null })
const COLONNES = [col(1, 'ID', 'identifiant'), col(2, 'Titre', 'titre'), col(3, 'Priorité', 'champ', 'priorite')]

const tableau = (lignes: readonly (readonly (string | number | null)[])[]): TableauLu => ({
  entetes: ['ID', 'Titre', 'Priorité'], sansEntetes: false, masquees: new Set(), feuille: 'Projets', formulesSansValeur: 0, empreinte: 'e1',
  lignes: lignes.map((cellules, i) => ({ rang: i + 2, cellules })),
})

const preparer = async (roles: readonly Role[] = ['architecte']) => {
  const m = monde(roles, 'a.durand')
  const assistant = new AssistantFactice([], true, [])
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const deps = { ...m.deps, portefeuilles, ecrivainPortefeuilles: portefeuilles, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() } as never
  await m.poser(
    initiative(101, { titre: 'Passerelle API' }), initiative(102, { titre: 'Passerelle API' }), initiative(103, { titre: 'Catalogue produits' }),
    initiative(104, { titre: 'Facturation électronique', priorite: 'p3' }), initiative(105, { titre: 'Suivi des livraisons', priorite: 'p1' }),
  )
  const utilisateur = { id: 'a.durand', roles }
  const conversation = await conversations.creer(utilisateur.id, m.horloge.maintenant())
  const champs = await champsDuType(deps, utilisateur, 'initiative')
  const classer = (lignes: readonly (readonly (string | number | null)[])[], reponses = new Map<number, { code: string; choix: string }>()) =>
    classerLignes({ deps, utilisateur, conversation, type: 'initiative', tableau: tableau(lignes), colonnes: COLONNES, champs, modesSous: new Map(), reponses })
  return { classer }
}

describe('classerLignes : chaque ligne dans une seule classe', () => {
  it('un nom porté par deux objets : nom ambigu, avec ses deux candidats visibles', async () => {
    const { classer } = await preparer()
    const r = await classer([[null, 'Passerelle API', 'p1']])
    expect(r.lignes).toHaveLength(0)
    expect(r.aProbleme).toHaveLength(1)
    expect(r.aProbleme[0]).toMatchObject({ rang: 2, probleme: 'nom_ambigu', cible: null })
    expect(r.aProbleme[0]?.candidats.map((c) => c.id)).toEqual(['INI-101', 'INI-102'])
    expect(r.problemesLigne).toBe(1)
    expect(r.aPoser).toMatchObject([{ rang: 2, code: 'nom_ambigu' }])
  })

  it('un nom proche d’un seul objet : nom proche, jamais retenu sans réponse', async () => {
    const { classer } = await preparer()
    const r = await classer([[null, 'Catalogue produit', 'p1']])
    expect(r.aProbleme[0]).toMatchObject({ probleme: 'nom_proche' })
    expect(r.aProbleme[0]?.candidats.map((c) => c.id)).toEqual(['INI-103'])
    expect(r.lignes).toHaveLength(0)
    // La réponse de l'utilisateur la retient.
    const retenue = await (await preparer()).classer([[null, 'Catalogue produit', 'p1']], new Map([[2, { code: 'nom_proche', choix: 'INI-103' }]]))
    expect(retenue.lignes.map((l) => l.cible)).toEqual(['INI-103'])
    expect(retenue.aProbleme).toHaveLength(0)
  })

  it('un identifiant et un nom qui ne désignent pas le même objet : id et nom incohérents', async () => {
    const { classer } = await preparer()
    const r = await classer([['INI-103', 'Facturation électronique', 'p1']])
    expect(r.aProbleme[0]).toMatchObject({ probleme: 'id_nom_incoherents' })
    expect(r.aProbleme[0]?.candidats.map((c) => c.id)).toEqual(['INI-103', 'INI-104'])
    expect(r.lignes).toHaveLength(0)
  })

  it('le même objet deux fois : une seule décision, deux lignes à arbitrer ; la réponse garde une ligne et ignore l’autre', async () => {
    const { classer } = await preparer()
    const r = await classer([['INI-104', null, 'p1'], ['INI-104', null, 'p2']])
    expect(r.aProbleme.map((l) => [l.rang, l.probleme])).toEqual([[2, 'double_dans_source'], [3, 'double_dans_source']])
    expect(r.problemesLigne).toBe(1)
    expect(r.aPoser).toMatchObject([{ code: 'double_dans_source', rangs: [2, 3] }])
    const garde = await (await preparer()).classer([['INI-104', null, 'p1'], ['INI-104', null, 'p2']], new Map([[2, { code: 'double_dans_source', choix: 'ligne_3' }]]))
    expect(garde.lignes.map((l) => l.rang)).toEqual([3])
    expect(garde.ignorees).toBe(1)
    expect(garde.aProbleme).toHaveLength(0)
  })

  it('un problème de valeur sur une ligne que l’utilisateur ne peut pas modifier : non modifiable, aucune question', async () => {
    const { classer } = await preparer(['lecteur'])
    const r = await classer([['INI-105', null, 'très très haute']])
    expect(r.aProbleme).toHaveLength(0)
    expect(r.problemesLigne).toBe(0)
    expect(r.inconnues.filter((i) => i.compte)).toHaveLength(0)
    expect(r.lignes).toMatchObject([{ rang: 2, cible: 'INI-105', issue: 'refusee' }])
  })

  it('un objet invisible ou d’un autre type est sans correspondance, jamais nommé ; une ligne vide de repère aussi', async () => {
    const { classer } = await preparer()
    const r = await classer([['INI-777', null, 'p1'], ['APP-001', null, 'p1'], [null, null, 'p1']])
    expect(r.aProbleme.map((l) => [l.rang, l.probleme, l.cible])).toEqual([[2, null, null], [3, null, null], [4, null, null]])
    expect(r.aProbleme.every((l) => l.candidats.length === 0 && l.valeurs.every((v) => v.champ === 'priorite'))).toBe(true)
    expect(r.lignes).toHaveLength(0)
  })

  it('« ignorer la ligne » compte une ligne ignorée, pas une ligne sans objet', async () => {
    const { classer } = await preparer()
    const r = await classer([['INI-105', null, 'p2']], new Map([[2, { code: 'nom_ambigu', choix: 'ignorer_ligne' }]]))
    expect(r.ignorees).toBe(1)
    expect(r.aProbleme).toHaveLength(0)
    expect(r.lignes).toHaveLength(0)
  })
})
