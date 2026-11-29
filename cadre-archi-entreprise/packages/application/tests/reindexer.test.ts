import { describe, expect, it } from 'vitest'
import { DepotObjetsMemoire, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, reindexer } from '../src/index.ts'
import { enjeu, gap } from '../src/contrats/index.ts'

describe('Reindexer', () => {
  it('reconstruit l\'index depuis le dépôt et remplace son contenu', async () => {
    const depot = new DepotObjetsMemoire(new HorlogeFixe())
    const index = new IndexMemoire()
    await depot.ecrire(gap(), 'a.durand')
    await depot.ecrire(enjeu(), 'a.durand')
    await index.indexer(gap('Fantôme absent du dépôt'))
    const r = await reindexer({ depot, index, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte'), journal: new JournalAccesMemoire() })()
    expect(r).toEqual({ ok: true, valeur: { objets: 2 } })
    expect((await index.lister('gap'))[0]?.titre).toBe(gap().titre)
    expect(await index.liensEntrants(enjeu().id)).toHaveLength(1)
  })
})
