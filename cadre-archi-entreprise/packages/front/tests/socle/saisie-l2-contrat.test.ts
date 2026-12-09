import { describe, expect, it } from 'vitest'
import chat from '~/locales/fr/chat.json'
import { creerAnalyseurSse, lireEvenement } from '~/utils/chat'
import * as f from './saisie-l2-fixtures'

// UX-E13-L2, contrat : les données générées par le serveur (`saisie-l2-fixtures.ts`) sont lues par les types du front et chaque code qu'elles
// portent a son texte dans `locales/fr` (aucun texte en dur côté front).

const correspondances = [
  f.correspondanceCreer, f.correspondancePorteur, f.correspondanceOrigine, f.correspondanceFixe, f.correspondanceRetenueExistante, f.correspondanceRetenueCreer,
  f.correspondanceRefusee, f.correspondanceRemplacee, f.correspondanceDouze,
]
const creations = [f.creationContexte, f.creationDoublon, f.creationComplement, f.creationPrealable, f.creationExecutee, f.creationEchecPartiel, f.creationExpiree]
const textes = chat as unknown as {
  correspondance: { raison: Record<string, string>; creer: Record<string, string> }
  creation: { etat: Record<string, string> }
  modification: { signal: Record<string, string> }
  prealable: Record<string, string>
  bilan: { commande: Record<string, string> }
  resultat: Record<string, string>
}

describe('fixtures de L2', () => {
  it('une question de correspondance porte ses valeurs ; le porteur n\'a pas la création ; la liste fixe a sa valeur proche', () => {
    expect(f.correspondanceCreer).toMatchObject({ famille: 'parametrable', statut: 'en_attente', creation: { possible: true, code: 'digital', libelle: 'Digital' } })
    expect(f.correspondancePorteur.creation).toMatchObject({ possible: false, raison: 'non_autorise', code: null })
    expect(f.correspondanceOrigine.creation).toMatchObject({ possible: false, raison: 'sans_commande' })
    expect(f.correspondanceFixe).toMatchObject({ famille: 'fixe', proche: 'haute', creation: null })
    expect(f.correspondanceDouze.existantes.length).toBeGreaterThan(8)
    expect(f.correspondanceRetenueCreer.choix).toEqual({ genre: 'creer' })
    expect(f.correspondanceRefusee.statut).toBe('refusee')
  })
  it('une création porte sa carte (avant toujours vide), le jeton seulement en attente, les préalables et le bilan', () => {
    for (const p of creations) {
      expect(p.modifiable).toBe(false)
      expect(p.creation?.objets).toHaveLength(1)
      for (const l of p.creation?.objets[0]?.lignes ?? []) expect(l.avant).toEqual({ genre: 'vide' })
    }
    expect(f.creationContexte.jeton).not.toBeNull()
    expect(f.creationExecutee.jeton).toBeNull()
    expect(f.creationPrealable.prealables).toEqual([{ genre: 'creer_portefeuille', code: 'digital', libelle: 'Digital', correspondance: 'COR-1' }])
    expect(f.creationEchecPartiel.creation?.bilan.map((b) => b.statut)).toEqual(['echec'])
    expect(JSON.stringify(creations)).not.toContain('complements')
    expect(f.modificationPrealable.prealables).toHaveLength(1)
    expect(f.conversationCreation.messages[1]).toMatchObject({ role: 'assistant', blocs: [{ type: 'correspondance', correspondance: 'COR-1' }] })
    expect(f.conversationCreation.correspondances).toHaveLength(1)
  })
})

describe('textes de L2', () => {
  it('chaque raison de création refusée, chaque signal émis, chaque état et chaque préalable a son texte', () => {
    for (const c of correspondances) if (c.creation?.raison != null) expect(textes.correspondance.raison[c.creation.raison], c.creation.raison).toBeTruthy()
    for (const s of f.SIGNAUX_EMIS) expect(textes.modification.signal[s], s).toBeTruthy()
    for (const p of creations) expect(textes.creation.etat[p.statut], p.statut).toBeTruthy()
    for (const p of [...creations, f.modificationPrealable]) for (const x of p.prealables) expect(textes.prealable[x.genre], x.genre).toBeTruthy()
    for (const p of creations) for (const b of p.creation?.bilan ?? []) expect(textes.bilan.commande[b.commande] ?? chat.modification.bilan[b.statut], b.commande).toBeTruthy()
    expect(textes.bilan.commande['creerPortefeuille']).toBeTruthy()
    expect(textes.correspondance.creer['portefeuilles']).toBeTruthy()
    expect(chat.erreur.correspondance_invalide).toBeTruthy()
    expect(chat.erreur.creation_non_modifiable).toBeTruthy()
    expect(textes.resultat['cree']).toBeTruthy()
  })
})

describe('flux : événement correspondance', () => {
  it('lireEvenement lit `correspondance` et ignore une forme invalide', () => {
    expect(lireEvenement({ type: 'correspondance', correspondance: 'COR-1' })).toEqual({ type: 'correspondance', correspondance: 'COR-1' })
    expect(lireEvenement({ type: 'correspondance' })).toBeUndefined()
    const lire = creerAnalyseurSse()
    expect(lire('event: correspondance\ndata: {"type":"correspondance","correspondance":"COR-2"}\n\n')).toEqual([{ type: 'correspondance', correspondance: 'COR-2' }])
  })
})
