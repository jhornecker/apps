import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      'packages/front/vitest.config.ts',
      { test: { name: 'packages', include: ['packages/**/tests/**/*.test.ts'], exclude: ['packages/front/**', '**/node_modules/**'], environment: 'node' } },
      { test: { name: 'outillage', include: ['outillage/tests/**/*.test.ts'], environment: 'node', testTimeout: 30000 } },
    ],
  },
})
