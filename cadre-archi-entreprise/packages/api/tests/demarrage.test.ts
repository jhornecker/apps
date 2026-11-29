import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const racineApi = fileURLToPath(new URL('..', import.meta.url))

/**
 * Vitest sait importer un `.md` ; Node (donc `pnpm dev`, via tsx) non. Ce test lance un vrai processus Node avec la
 * configuration de `pnpm dev` : sans le chargeur de `.md`, l'API planterait à l'import des prompts de l'assistant.
 */
describe('démarrage sous Node (pnpm dev)', () => {
  const lancer = (...options: string[]) =>
    execFileSync(
      process.execPath,
      [...options, '--input-type=module', '-e', "const { chargerPrompt } = await import('../adaptateurs/assistant/src/prompts.ts'); console.log(chargerPrompt('fr', 'qualification').version)"],
      { cwd: racineApi, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000 },
    ).trim()

  it('les prompts `.md` se chargent avec le chargeur du script dev', () => {
    expect(lancer('--import', 'tsx', '--import', './dev/md-texte.mjs')).toMatch(/^\d+$/)
  })

  it('sans ce chargeur, l\'import échoue : le test détecte bien le défaut d\'origine', () => {
    expect(() => lancer('--import', 'tsx')).toThrow(/\.md/)
  })
})
