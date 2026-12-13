import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineProject } from 'vitest/config'

export default defineProject({
  plugins: [vue()],
  // Les tests jouent la construction maquette : la vue « ordre de construction » (réservée à la maquette) y existe.
  define: { __MAQUETTE__: 'true' },
  resolve: { alias: { '~': fileURLToPath(new URL('./app/', import.meta.url)), '#porte': fileURLToPath(new URL('./app/utils/porte-reelle.ts', import.meta.url)) } },
  test: { name: 'front', environment: 'happy-dom', include: ['tests/**/*.test.ts'], setupFiles: ['./tests/setup.ts'] },
})
