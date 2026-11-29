import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { contratIndex, enjeu, gap } from '@cadre/application/contrats'
import { Objet, ObjetId } from '@cadre/domaine'
import { EXEMPLES } from '../../../domaine/tests/fixtures/exemples.ts'
import { IndexSqlite } from '../src/index.ts'

contratIndex('sqlite', async () => {
  const index = new IndexSqlite({ base: ':memory:' })
  return { index, nettoyer: async () => index.fermer() }
})

describe('IndexSqlite', () => {
  it('conserve les attributs des liens (aller-retour des huit exemples)', async () => {
    const index = new IndexSqlite({ base: ':memory:' })
    const objets = Object.values(EXEMPLES).map((e) => Objet.parse(e))
    await index.reconstruire(objets)
    for (const o of objets) expect(await index.liensSortants(o.id)).toEqual(o.liens)
    const entrants = await index.liensEntrants(ObjetId.parse('INI-009'))
    expect(entrants.find((e) => e.source === 'ADR-034')?.lien).toMatchObject({ type: 'decide_pour', bloquant: true, requisAvant: 'REV-2026-12' })
    index.fermer()
  })

  it('utilise l\'index objets_type_statut', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'idx-'))
    const index = new IndexSqlite({ base: join(dir, 'index.db') })
    await index.indexer(gap())
    index.fermer()
    const db = new Database(join(dir, 'index.db'), { readonly: true })
    const plan = db.prepare("EXPLAIN QUERY PLAN SELECT id FROM objets WHERE type = 'gap' AND statut = 'ouvert'").all() as Array<{ detail: string }>
    expect(plan.map((p) => p.detail).join(' ')).toContain('objets_type_statut')
    const colonne = (db.prepare("SELECT hidden FROM pragma_table_xinfo('objets') WHERE name = 'statut'").get() as { hidden: number }).hidden
    expect(colonne).toBe(2)
    db.close()
    await rm(dir, { recursive: true, force: true })
  })

  it('ne laisse passer aucune syntaxe FTS', async () => {
    const index = new IndexSqlite({ base: ':memory:' })
    await index.indexer(enjeu())
    for (const q of ['"', 'NEAR(', 'titre:distribution', '* OR 1', "'; DROP TABLE objets;--"]) {
      await expect(index.rechercher(q)).resolves.toBeDefined()
    }
    expect(await index.rechercher('   ')).toEqual([])
    expect(await index.lister('enjeu')).toHaveLength(1)
    index.fermer()
  })

  it('recrée un schéma de version différente', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'idx-'))
    const base = join(dir, 'index.db')
    const db = new Database(base)
    db.exec('CREATE TABLE objets (x TEXT); PRAGMA user_version = 99;')
    db.close()
    const index = new IndexSqlite({ base })
    await index.indexer(gap())
    expect(await index.lister('gap')).toHaveLength(1)
    index.fermer()
    await rm(dir, { recursive: true, force: true })
  })

  it('reconstruit 1 000 objets en moins de 2 s', async () => {
    const objets = Array.from({ length: 1000 }, (_, i) =>
      Objet.parse({ ...gap(`Gap numéro ${i}`), id: `G-${String(i + 1).padStart(4, '0')}` }),
    )
    const index = new IndexSqlite({ base: ':memory:' })
    const debut = performance.now()
    await index.reconstruire(objets)
    const duree = performance.now() - debut
    expect(duree).toBeLessThan(2000)
    expect(await index.lister('gap')).toHaveLength(1000)
    index.fermer()
  })
})
