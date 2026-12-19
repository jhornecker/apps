import type { Page } from '@playwright/test'
import { expect, test } from '../outillage/test.ts'

// Conformité d'une application à l'architecture (passe Haiku du 18/12, H5, C1, N6) : le verdict d'une règle s'enregistre au clic ;
// « N/A » ouvre la fenêtre « Raison » (Valider grisé tant que la raison manque) ; Annuler n'écrit rien.
const ouvrirConformite = async (page: Page): Promise<void> => {
  await page.goto('/fiches/APP-001?onglet=adequation-technique')
  await expect(page.getByRole('heading', { name: 'Conformité à l\'architecture' })).toBeVisible()
}
const verdict = (page: Page, regle: string) => page.getByRole('group', { name: `Verdict de ${regle}` })

test.describe.serial('conformité d\'une application', () => {
  test('le verdict d\'une règle est enregistré au clic et tenu au rechargement', async ({ page }) => {
    await ouvrirConformite(page)
    const ligne = page.getByRole('row', { name: /REG-SEC-01/ })
    await expect(verdict(page, 'REG-SEC-01').getByRole('button', { name: 'Non conforme' })).toHaveAttribute('aria-pressed', 'false')
    await verdict(page, 'REG-SEC-01').getByRole('button', { name: 'Non conforme' }).click()
    await expect(ligne.getByRole('status')).toHaveText('enregistré')
    await expect(page.getByRole('row', { name: /Sécurité/ })).toContainText('1 sur 2')
    // Aucun bouton Enregistrer : le rechargement relit le verdict enregistré.
    await ouvrirConformite(page)
    await expect(verdict(page, 'REG-SEC-01').getByRole('button', { name: 'Non conforme' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('row', { name: /Sécurité/ })).toContainText('Non conforme')
  })

  test('« N/A » ouvre la fenêtre de raison : Valider grisé sans raison, Annuler n\'écrit rien', async ({ page }) => {
    await ouvrirConformite(page)
    await verdict(page, 'REG-SEC-02').getByRole('button', { name: 'N/A' }).click()
    const fenetre = page.getByRole('dialog', { name: 'Raison du « non applicable » · REG-SEC-02' })
    await expect(fenetre.getByLabel('Raison (obligatoire)')).toBeVisible()
    await expect(fenetre.getByRole('button', { name: 'Valider' })).toBeDisabled()
    await fenetre.getByLabel('Raison (obligatoire)').fill('Aucun accès utilisateur journalisé')
    await expect(fenetre.getByRole('button', { name: 'Valider' })).toBeEnabled()
    await fenetre.getByRole('button', { name: 'Annuler' }).click()
    await expect(fenetre).toBeHidden()
    await expect(verdict(page, 'REG-SEC-02').getByRole('button', { name: 'N/A' })).toHaveAttribute('aria-pressed', 'false')
    await ouvrirConformite(page)
    for (const choix of ['Conforme', 'Moyennement', 'Non conforme', 'N/A']) {
      await expect(verdict(page, 'REG-SEC-02').getByRole('button', { name: choix, exact: true })).toHaveAttribute('aria-pressed', 'false')
    }
    await expect(page.getByRole('row', { name: /Sécurité/ })).toContainText('1 sur 2')
  })

  test('« N/A » avec une raison est enregistré', async ({ page }) => {
    await ouvrirConformite(page)
    await verdict(page, 'REG-SEC-02').getByRole('button', { name: 'N/A' }).click()
    const fenetre = page.getByRole('dialog', { name: 'Raison du « non applicable » · REG-SEC-02' })
    await fenetre.getByLabel('Raison (obligatoire)').fill('Aucun accès utilisateur journalisé')
    await fenetre.getByRole('button', { name: 'Valider' }).click()
    await expect(fenetre).toBeHidden()
    const ligne = page.getByRole('row', { name: /REG-SEC-02/ })
    await expect(ligne.getByRole('status')).toHaveText('enregistré')
    await ouvrirConformite(page)
    await expect(verdict(page, 'REG-SEC-02').getByRole('button', { name: 'N/A' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('row', { name: /REG-SEC-02/ })).toContainText('Raison : Aucun accès utilisateur journalisé')
  })
})
