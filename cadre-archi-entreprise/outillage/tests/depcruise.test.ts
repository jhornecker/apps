import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { cruise, type IConfiguration, type ICruiseResult, type IViolation } from 'dependency-cruiser'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const configuration = require('../../.dependency-cruiser.cjs') as IConfiguration
const baseDir = fileURLToPath(new URL('./fixtures/depcruise', import.meta.url))

const violations = async (): Promise<IViolation[]> => {
  const resultat = await cruise(['packages'], {
    baseDir,
    ruleSet: { forbidden: configuration.forbidden ?? [] },
    validate: true,
    tsPreCompilationDeps: true,
  })
  return (resultat.output as ICruiseResult).summary.violations
}

const regles = (liste: IViolation[]) => liste.map((v) => `${v.rule.name} : ${v.from} → ${v.to}`).sort()

describe('règles de dépendances hexagonales', () => {
  it('échouent sur chaque import interdit, et seulement sur eux', async () => {
    expect(regles(await violations())).toEqual([
      'adaptateurs-isoles : packages/adaptateurs/fichiers/src/index.ts → packages/adaptateurs/sqlite/src/index.ts',
      'adaptateurs-isoles : packages/adaptateurs/sqlite/src/vers-mcp.ts → packages/mcp/src/index.ts',
      'application-sans-infra : packages/application/src/vers-mcp.ts → packages/mcp/src/index.ts',
      'application-sans-node : packages/application/src/index.ts → fs',
      'domaine-pur : packages/domaine/src/externe.ts → node_modules/paquet-externe/index.js',
      'domaine-pur : packages/domaine/src/index.ts → packages/adaptateurs/fichiers/src/index.ts',
      'front-sans-domaine : packages/front/composables/useFuite.ts → @cadre/domaine',
      'front-sans-domaine : packages/front/composables/useFuite.ts → packages/domaine/src/valeur.ts',
      'mcp-sans-front : packages/mcp/src/index.ts → packages/front/composables/useFuite.ts',
      'module-introuvable : packages/front/composables/useFuite.ts → @cadre/domaine',
    ])
  })
})
