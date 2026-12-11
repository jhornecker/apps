import { defineConfig } from 'vitest/config'

// Configuration propre au spawner : projet autonome, hors du workspace (évite la config racine de l'application).
export default defineConfig({
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
