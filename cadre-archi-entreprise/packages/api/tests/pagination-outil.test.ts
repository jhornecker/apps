import { describe, expect, it } from 'vitest'
import { listePrincipale, paginerReponse } from '../src/pagination-outil.ts'
import { LIMITES_CHAT } from '@cadre/application'

// Rejeu du 14 décembre : la grille d'arbitrage sortait tronquée. Données fictives.
const ligne = (n: number) => ({ initiative: `INI-${String(n).padStart(3, '0')}`, titre: `Initiative ${String(n)} ${'x'.repeat(120)}`, choixRetention: [{ statut: 'retenue' }, { statut: 'non_retenue' }, { statut: 'planifiee' }] })
const grille = (nbPortefeuilles: number, parPortefeuille: number) => ({
  campagne: 'EXE-2027-annuelle', trimestres: ['2027-T1', '2027-T2'],
  blocs: Array.from({ length: nbPortefeuilles }, (_, p) => ({ portefeuille: `p${String(p)}`, retenu: 1, groupes: [{ groupe: 'retenues', lignes: Array.from({ length: parPortefeuille }, (_x, i) => ligne(p * 100 + i)) }, { groupe: 'autres', lignes: [] }] })),
  sansBudget: [{ id: 'INI-900', titre: 'Sans budget' }],
})

describe('pagination du résultat d\'appeler_operation', () => {
  it('la liste principale est le tableau d\'objets le plus profond qui porte l\'essentiel : les lignes, pas les blocs ni les petites listes', () => {
    expect(listePrincipale(grille(3, 20))).toEqual({ chemin: 'blocs.groupes.lignes', total: 60 })
    expect(listePrincipale([{ a: 1 }, { a: 2 }])).toEqual({ chemin: '', total: 2 })
    expect(listePrincipale({ a: 1, b: ['x', 'y'] })).toBeNull()
  })
  it('une réponse qui tient n\'est pas touchée', () => {
    const court = JSON.stringify(grille(1, 2))
    expect(paginerReponse(court, {})).toBe(court)
  })
  it('une grille trop longue sort en pages valides, jamais coupée, avec ce qui reste ; les pages se suivent sans trou ni doublon', () => {
    const corps = JSON.stringify(grille(4, 40))
    expect(corps.length).toBeGreaterThan(LIMITES_CHAT.resultatOutil)
    const ids: string[] = []
    let decalage = 0
    for (let tour = 0; tour < 50; tour++) {
      const texte = paginerReponse(corps, { decalage })
      expect(texte.length).toBeLessThanOrEqual(LIMITES_CHAT.resultatOutil)
      const page = JSON.parse(texte) as { pagination: { total: number; retournes: number; reste: number; suivant: number | null; decalage: number }; donnees: ReturnType<typeof grille> }
      expect(page.pagination).toMatchObject({ total: 160, decalage })
      expect(page.pagination.reste).toBe(160 - decalage - page.pagination.retournes)
      for (const b of page.donnees.blocs) for (const g of b.groupes) ids.push(...g.lignes.map((l) => l.initiative))
      // Le reste de la grille (en-têtes, sans budget) est rendu à chaque page.
      expect(page.donnees.sansBudget).toHaveLength(1)
      if (page.pagination.suivant === null) break
      decalage = page.pagination.suivant
    }
    expect(ids).toHaveLength(160)
    expect(new Set(ids).size).toBe(160)
  })
  it('limite et décalage demandés : cette page, réduite si elle ne tient pas', () => {
    const corps = JSON.stringify(grille(2, 10))
    const page = JSON.parse(paginerReponse(corps, { limite: 5, decalage: 3 })) as { pagination: { retournes: number; reste: number; suivant: number }; donnees: ReturnType<typeof grille> }
    expect(page.pagination).toMatchObject({ retournes: 5, reste: 12, suivant: 8 })
    expect(page.donnees.blocs[0]?.groupes[0]?.lignes.map((l) => l.initiative)).toEqual(['INI-003', 'INI-004', 'INI-005', 'INI-006', 'INI-007'])
    const enorme = JSON.parse(paginerReponse(JSON.stringify(grille(4, 40)), { limite: 200 })) as { pagination: { retournes: number } }
    expect(enorme.pagination.retournes).toBeLessThan(200)
  })
  it('une réponse longue sans liste ou illisible est plafonnée comme avant', () => {
    const texte = paginerReponse('x'.repeat((LIMITES_CHAT.resultatOutil + 8_000)), {})
    expect(texte.length).toBeLessThanOrEqual(LIMITES_CHAT.resultatOutil)
    expect(texte).toContain('tronqué')
  })
})
