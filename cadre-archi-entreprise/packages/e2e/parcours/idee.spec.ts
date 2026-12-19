import { expect, test } from '../outillage/test.ts'

// Idées (passe Haiku du 18/12, scénario idée) : déposer, soutenir, commenter, incorporer à une initiative qui garde le lien avec l'idée.
// Le jeu de référence n'a aucune idée : la première déposée reçoit IDE-001 ; l'initiative créée suit INI-010 (INI-011).
test.describe.serial('idées', () => {
  test('dépose une idée avec un enjeu visé', async ({ page }) => {
    await page.goto('/idees')
    await page.getByRole('link', { name: '+ Déposer une idée' }).click()
    await expect(page.getByRole('heading', { name: 'Déposer une idée', level: 2 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Déposer l\'idée' })).toBeDisabled()
    await page.getByLabel('Titre de l\'idée').fill('E2E Bornes de retrait en agence')
    await page.getByLabel('Description').fill('Des casiers pour retirer les commandes hors horaires.')
    await page.getByRole('button', { name: 'Fiabiliser la chaîne commande-livraison' }).click()
    await page.getByRole('button', { name: 'Déposer l\'idée' }).click()
    await expect(page).toHaveURL(/\/idees\/IDE-001$/)
    await expect(page.getByRole('heading', { name: 'E2E Bornes de retrait en agence', level: 2 })).toBeVisible()
    await expect(page.getByText('À l\'étude')).toBeVisible()
    await expect(page.getByText('Des casiers pour retirer les commandes hors horaires.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'O1.1' })).toBeVisible()
    await page.goto('/idees')
    await expect(page.getByRole('tab', { name: 'Toutes les idées (1)' })).toBeVisible()
  })

  test('soutient l\'idée', async ({ page }) => {
    await page.goto('/idees/IDE-001')
    await expect(page.getByText('0 soutiens')).toBeVisible()
    await page.getByRole('button', { name: 'Soutenir cette idée' }).click()
    await expect(page.getByRole('button', { name: 'Retirer mon soutien' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('1 soutien', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText('1 soutien', { exact: true })).toBeVisible()
    await page.goto('/idees')
    await expect(page.getByRole('tab', { name: 'Mes coups de cœur (1)' })).toBeVisible()
  })

  test('commente l\'idée', async ({ page }) => {
    await page.goto('/idees/IDE-001')
    await expect(page.getByRole('button', { name: 'Commenter' })).toBeDisabled()
    await page.getByLabel('Votre commentaire').fill('À rapprocher du portail distributeurs.')
    await page.getByRole('button', { name: 'Commenter' }).click()
    await expect(page.getByRole('heading', { name: 'Commentaires (1)' })).toBeVisible()
    await expect(page.getByText('À rapprocher du portail distributeurs.')).toBeVisible()
    await page.reload()
    await expect(page.getByText('À rapprocher du portail distributeurs.')).toBeVisible()
  })

  test('incorpore l\'idée : une initiative en qualification, issue de l\'idée', async ({ page }) => {
    await page.goto('/idees/IDE-001')
    await page.getByRole('button', { name: 'Incorporer : en faire une initiative' }).click()
    const dialogue = page.getByRole('dialog', { name: 'Incorporer l\'idée dans les initiatives' })
    await expect(dialogue.getByLabel('Titre de l\'initiative')).toHaveValue('E2E Bornes de retrait en agence')
    await expect(dialogue.getByText('Les 1 votes et les 1 commentaires restent consultables')).toBeVisible()
    await dialogue.getByLabel('Portefeuille').selectOption({ label: 'Digital' })
    await dialogue.getByLabel('Catégorie').selectOption({ label: 'Évolution' })
    await dialogue.getByRole('button', { name: 'Incorporer' }).click()

    await expect(page).toHaveURL(/\/fiches\/INI-011$/)
    await expect(page.getByRole('heading', { name: 'E2E Bornes de retrait en agence', level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Changer le statut : En qualification' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Modifier la valeur — Portefeuille : Digital' }).first()).toBeVisible()
    await expect(page.getByText('Issue de l\'idée')).toBeVisible()
    await page.getByRole('link', { name: 'IDE-001' }).click()

    // Depuis l'idée : elle est incorporée, cite l'initiative, et ses votes et commentaires sont fermés.
    await expect(page).toHaveURL(/\/idees\/IDE-001$/)
    await expect(page.getByText('Incorporée', { exact: true })).toBeVisible()
    await expect(page.getByText(/devenue l'initiative INI-011/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ouvrir l\'initiative' })).toHaveAttribute('href', '/fiches/INI-011')
    await expect(page.getByText('Les commentaires sont fermés : l\'idée n\'est plus à l\'étude.')).toBeVisible()
    await page.goto('/idees')
    await page.getByRole('tab', { name: /Toutes les idées/ }).click()
    await page.getByRole('radio', { name: 'Incorporées' }).click()
    await expect(page.getByText('E2E Bornes de retrait en agence')).toBeVisible()
  })
})
