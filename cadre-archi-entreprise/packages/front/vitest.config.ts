import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineProject } from 'vitest/config'

export default defineProject({
  plugins: [vue()],
  resolve: { alias: { '~': fileURLToPath(new URL('./', import.meta.url)), '#porte': fileURLToPath(new URL('./utils/porte-reelle.ts', import.meta.url)) } },
  test: { name: 'front', environment: 'happy-dom', include: ['tests/**/*.test.ts'], setupFiles: ['./tests/setup.ts'] },
})
