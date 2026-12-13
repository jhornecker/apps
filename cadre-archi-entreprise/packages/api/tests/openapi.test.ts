import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { catalogueDuCode } from '../src/catalogue-serveur.ts'
import { genererChemins, genererCheminsFront, genererDroits, genererOpenApi } from '../src/openapi.ts'

const lire = (nom: string): string => readFileSync(new URL(`../../../docs/api/${nom}`, import.meta.url), 'utf8')

describe('OpenAPI généré depuis le code (UX-E18-F03)', () => {
  it('le document versionné correspond au code (relancer `pnpm catalogue:api` sinon)', async () => {
    const catalogue = await catalogueDuCode()
    expect(`${JSON.stringify(genererOpenApi(catalogue), null, 2)}\n`).toBe(lire('openapi.json'))
  })

  it("l'annexe des droits versionnée correspond au code", async () => {
    const catalogue = await catalogueDuCode()
    expect(genererDroits(catalogue)).toBe(lire('droits.md'))
  })

  it('la table des chemins et celle du front correspondent au code', async () => {
    const catalogue = await catalogueDuCode()
    expect(genererChemins(catalogue)).toBe(lire('chemins.md'))
    expect(genererCheminsFront(catalogue)).toBe(readFileSync(new URL('../../front/app/api/genere/chemins-commandes.ts', import.meta.url), 'utf8'))
  })

  it('chaque opération a un operationId unique', async () => {
    const doc = genererOpenApi(await catalogueDuCode()) as { paths: Record<string, Record<string, { operationId: string }>> }
    const ids = Object.values(doc.paths).flatMap((p) => Object.values(p).map((o) => o.operationId))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
