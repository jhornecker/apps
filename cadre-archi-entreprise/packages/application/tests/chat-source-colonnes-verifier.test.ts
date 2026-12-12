import { describe, expect, it } from 'vitest'
import type { Role } from '@cadre/domaine'
import { AleatoireFixe, AssistantFactice, DepotConversationsMemoire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { champsDuType, verifierColonnes, type ReponsesColonnes } from '../src/chat/tableau/colonnes.ts'
import type { TableauLu } from '../src/chat/tableau/lire-tableau.ts'
import { profilerColonnes } from '../src/chat/tableau/profiler.ts'
import { PARAMETRAGE } from './chat-masse-outils.ts'
import { monde } from './outils.ts'

// `verifierColonnes` : le code décide de l'état de chaque colonne, le modèle ne fait que proposer. Données fictives, adaptateurs en mémoire.

type Cellule = string | number | null
const tableau = (entetes: readonly string[], lignes: readonly (readonly Cellule[])[], masquees: ReadonlySet<number> = new Set()): TableauLu => ({
  entetes, sansEntetes: false, masquees, feuille: 'Projets', formulesSansValeur: 0, empreinte: 'e1', lignes: lignes.map((cellules, i) => ({ rang: i + 2, cellules })),
})

const verifier = async (
  t: TableauLu, propose: readonly { rang: number; role: 'identifiant' | 'titre' | 'champ' | 'ignoree'; champ: string | null }[], reponses: ReponsesColonnes = new Map(), demandes: ReadonlySet<string> = new Set(),
) => {
  const m = monde(['architecte'] as readonly Role[], 'a.durand')
  const assistant = new AssistantFactice([], true, [])
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const deps = { ...m.deps, portefeuilles, ecrivainPortefeuilles: portefeuilles, assistant, conversationnel: assistant, conversations: new DepotConversationsMemoire(), aleatoire: new AleatoireFixe() } as never
  const champs = await champsDuType(deps, { id: 'a.durand', roles: ['architecte'] }, 'initiative')
  const profils = profilerColonnes(t, champs.map((c) => ({ champ: c.champ, ctx: c.ctx })))
  return verifierColonnes({ tableau: t, profils, champs, propose: new Map(propose.map((p) => [p.rang, p])), reponses, demandes })
}

const ENTETES = ['ID', 'Titre', 'Priorité']
const LIGNES = [['INI-001', 'Passerelle API', 'p1'], ['INI-002', 'Catalogue produits', 'p2'], ['INI-003', 'Suivi des livraisons', 'p3']]
const PROPOSE = [
  { rang: 1, role: 'identifiant', champ: null }, { rang: 2, role: 'titre', champ: null }, { rang: 3, role: 'champ', champ: 'priorite' },
] as const

describe('verifierColonnes', () => {
  it('reconnaît l’identifiant à son motif, le titre et un champ lisible', async () => {
    const r = await verifier(tableau(ENTETES, LIGNES), PROPOSE)
    expect(r.colonnes.map((c) => [c.correspondance.role, c.correspondance.etat, c.correspondance.champ])).toEqual([['identifiant', 'sure', null], ['titre', 'sure', null], ['champ', 'sure', 'priorite']])
    expect(r.douteuses).toBe(0)
  })

  it('refuse une colonne masquée, un second titre et un champ proposé deux fois', async () => {
    const t = tableau(['ID', 'Titre', 'Autre titre', 'Priorité', 'Priorité bis'], LIGNES.map((l) => [l[0] ?? null, l[1] ?? null, l[1] ?? null, l[2] ?? null, l[2] ?? null]), new Set([5]))
    const r = await verifier(t, [
      { rang: 1, role: 'identifiant', champ: null }, { rang: 2, role: 'titre', champ: null }, { rang: 3, role: 'titre', champ: null },
      { rang: 4, role: 'champ', champ: 'priorite' }, { rang: 5, role: 'champ', champ: 'priorite' },
    ])
    expect(r.colonnes.map((c) => c.correspondance.raison)).toEqual([null, null, 'champ_en_double', null, 'colonne_masquee'])
  })

  it('refuse un champ hors catalogue, une colonne ignorée par le modèle et un champ non demandé', async () => {
    const t = tableau(ENTETES, LIGNES)
    const hors = await verifier(t, [{ rang: 3, role: 'champ', champ: 'inexistant' }])
    expect(hors.colonnes[2]?.correspondance).toMatchObject({ etat: 'refusee', raison: 'champ_inconnu' })
    const ignoree = await verifier(t, [{ rang: 3, role: 'ignoree', champ: null }])
    expect(ignoree.colonnes[2]?.correspondance).toMatchObject({ etat: 'refusee', raison: 'sans_champ' })
    const nonDemande = await verifier(t, PROPOSE, new Map(), new Set(['statut']))
    expect(nonDemande.colonnes[2]?.correspondance).toMatchObject({ etat: 'refusee', raison: 'champ_inconnu' })
  })

  it('un en-tête sans lien avec le champ est une question, tranchée par la réponse', async () => {
    const t = tableau(['ID', 'Titre', 'Colonne X'], LIGNES)
    const question = await verifier(t, PROPOSE)
    expect(question.colonnes[2]?.correspondance).toMatchObject({ etat: 'incertaine', raison: 'entete_incertain' })
    expect(question.douteuses).toBe(1)
    const oui = await verifier(t, PROPOSE, new Map([[3, new Map([['entete_incertain', 'oui']])]]))
    expect(oui.colonnes[2]?.correspondance).toMatchObject({ etat: 'sure', champ: 'priorite' })
    expect(oui.douteuses).toBe(1)
    const non = await verifier(t, PROPOSE, new Map([[3, new Map([['entete_incertain', 'non']])]]))
    expect(non.colonnes[2]?.correspondance).toMatchObject({ etat: 'refusee', raison: 'sans_champ' })
  })
})
