import { beforeEach, describe, expect, it } from 'vitest'
import { Objet } from '@cadre/domaine'
import type { Index } from '../ports/index-objets.ts'
import { enjeu, gap, initiativeAvecLots, initiativeRiche } from './objets-test.ts'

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

    describe('lots d\'initiative (L4-E01-F02)', () => {
      it('relit à l\'identique une initiative avec portefeuille, origine et lots', async () => {
        await index.indexer(initiativeAvecLots())
        expect(await index.lire('INI-009' as never)).toEqual(initiativeAvecLots())
      })

      it('indexe chaque lot (parent = initiative) avec ses liens, triés par numéro', async () => {
        await index.indexer(initiativeAvecLots({ compteurLots: 10, lots: [
          { id: 'INI-009-L10', titre: 'Dixième', statut: 'a_planifier' }, { id: 'INI-009-L2', titre: 'Deuxième', statut: 'livre' }, { id: 'INI-009-L1', titre: 'Premier', statut: 'en_cours', liens: [{ type: 'touche', cible: 'APP-003', nature: 'modifie' }] },
        ] }))
        expect((await index.lots()).map((l) => l.id)).toEqual(['INI-009-L1', 'INI-009-L2', 'INI-009-L10'])
        expect(await index.lots({ initiative: 'INI-009' as never })).toHaveLength(3)
        expect(await index.lots({ initiative: 'INI-010' as never })).toEqual([])
        expect((await index.lots({ statut: 'livre' }))).toEqual([{ id: 'INI-009-L2', parent: 'INI-009', titre: 'Deuxième', statut: 'livre' }])
        expect(await index.liensSortantsLot('INI-009-L1' as never)).toEqual([{ type: 'touche', cible: 'APP-003', nature: 'modifie' }])
        expect((await index.lireLot('INI-009-L2' as never))?.titre).toBe('Deuxième')
        expect(await index.lireLot('INI-009-L9' as never)).toBeUndefined()
        expect(await index.liensSortantsLot('INI-009-L9' as never)).toEqual([])
      })

      it('réindexer l\'initiative remplace ses lots et leurs liens', async () => {
        await index.indexer(initiativeAvecLots())
        await index.indexer(initiativeAvecLots({ lots: [{ id: 'INI-009-L2', titre: 'Seul', statut: 'planifie' }] }))
        expect((await index.lots()).map((l) => l.id)).toEqual(['INI-009-L2'])
        expect(await index.liensSortantsLot('INI-009-L1' as never)).toEqual([])
        expect(await index.liensSortantsLot('INI-009-L2' as never)).toEqual([])
      })

      it('retirer ou reconstruire sans l\'initiative retire ses lots', async () => {
        await index.indexer(initiativeAvecLots())
        await index.retirer('INI-009' as never)
        expect(await index.lots()).toEqual([])
        await index.indexer(initiativeAvecLots())
        await index.reconstruire([enjeu()])
        expect(await index.lots()).toEqual([])
        expect(await index.lireLot('INI-009-L1' as never)).toBeUndefined()
      })

      it('un lot n\'apparaît ni dans les liens entrants, ni dans la recherche, ni dans les listes par type', async () => {
        await index.indexer(initiativeAvecLots())
        expect(await index.liensEntrants('APP-003' as never)).toEqual([])
        expect(await index.liensEntrants('INI-009' as never)).toEqual([])
        expect(await index.rechercher('prévoyance')).toEqual([])
        expect((await index.lister('initiative')).map((r) => r.id)).toEqual(['INI-009'])
      })
    })

    describe('dépendances entrantes (L4-E02-F01)', () => {
      const avecDependances = () =>
        initiativeAvecLots({
          liens: [{ type: 'depend_de', cible: 'DEC-004', nature: 'fin_debut', criticite: 'souhaitable' }],
          lots: [
            { id: 'INI-009-L1', titre: 'Premier', statut: 'en_cours', liens: [{ type: 'depend_de', cible: 'INI-041', nature: 'livrable', criticite: 'bloquante', livrableAttendu: 'API', justification: 'Lecture des factures' }] },
            { id: 'INI-009-L2', titre: 'Second', statut: 'a_planifier', liens: [{ type: 'depend_de', cible: 'INI-009-L1' }, { type: 'depend_de', cible: 'INI-041' }] },
          ],
        })

      it('donne, pour un lot, une initiative ou une décision, les sources qui en dépendent (lots et initiatives), triées', async () => {
        await index.indexer(avecDependances())
        expect((await index.dependancesEntrantes('INI-041' as never)).map((d) => [d.source, d.initiative])).toEqual([['INI-009-L1', 'INI-009'], ['INI-009-L2', 'INI-009']])
        expect(await index.dependancesEntrantes('INI-009-L1' as never)).toMatchObject([{ source: 'INI-009-L2', initiative: 'INI-009', lien: { nature: 'fin_debut', criticite: 'bloquante' } }])
        expect(await index.dependancesEntrantes('DEC-004' as never)).toMatchObject([{ source: 'INI-009', initiative: 'INI-009', lien: { criticite: 'souhaitable' } }])
        expect(await index.dependancesEntrantes('INI-099' as never)).toEqual([])
      })

      it('rend les attributs du lien', async () => {
        await index.indexer(avecDependances())
        const [premiere] = await index.dependancesEntrantes('INI-041' as never)
        expect(premiere?.lien).toEqual({ type: 'depend_de', cible: 'INI-041', nature: 'livrable', criticite: 'bloquante', livrableAttendu: 'API', justification: 'Lecture des factures', aConfirmer: false, assumee: null })
      })

      it('réindexer l\'initiative remplace ses dépendances ; la retirer les retire', async () => {
        await index.indexer(avecDependances())
        await index.indexer(initiativeAvecLots())
        expect(await index.dependancesEntrantes('INI-041' as never)).toEqual([])
        await index.indexer(avecDependances())
        await index.retirer('INI-009' as never)
        expect(await index.dependancesEntrantes('INI-041' as never)).toEqual([])
      })

      it('l\'initiative est visible dans les liens entrants d\'une initiative cible, jamais un lot', async () => {
        await index.indexer(avecDependances())
        await index.indexer(Objet.parse({ ...initiativeRiche(), id: 'INI-041', titre: 'Cible', liens: [] }))
        expect(await index.liensEntrants('INI-041' as never)).toEqual([])
        await index.indexer(Objet.parse({ ...avecDependances(), liens: [{ type: 'depend_de', cible: 'INI-041' }] }))
        expect((await index.liensEntrants('INI-041' as never)).map((e) => [e.source, e.lien.type])).toEqual([['INI-009', 'depend_de']])
      })
    })

    it('indexe le lien adherence (L4-E03) : lien sortant de l\'initiative de plus petit ID, entrant de l\'autre, attributs rendus', async () => {
      const adherence = { type: 'adherence', cible: 'INI-041', qualification: 'conflit', signaux: ['meme_application'], score: 7, qualifiePar: 'a.durand', date: '2026-12-02', decision: null }
      await index.indexer(Objet.parse({ ...initiativeRiche(), id: 'INI-041', titre: 'Cible', liens: [] }))
      await index.indexer(Objet.parse({ ...initiativeRiche(), id: 'INI-009', liens: [adherence] }))
      expect((await index.liensEntrants('INI-041' as never)).map((e) => [e.source, e.lien.type])).toEqual([['INI-009', 'adherence']])
      expect((await index.liensEntrants('INI-041' as never))[0]?.lien).toEqual(adherence)
      expect(await index.dependancesEntrantes('INI-041' as never)).toEqual([])
    })

    it('reconstruit entièrement : l\'ancien contenu disparaît', async () => {
      await index.reconstruire([enjeu()])
      expect(await index.lister('gap')).toEqual([])
      expect(await index.lister('enjeu')).toHaveLength(1)
    })
  })
}
