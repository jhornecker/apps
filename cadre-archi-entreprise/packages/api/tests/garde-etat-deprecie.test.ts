// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// UX-E42-F06 (LLD depreciation § 9.5) : « déprécié » est le statut de l'enjeu. Toute lecture de l'état passe par `estActif` ou `estResultatActif` ;
// `depreciation` n'est plus qu'une donnée de l'état. Aucune comparaison de `depreciation` à `null` hors du schéma, de l'adaptateur fichiers et de la migration.
const packages = fileURLToPath(new URL('../../', import.meta.url))
const fichiers = (d: string): string[] => readdirSync(d).flatMap((n) => {
  if (n === 'node_modules' || n === '.nuxt' || n === '.output' || n === 'dist') return []
  const c = join(d, n)
  return statSync(c).isDirectory() ? fichiers(c) : /\.(vue|ts)$/.test(n) ? [c] : []
})
const racines = ['domaine/src', 'application/src', 'api/src', 'adaptateurs', 'maquette/src', 'front/app']
const sources = racines.flatMap((r) => fichiers(join(packages, r))).filter((f) => !f.includes(`${'/'}tests${'/'}`))
const PERMIS = new Set(['domaine/src/objets/enjeu.ts', 'adaptateurs/fichiers/src/format.ts', 'adaptateurs/fichiers/src/migration.ts'])
const TEST_ETAT = /depreciation\??\s*[!=]==?\s*null|null\s*[!=]==?\s*\S*depreciation\b/

describe('garde : l\'état « déprécié » se lit par le statut (UX-E42-F06)', () => {
  it('aucune comparaison de `depreciation` à null hors du schéma, de l\'adaptateur fichiers et de la migration', () => {
    const fautifs = sources
      .map((f) => relative(packages, f))
      .filter((f) => !PERMIS.has(f))
      .filter((f) => TEST_ETAT.test(readFileSync(join(packages, f), 'utf8')))
    expect(fautifs).toEqual([])
  })
  it('le motif de la garde attrape bien les formes interdites', () => {
    for (const t of ['e.depreciation === null', 'e.depreciation !== null', 'x.depreciation == null', 'r?.depreciation === null']) expect(TEST_ETAT.test(t), t).toBe(true)
    expect(TEST_ETAT.test('estActif(e)')).toBe(false)
  })
})
