import { defineConfig } from 'vitest/config'

/** Les prompts (`.md`) sont importés comme texte, comme le fait esbuild (`--loader:.md=text`) dans l'image de l'API. */
const markdownEnTexte = { name: 'markdown-en-texte', transform: (code: string, id: string) => (id.endsWith('.md') ? { code: `export default ${JSON.stringify(code)}`, map: null } : undefined) }

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      'packages/front/vitest.config.ts',
      { plugins: [markdownEnTexte], test: { name: 'packages', include: ['packages/**/tests/**/*.test.ts'], exclude: ['packages/front/**', '**/node_modules/**'], environment: 'node' } },
      { test: { name: 'outillage', include: ['outillage/tests/**/*.test.ts'], environment: 'node', testTimeout: 30000 } },
    ],
  },
})
