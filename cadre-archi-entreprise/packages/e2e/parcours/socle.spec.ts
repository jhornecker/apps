import { expect, test } from '../outillage/test.ts'

// Socle du banc : session d'essai posée par le BFF (aucun IdP), API vérifiant le jeton d'essai, jeu de référence chargé.
test('la session d\'essai ouvre Cadre en Architecte sur le jeu fictif', async ({ page }) => {
  await page.goto('/initiatives?vue=liste')
  await expect(page.getByRole('heading', { name: 'Initiatives', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /Compte de Essai architecte/ })).toBeVisible()
  await expect(page.getByText('INI-001').first()).toBeVisible()
})

test('sans session, la page de connexion de l\'IdP n\'est jamais atteinte par le banc', async ({ browser }) => {
  const contexte = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const r = await contexte.request.get('/api/initiatives', { maxRedirects: 0 })
  expect(r.status()).toBe(401)
  await contexte.close()
})
