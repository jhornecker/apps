import { CODES_PROBLEME, DECISIONS_ARBITRAGE, SEUIL_PROBLEMES_CHAT } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { OUTILS_MASSE_SOURCE, preparerMasseSource } from '../src/chat/outils-masse-source.ts'
import { LIMITES_CHAT } from '../src/chat/limites.ts'
import { EntreeColonnesSource, EntreePreparerMasseSource, ReponseQuestion, SortieColonnesSource } from '../src/chat/tableau/schemas.ts'
import { TEXTES_ARBITRAGE_FR } from '../src/chat/tableau/textes-arbitrage.ts'
import { PERMISSIONS } from '../src/securite/permissions.ts'

/** Contrat de L5 (UX-E13-L5) : seuils, schémas, matrice des droits et textes du fichier. Les corps (outil, use case) sont écrits par dev-back. */
describe('masse depuis une source : contrat', () => {
  it('le seuil du chat est celui du domaine', () => {
    expect(LIMITES_CHAT.problemesChat).toBe(SEUIL_PROBLEMES_CHAT)
  })

  it('l’outil est proposé aux rôles qui peuvent proposer une masse, pas au lecteur', () => {
    expect(OUTILS_MASSE_SOURCE.map((o) => o.nom)).toEqual(['preparer_masse_source'])
    expect(PERMISSIONS.preparerMasseSource).toEqual(PERMISSIONS.proposerMasse)
    expect(PERMISSIONS.preparerMasseSource).not.toContain('lecteur')
  })

  it('le bouchon de l’outil ne fait rien d’autre que refuser', async () => {
    const sortie = await preparerMasseSource.executer({} as never, {})
    expect(sortie.erreur).toBe(true)
    expect(sortie.contenu).toContain('non_implemente')
  })

  it('l’entrée de l’outil désigne la source, ne la porte pas', () => {
    expect(EntreePreparerMasseSource.safeParse({ source: { genre: 'texte_colle' } }).success).toBe(true)
    expect(EntreePreparerMasseSource.safeParse({ source: { genre: 'document', fichier: 'F1' }, lecture: 'TAB-1' }).success).toBe(true)
    expect(EntreePreparerMasseSource.safeParse({ source: { genre: 'qualification' } }).success).toBe(false)
    expect(EntreePreparerMasseSource.safeParse({ source: { genre: 'texte_colle' }, texte: 'a;b' }).success).toBe(false)
  })

  it('le modèle d’analyse ne reçoit aucune cellule : un profil ne porte que des nombres et des genres', () => {
    const colonne = { rang: 1, entete: 'Coût', genre: 'entier', remplies: 10, distinctes: 8, motif: null, chiffresMedian: 5, longueurMediane: 5 }
    expect(EntreeColonnesSource.safeParse({ type: 'initiative', colonnes: [colonne], champsPermis: ['coutBuild'] }).success).toBe(true)
    expect(EntreeColonnesSource.safeParse({ type: null, colonnes: [{ ...colonne, cellules: ['12'] }], champsPermis: [] }).success).toBe(false)
    expect(EntreeColonnesSource.safeParse({ type: null, colonnes: [{ ...colonne, sensible: true }], champsPermis: [] }).success).toBe(false)
  })

  it('la sortie du modèle est rejetée entière si elle porte autre chose qu’un rôle', () => {
    expect(SortieColonnesSource.safeParse({ colonnes: [{ rang: 1, role: 'champ', champ: 'coutBuild' }] }).success).toBe(true)
    expect(SortieColonnesSource.safeParse({ colonnes: [{ rang: 1, role: 'champ', champ: 'x', etat: 'sure' }] }).success).toBe(false)
  })

  it('la réponse à une question est une clé du code', () => {
    expect(ReponseQuestion.safeParse({ lecture: 'TAB-1', question: 'QST-2', choix: 'milliers_euros' }).success).toBe(true)
    expect(ReponseQuestion.safeParse({ lecture: 'TAB-1', question: 'QST-2', choix: 'un texte libre du modèle' }).success).toBe(false)
  })

  it('le fichier d’arbitrage a un texte pour chaque problème et chaque décision', () => {
    for (const c of CODES_PROBLEME) expect(TEXTES_ARBITRAGE_FR.problemes[c].length).toBeGreaterThan(10)
    for (const d of DECISIONS_ARBITRAGE) expect(TEXTES_ARBITRAGE_FR.decisions[d]).not.toBe('')
  })
})
