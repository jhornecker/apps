import { readFile } from 'node:fs/promises'
import type { Download, Page } from '@playwright/test'
import { expect, test } from '../outillage/test.ts'

// Exports (N12a, rejeu du 19/12) : roadmap (vision simple, frise mensuelle) et schémas d'architecture d'une application.
// Chaque export donne un fichier non vide, du bon type. Les exports qui joignent un fichier à un objet (slide de décision, pack de
// séance) sont exclus du filet : ils écrivent une pièce jointe.

/** Télécharge le fichier produit par un clic et rend son nom proposé et son contenu. */
const telecharger = async (page: Page, declencher: () => Promise<void>): Promise<{ nom: string; contenu: Buffer }> => {
  const attente = page.waitForEvent('download')
  await declencher()
  const fichier: Download = await attente
  const chemin = await fichier.path()
  return { nom: fichier.suggestedFilename(), contenu: await readFile(chemin) }
}

/** Un pptx est une archive zip (signature `PK\x03\x04`) qui contient au moins une diapositive. */
const attendrePptx = (f: { nom: string; contenu: Buffer }): void => {
  expect(f.nom).toMatch(/\.pptx$/)
  expect(f.contenu.length).toBeGreaterThan(1000)
  expect(f.contenu.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004')
  expect(f.contenu.includes(Buffer.from('ppt/slides/slide1.xml'))).toBe(true)
}

/** Pièces jointes d'un objet, lues par l'API (via le BFF) : un export ne doit pas en ajouter. */
const piecesJointes = async (page: Page, id: string): Promise<string> => {
  const r = await page.request.get(`/api/objects/${id}`)
  expect(r.ok()).toBe(true)
  const brut = JSON.stringify(await r.json())
  const pieces = /"piecesJointes":\[[^\]]*\]/.exec(brut)?.[0]
  expect(pieces, 'la fiche lue par l\'API porte ses pièces jointes').toBeDefined()
  return pieces ?? ''
}

test('roadmap : vision simple et frise mensuelle en pptx', async ({ page }) => {
  await page.goto('/roadmap?exercice=EXE-2027')
  await expect(page.getByRole('heading', { name: 'Quand livre-t-on ?', level: 2 })).toBeVisible()
  attendrePptx(await telecharger(page, () => page.getByRole('button', { name: 'PowerPoint (vision simple)' }).click()))
  attendrePptx(await telecharger(page, () => page.getByRole('button', { name: 'Exporter la frise mensuelle (pptx)' }).click()))
})

test('schémas d\'une application : général et détaillé en pptx, général en image, sans pièce jointe ajoutée', async ({ page }) => {
  const avant = await piecesJointes(page, 'APP-002')
  await page.goto('/fiches/APP-002?onglet=adequation-technique')
  const niveau = page.getByRole('radiogroup', { name: 'Niveau du schéma' })
  await expect(niveau.getByRole('radio', { name: 'Schéma général' })).toBeChecked()

  const general = await telecharger(page, () => page.getByRole('button', { name: 'Exporter en slide' }).click())
  attendrePptx(general)

  const image = await telecharger(page, () => page.getByRole('toolbar', { name: 'Outils du schéma' }).getByRole('button', { name: 'Exporter en image' }).click())
  expect(image.nom).toMatch(/\.svg$/)
  expect(image.contenu.toString('utf8')).toContain('<svg')

  await niveau.getByRole('radio', { name: 'Schéma détaillé' }).click()
  await expect(niveau.getByRole('radio', { name: 'Schéma détaillé' })).toBeChecked()
  const detaille = await telecharger(page, () => page.getByRole('button', { name: 'Exporter en slide' }).click())
  attendrePptx(detaille)
  expect(detaille.nom).not.toBe(general.nom)

  expect(await piecesJointes(page, 'APP-002')).toBe(avant)
})
