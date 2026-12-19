import { expect, test } from '../outillage/test.ts'

// Enjeux et résultats clés (passe Haiku du 18/12, H4 et C2) : un enjeu opérationnel créé sous un stratégique, un résultat clé saisi et un
// résultat clé calculé par Cadre, leur valeur lue ; dépréciation d'un stratégique en cascade puis rétablissement.
// Hors filet : la fiche d'un enjeu déprécié affichée « Validé » (constat n° 10, rapports-passe-2026-12-18-ko/synthese.md).
test.describe.serial('enjeux opérationnels et résultats clés', () => {
  test('crée un enjeu opérationnel sous un enjeu stratégique', async ({ page }) => {
    await page.goto('/enjeux')
    await expect(page.getByText('3 stratégiques · 9 opérationnels')).toBeVisible()
    await page.getByRole('button', { name: 'Ajouter un enjeu opérationnel sous Un SI modernisé et sobre' }).click()
    const dialogue = page.getByRole('dialog', { name: 'Nouvel enjeu opérationnel' })
    await expect(dialogue.getByText('Sous l\'enjeu stratégique Un SI modernisé et sobre')).toBeVisible()
    await expect(dialogue.getByRole('button', { name: 'Créer l\'enjeu' })).toBeDisabled()
    await dialogue.getByLabel('Intitulé de l\'enjeu').fill('E2E Réduire les incidents de production')
    await dialogue.getByRole('button', { name: 'Créer l\'enjeu' }).click()
    await expect(page.getByRole('button', { name: 'Ouvrir le détail de E2E Réduire les incidents de production' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'O2.4' })).toBeVisible()
    await expect(page.getByText('3 stratégiques · 10 opérationnels')).toBeVisible()
  })

  test('un résultat clé saisi montre sa valeur actuelle et sa cible', async ({ page }) => {
    await page.goto('/enjeux')
    await page.getByRole('button', { name: 'Ouvrir le détail de E2E Réduire les incidents de production' }).click()
    await page.getByRole('button', { name: 'Ajouter un résultat clé à E2E Réduire les incidents de production' }).click()
    const dialogue = page.getByRole('dialog', { name: 'Nouveau résultat clé' })
    await dialogue.getByLabel('Libellé').fill('Incidents majeurs par mois')
    await dialogue.getByLabel('Unité').selectOption({ label: 'Nombre' })
    await dialogue.getByLabel('Valeur de départ').fill('10')
    await dialogue.getByLabel('Valeur actuelle').fill('8')
    await dialogue.getByLabel('Cible').fill('2')
    await dialogue.getByRole('button', { name: 'Créer le résultat clé' }).click()
    const detail = page.getByRole('dialog', { name: 'O2.4 · E2E Réduire les incidents de production' })
    await expect(detail.getByText('Incidents majeurs par mois')).toBeVisible()
    await expect(detail.getByText('8 → 2')).toBeVisible()
    // Relu après rechargement : le résultat clé est enregistré.
    await page.reload()
    await page.getByRole('button', { name: 'Ouvrir le détail de E2E Réduire les incidents de production' }).click()
    await expect(page.getByRole('dialog', { name: 'O2.4 · E2E Réduire les incidents de production' }).getByText('8 → 2')).toBeVisible()
  })

  test('un résultat clé calculé par Cadre affiche une valeur calculée, sans saisie', async ({ page }) => {
    await page.goto('/enjeux')
    await page.getByRole('button', { name: 'Ouvrir le détail de Réduire la dette applicative on-premise' }).click()
    await page.getByRole('button', { name: 'Ajouter un résultat clé à Réduire la dette applicative on-premise' }).click()
    const dialogue = page.getByRole('dialog', { name: 'Nouveau résultat clé' })
    await dialogue.getByLabel('Libellé').fill('Applications hors support')
    await dialogue.getByLabel('Mode de mesure').selectOption({ label: 'Calculé par Cadre' })
    await dialogue.getByLabel('Calcul par Cadre').selectOption({ label: 'Part des applications sur technologie hors support' })
    await expect(dialogue.getByText('La valeur actuelle est calculée par Cadre à chaque lecture.')).toBeVisible()
    await expect(dialogue.getByLabel('Valeur actuelle')).toHaveCount(0)
    await dialogue.getByLabel('Valeur de départ').fill('50')
    await dialogue.getByLabel('Cible').fill('0')
    await dialogue.getByRole('button', { name: 'Créer le résultat clé' }).click()
    const detail = page.getByRole('dialog', { name: 'O2.1 · Réduire la dette applicative on-premise' })
    await expect(detail.getByText('Applications hors support', { exact: true })).toBeVisible()
    await expect(detail.getByText('Calculé par Cadre')).toBeVisible()
    // La valeur dépend de la date du jour (fins de support du jeu) : on lit qu'une valeur calculée est affichée vers la cible.
    await expect(detail).toContainText(/Applications hors support\s*Calculé par Cadre.*\d+\s?%\s*→\s*0\s?%/)
  })

  test('déprécier un enjeu stratégique déprécie ses opérationnels, le rétablir les ramène', async ({ page }) => {
    await page.goto('/fiches/ENJ-12')
    await page.getByRole('button', { name: /Autres actions/ }).click()
    await page.getByRole('button', { name: 'Déprécier', exact: true }).click()
    const dialogue = page.getByRole('dialog', { name: 'Déprécier « Un SI modernisé et sobre »' })
    await expect(dialogue.getByRole('radio', { name: 'Les déprécier aussi' })).toBeChecked()
    await expect(dialogue.getByRole('button', { name: 'Déprécier' })).toBeDisabled()
    await dialogue.getByLabel('Motif (obligatoire)').fill('E2E essai de cascade')
    await dialogue.getByRole('button', { name: 'Déprécier' }).click()
    await expect(dialogue).toBeHidden()

    await page.goto('/enjeux')
    await expect(page.getByText('2 stratégiques · 6 opérationnels')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Un SI modernisé et sobre' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Ouvrir le détail de Réduire la dette applicative on-premise' })).toHaveCount(0)
    await page.getByRole('button', { name: /Afficher les dépréciés/ }).click()
    const deprecies = page.getByRole('listitem').filter({ hasText: 'E2E essai de cascade' })
    await expect(deprecies).toHaveCount(5)
    await expect(deprecies.filter({ hasText: 'E2E Réduire les incidents de production' })).toContainText('sous ENJ-12')

    await deprecies.filter({ has: page.getByRole('link', { name: 'Un SI modernisé et sobre' }) }).getByRole('button', { name: 'Rétablir' }).click()
    await expect(page.getByText('3 stratégiques · 10 opérationnels')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Un SI modernisé et sobre' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Ouvrir le détail de E2E Réduire les incidents de production' })).toBeVisible()
    await page.reload()
    await expect(page.getByText('3 stratégiques · 10 opérationnels')).toBeVisible()
  })
})
