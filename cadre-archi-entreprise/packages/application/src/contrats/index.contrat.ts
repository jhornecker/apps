import { beforeEach, describe, expect, it } from 'vitest'
import { Objet } from '@cadre/domaine'
import type { Index } from '../ports/index-objets.ts'
import { enjeu, gap, initiativeRiche } from './objets-test.ts'

export type FabriqueIndex = () => Promise<{ index: Index; nettoyer?: () => Promise<void> }>

/** Suite de contrat de `Index` : chaque adaptateur la passe telle quelle. */
export const contratIndex = (nom: string, creer: FabriqueIndex): void => {
  describe(`contrat Index · ${nom}`, () => {
    let index: Index

    beforeEach(async () => {
      const f = await creer()
      index = f.index
      await index.indexer(enjeu())
      await index.indexer(gap())
      return async () => f.nettoyer?.()
    })

    it('relit un objet complet (en-tête, liens, corps) ou rien', async () => {
      expect(await index.lire(gap().id)).toEqual(gap())
      expect(await index.lire(enjeu().id)).toEqual(enjeu())
      expect(await index.lire('G-99' as never)).toBeUndefined()
    })

    it('relit à l\'identique une initiative riche (liens à attributs, commentaires, pièces jointes, corps multiligne)', async () => {
      await index.indexer(initiativeRiche())
      expect(await index.lire(initiativeRiche().id)).toEqual(initiativeRiche())
      // Réindexer un objet ne mélange pas son corps avec celui d'un autre.
      await index.indexer(gap('Autre titre', 'Autre corps'))
      expect((await index.lire(initiativeRiche().id))?.corps).toBe(initiativeRiche().corps)
      expect((await index.lire(gap().id))?.corps).toBe('Autre corps')
    })

    it('donne les liens sortants d\'un objet', async () => {
      expect(await index.liensSortants(gap().id)).toEqual([{ type: 'sert', cible: 'ENJ-02', couverture: null }])
      expect(await index.liensSortants(enjeu().id)).toEqual([])
    })

    it('donne les liens entrants, déduits des sources', async () => {
      const entrants = await index.liensEntrants(enjeu().id)
      expect(entrants).toEqual([{ source: 'G-03', sourceType: 'gap', lien: { type: 'sert', cible: 'ENJ-02', couverture: null } }])
    })

    it('liste par type, avec filtre de statut', async () => {
      expect(await index.lister('gap')).toEqual([{ id: 'G-03', type: 'gap', titre: gap().titre, statut: 'ouvert' }])
      expect(await index.lister('gap', { statut: 'ouvert' })).toHaveLength(1)
      expect(await index.lister('gap', { statut: 'clos' })).toEqual([])
    })

    it('retire un objet et ses liens', async () => {
      await index.retirer(gap().id)
      expect(await index.lister('gap')).toEqual([])
      expect(await index.liensEntrants(enjeu().id)).toEqual([])
    })

    it('réindexer un objet remplace ses liens', async () => {
      await index.indexer(Objet.parse({ ...gap(), liens: [] }))
      expect(await index.liensEntrants(enjeu().id)).toEqual([])
    })

    it('recherche sur l\'ID, le titre et le corps', async () => {
      expect((await index.rechercher('distribution')).map((r) => r.id)).toEqual(['ENJ-02'])
      expect((await index.rechercher('ressaisis')).map((r) => r.id)).toEqual(['G-03'])
      expect(await index.rechercher('introuvable')).toEqual([])
    })

    it('reconstruit entièrement : l\'ancien contenu disparaît', async () => {
      await index.reconstruire([enjeu()])
      expect(await index.lister('gap')).toEqual([])
      expect(await index.lister('enjeu')).toHaveLength(1)
    })
  })
}
