import { expect, test } from '../outillage/test.ts'

// Technologie (passe Haiku du 16/12, stable au 18/12) : créer une technologie suivie à la main, ses versions et leurs positions,
// la lier à une application, la retrouver par le filtre « hors support » du catalogue.
// Fenêtre haute : le menu des positions se referme au défilement ; il doit s'ouvrir déjà visible pour être cliqué.
test.use({ viewport: { width: 1280, height: 1600 } })

test.describe.serial('technologie : créer, versions, positions, lien à une application, filtre hors support', () => {
  test('créer Redis, suivie à la main, avec deux versions datées', async ({ page }) => {
    await page.goto('/technologies')
    await page.getByRole('button', { name: '+ Technologie' }).click()
    const creation = page.getByRole('dialog', { name: 'Nouvelle technologie' })
    await creation.getByLabel('Nom').fill('Redis')
    await creation.getByLabel('Catégorie').selectOption('Base de données')
    await creation.getByRole('checkbox', { name: /Pas suivi par endoflife\.date/ }).check()
    await creation.getByRole('button', { name: 'Créer' }).click()
    await expect(page.getByRole('heading', { name: 'Redis', level: 2 })).toBeVisible()

    for (const [version, fin] of [['7.2', '2027-02-28'], ['6.2', '2024-08-31']] as const) {
      await page.getByRole('button', { name: '+ Ajouter une version' }).click()
      const ajout = page.getByRole('dialog', { name: 'Ajouter une version de Redis' })
      await ajout.getByLabel('Numéro de version').fill(version)
      await ajout.getByLabel('Fin des correctifs de sécurité').fill(fin)
      await ajout.getByLabel('Motif').fill('Calendrier de l\'éditeur')
      await ajout.getByRole('button', { name: 'Enregistrer' }).click()
      await expect(ajout).toBeHidden()
    }
    const versions = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: /^Changer la position de Redis/ }) })
    await expect(versions.filter({ hasText: '7.2' })).toContainText('fin février 2027')
    await expect(versions.filter({ hasText: '6.2' })).toContainText('fin dépassée (août 2024)')
  })

  test('positionner 7.2 en Investir et 6.2 en Décommissionner', async ({ page }) => {
    await page.goto('/technologies')
    // Le détail s'ouvre par son adresse (`?tec=`), comme après la création.
    const id = /TEC-\d+/.exec((await page.getByRole('rowheader', { name: /^Redis TEC-\d+/ }).textContent()) ?? '')?.[0] ?? ''
    await page.goto(`/technologies?tec=${id}`)
    await expect(page.getByRole('heading', { name: 'Redis', level: 2 })).toBeVisible()
    for (const [version, position] of [['7.2', 'Investir'], ['6.2', 'Décommissionner']] as const) {
      await page.getByRole('button', { name: `Changer la position de Redis ${version}` }).click()
      await page.getByRole('menu', { name: 'Positions' }).getByRole('menuitem', { name: position }).click()
      await expect(page.getByRole('button', { name: `Changer la position de Redis ${version}` })).toHaveText(position)
    }
    // Relu après rechargement : la position est enregistrée.
    await page.reload()
    await expect(page.getByRole('row', { name: /^Redis 7\.2 Investir/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /^Redis 6\.2 Décommissionner/ })).toBeVisible()
  })

  test('lier Redis 7.2 à l\'application APP-002', async ({ page }) => {
    await page.goto('/fiches/APP-002?onglet=adequation-technique')
    await page.getByRole('button', { name: '+ Ajouter une technologie' }).click()
    const ajout = page.getByRole('dialog', { name: 'Ajouter une technologie' })
    await ajout.getByRole('searchbox').fill('redis')
    await ajout.getByRole('group', { name: 'Versions de Redis utilisées' }).getByRole('checkbox', { name: '7.2' }).check()
    await ajout.getByRole('button', { name: 'Ajouter' }).click()
    await expect(ajout).toBeHidden()
    const utilisees = page.getByRole('list', { name: 'Technologies utilisées' })
    await expect(utilisees.getByRole('listitem').filter({ hasText: 'Redis' })).toContainText('7.2')
    await page.reload()
    await expect(page.getByRole('list', { name: 'Technologies utilisées' }).getByRole('button', { name: 'Retirer Redis 7.2' })).toBeVisible()
  })

  test('le filtre « Hors support » du catalogue montre Redis 6.2, pas Redis 7.2', async ({ page }) => {
    await page.goto('/technologies')
    const filtres = page.getByRole('group', { name: 'Filtres du catalogue' })
    await expect(page.getByRole('row', { name: /^Redis 7\.2 Investir février 2027 Saisie manuelle 1$/ })).toBeVisible()
    await filtres.getByLabel('Fin de support').selectOption('Hors support')
    await expect(page.getByRole('row', { name: /^Redis 6\.2 Décommissionner/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /^Redis 7\.2/ })).toHaveCount(0)
    await filtres.getByLabel('Fin de support').selectOption('Fin dans moins de 2 ans')
    await expect(page.getByRole('row', { name: /^Redis 7\.2/ })).toBeVisible()
    await expect(page.getByRole('row', { name: /^Redis 6\.2/ })).toHaveCount(0)
  })
})
