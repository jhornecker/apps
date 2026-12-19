import { defineConfig, devices } from '@playwright/test'
import { ETAT_SESSION, URL_FRONT } from './outillage/environnement.ts'

/**
 * Filet de non-régression Playwright (TECH-E03-P01a). Un fichier par parcours métier, jeu de données rechargé avant chaque fichier
 * (`rechargerJeu` dans `test.beforeAll`) : les fichiers partagent une seule API, donc un seul processus de test (`workers: 1`).
 * Chromium seul. Aucun nouvel essai : un parcours du filet passe du premier coup, ou il est rouge.
 */
/** Sorties (rapport HTML, traces, captures) : `CADRE_E2E_SORTIE` pour séparer deux bancs lancés en même temps. */
const SORTIE = process.env['CADRE_E2E_SORTIE'] ?? '.'

export default defineConfig({
  testDir: './parcours',
  globalSetup: './outillage/pile.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env['CI'],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: `${SORTIE}/rapport` }]],
  outputDir: `${SORTIE}/resultats`,
  use: {
    baseURL: URL_FRONT,
    storageState: ETAT_SESSION,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
