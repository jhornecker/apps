import type { Page } from '@playwright/test'
import { expect, test } from '../outillage/test.ts'

// Indicateur calculé (complément C2, stable au rejeu du 19/12) : un résultat clé « Part des applications sur technologie hors support »
// suit la stack technique des applications. Les valeurs sont comparées entre elles (elles dépendent de la date du jour), jamais figées.
const ENJEU = 'TEST-C02 Sortir du hors-support'
const INDICATEUR = 'Applications sur technologie hors support'

/** Valeur actuelle de l'indicateur, lue dans le détail de l'enjeu (« 29 % → 0 % », espaces insécables de `Intl`). */
const lireIndicateur = async (page: Page): Promise<number> => {
  await page.goto('/enjeux')
  await page.getByRole('button', { name: `Ouvrir le détail de ${ENJEU}` }).click()
  const detail = page.getByRole('dialog', { name: new RegExp(ENJEU) })
  const valeur = detail.getByText(/^\d+\s%\s→\s0\s%$/)
  await expect(valeur).toBeVisible()
  return Number(/^(\d+)/.exec((await valeur.textContent()) ?? '')?.[1])
}

/** Ajoute (ou retire) Node.js 20, version hors support, à la stack de APP-003, qui n'a aucune technologie dans le jeu. */
const ouvrirStack = async (page: Page) => {
  await page.goto('/fiches/APP-003?onglet=adequation-technique')
  return page.getByRole('list', { name: 'Technologies utilisées' })
}

test.describe.serial('indicateur calculé qui suit la version d\'une technologie d\'une application', () => {
  let depart = 0
  let avecHorsSupport = 0

  test('créer un enjeu opérationnel avec un résultat clé calculé « hors support »', async ({ page }) => {
    await page.goto('/enjeux')
    await page.getByRole('button', { name: 'Ajouter un enjeu opérationnel sous Un SI modernisé et sobre' }).click()
    const creation = page.getByRole('dialog', { name: 'Nouvel enjeu opérationnel' })
    await creation.getByLabel('Intitulé de l\'enjeu').fill(ENJEU)
    await creation.getByLabel('Horizon (année)').fill('2027')
    await creation.getByRole('button', { name: 'Créer l\'enjeu' }).click()
    await expect(creation).toBeHidden()

    await page.getByRole('button', { name: `Ouvrir le détail de ${ENJEU}` }).click()
    await page.getByRole('button', { name: `Ajouter un résultat clé à ${ENJEU}` }).click()
    const rk = page.getByRole('dialog', { name: 'Nouveau résultat clé' })
    await rk.getByLabel('Mode de mesure').selectOption('Calculé par Cadre')
    await rk.getByLabel('Calcul par Cadre').selectOption('Part des applications sur technologie hors support')
    await rk.getByLabel('Libellé').fill(INDICATEUR)
    await rk.getByLabel('Cible').fill('0')
    await rk.getByRole('button', { name: 'Créer le résultat clé' }).click()
    await expect(rk).toBeHidden()
    await expect(page.getByRole('dialog', { name: new RegExp(ENJEU) }).getByRole('progressbar', { name: INDICATEUR })).toBeVisible()

    depart = await lireIndicateur(page)
  })

  test('une version hors support ajoutée à une application fait monter l\'indicateur', async ({ page }) => {
    const stack = await ouvrirStack(page)
    await stack.getByRole('button', { name: '+ Ajouter une technologie' }).click()
    const ajout = page.getByRole('dialog', { name: 'Ajouter une technologie' })
    await ajout.getByRole('searchbox').fill('node')
    await ajout.getByRole('group', { name: 'Versions de Node.js utilisées' }).getByRole('checkbox', { name: '20', exact: true }).check()
    await ajout.getByRole('button', { name: 'Ajouter' }).click()
    await expect(ajout).toBeHidden()
    await expect(stack.getByRole('listitem').filter({ hasText: 'Node.js' })).toContainText('fin avril 2026')

    avecHorsSupport = await lireIndicateur(page)
    expect(avecHorsSupport).toBeGreaterThan(depart)
  })

  test('la version retirée, l\'indicateur revient à sa valeur de départ', async ({ page }) => {
    const stack = await ouvrirStack(page)
    await stack.getByRole('button', { name: 'Retirer Node.js 20' }).click()
    await expect(stack.getByRole('listitem').filter({ hasText: 'Node.js' })).toHaveCount(0)

    expect(await lireIndicateur(page)).toBe(depart)
  })
})
