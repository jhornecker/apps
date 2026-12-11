import { defineConfig } from 'vitest/config'

// Projet autonome, hors du workspace pnpm de l'application.
export default defineConfig({
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
