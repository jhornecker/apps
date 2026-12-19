import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from '../outillage/test.ts'

// Refus clairs (passes Haiku H2, H3, H4, H6, H7, H8 du 18/12) : chaque saisie invalide est refusée avec un message lisible,
// et rien n'est écrit. Un test par cas ; le jeu est rechargé une fois pour le fichier.

const nouvelleTechnologie = async (page: Page, nom: string) => {
  await page.goto('/technologies')
  await page.getByRole('button', { name: '+ Technologie' }).click()
  const dialogue = page.getByRole('dialog', { name: 'Nouvelle technologie' })
  await dialogue.getByRole('textbox', { name: 'Nom' }).fill(nom)
  return dialogue
}

/** Crée une technologie suivie à la main et ouvre « Ajouter une version » dans son détail. */
const ajouterVersion = async (page: Page, nom: string) => {
  const dialogue = await nouvelleTechnologie(page, nom)
  await dialogue.getByRole('checkbox', { name: /Pas suivi par endoflife\.date/ }).check()
  await dialogue.getByRole('button', { name: 'Créer' }).click()
  await expect(page.getByRole('heading', { name: nom, level: 2 })).toBeVisible()
  await page.getByRole('button', { name: '+ Ajouter une version' }).click()
  return page.getByRole('dialog', { name: `Ajouter une version de ${nom}` })
}

test.describe('campagnes budgétaires', () => {
  test('campagne en double : « Cette campagne est déjà ouverte. », rien de créé', async ({ page }) => {
    await page.goto('/budget')
    const dialogue = page.getByRole('dialog', { name: 'Créer une campagne' })
    // Ouvre la campagne annuelle, puis la campagne T1 2027 sur Digital.
    await page.getByRole('button', { name: '+ Créer une campagne' }).click()
    await dialogue.getByRole('button', { name: 'Créer la campagne' }).click()
    await expect(page.getByRole('row', { name: /^Campagne annuelle 2027 .* en cours/ })).toBeVisible()
    await page.getByRole('button', { name: '+ Créer une campagne' }).click()
    await dialogue.getByRole('combobox', { name: 'Période' }).selectOption('T1 2027')
    await dialogue.getByRole('checkbox', { name: 'Digital' }).check()
    await dialogue.getByRole('button', { name: 'Créer la campagne' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Campagne EXE-2027-T1 ouverte.' })).toBeVisible()
    // La même période une seconde fois : refus dans le dialogue, bouton désactivé.
    await page.getByRole('button', { name: '+ Créer une campagne' }).click()
    await dialogue.getByRole('combobox', { name: 'Période' }).selectOption('T1 2027')
    await expect(dialogue.getByRole('alert')).toHaveText('Cette campagne est déjà ouverte.')
    await expect(dialogue.getByRole('button', { name: 'Créer la campagne' })).toBeDisabled()
    await dialogue.getByRole('button', { name: 'Annuler' }).click()
    await expect(page.getByRole('rowheader', { name: 'T1 2027', exact: true })).toHaveCount(1)
  })

  test('campagne sans portefeuille : « Cochez au moins un portefeuille. », bouton désactivé', async ({ page }) => {
    await page.goto('/budget')
    await page.getByRole('button', { name: '+ Créer une campagne' }).click()
    const dialogue = page.getByRole('dialog', { name: 'Créer une campagne' })
    await dialogue.getByRole('combobox', { name: 'Nature' }).selectOption('Trimestre')
    await dialogue.getByRole('combobox', { name: 'Période' }).selectOption('T3 2027')
    for (const nom of ['Digital', 'Finance', 'Data', 'Socle technique']) await dialogue.getByRole('checkbox', { name: nom }).uncheck()
    await expect(dialogue.getByRole('alert')).toHaveText('Cochez au moins un portefeuille.')
    await expect(dialogue.getByRole('button', { name: 'Créer la campagne' })).toBeDisabled()
    await dialogue.getByRole('button', { name: 'Annuler' }).click()
    await expect(page.getByRole('row', { name: /^T3 2027 .* en cours/ })).toHaveCount(0)
  })
})

test('TJM hors bornes (0 et 100 000) : refusé, la valeur enregistrée ne change pas', async ({ page }) => {
  await page.goto('/parametrage')
  const tjm = page.getByRole('textbox', { name: 'TJM moyen interne' })
  await expect(tjm).toBeVisible()
  const avant = await tjm.inputValue()
  for (const valeur of ['0', '100000']) {
    await tjm.fill(valeur)
    await page.getByRole('button', { name: 'Enregistrer' }).first().click()
    await expect(page.getByRole('alert').filter({ hasText: 'Saisissez un nombre entier d\'euros par jour (1 à 99 999).' })).toBeVisible()
  }
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'TJM moyen interne' })).toHaveValue(avant)
})

test('plafond des enjeux stratégiques : au maximum, le « + » n\'ouvre rien et le dit', async ({ page }) => {
  await page.goto('/enjeux')
  await expect(page.getByText('Enjeux stratégiques : 3 / 4 (maximum paramétré)')).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter un enjeu stratégique' }).click()
  const dialogue = page.getByRole('dialog', { name: 'Nouvel enjeu stratégique' })
  await dialogue.getByRole('textbox', { name: 'Intitulé de l\'enjeu' }).fill('TEST-E2E Sobriété numérique')
  await dialogue.getByRole('button', { name: 'Créer l\'enjeu' }).click()
  await expect(page.getByRole('heading', { name: 'TEST-E2E Sobriété numérique', level: 2 })).toBeVisible()
  await expect(page.getByText('Enjeux stratégiques : 4 / 4 (maximum paramétré)')).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter un enjeu stratégique' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Le maximum de 4 enjeux stratégiques actifs est atteint. Dépréciez un enjeu stratégique pour en créer un autre.' })).toBeVisible()
  await expect(dialogue).toHaveCount(0)
  await expect(page.getByText('4 stratégiques ·', { exact: false })).toBeVisible()
})

test('durée de lot hors bornes (0 trimestre) : refusée, aucun lot créé', async ({ page }) => {
  await page.goto('/fiches/INI-010?onglet=realisation')
  await page.getByRole('button', { name: '+ Ajouter un lot' }).click()
  const dialogue = page.getByRole('dialog', { name: 'Nouveau lot' })
  await dialogue.getByRole('textbox', { name: 'Titre *' }).fill('TEST-E2E Tranche zéro')
  await dialogue.getByRole('textbox', { name: /Taille en trimestres/ }).fill('0')
  await dialogue.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(dialogue.getByText('La taille d\'un lot est un nombre entier de trimestres, d\'au moins 1', { exact: false })).toBeVisible()
  await dialogue.getByRole('button', { name: 'Annuler' }).click()
  await page.reload()
  await expect(page.getByText('TEST-E2E Tranche zéro')).toHaveCount(0)
})

test('produit endoflife inconnu : signalé, « Créer » reste désactivé, rien de créé', async ({ page }) => {
  const dialogue = await nouvelleTechnologie(page, 'TEST-E2E Redisx')
  await dialogue.getByRole('textbox', { name: /Produit endoflife\.date/ }).fill('redisx')
  await dialogue.getByRole('textbox', { name: /Produit endoflife\.date/ }).blur()
  await expect(dialogue.getByRole('status')).toContainText('redisx n\'est pas un produit d\'endoflife.date.')
  await expect(dialogue.getByText('Choisissez un produit endoflife.date, ou cochez « Pas suivi par endoflife.date », pour pouvoir créer la technologie.')).toBeVisible()
  await expect(dialogue.getByRole('button', { name: 'Créer' })).toBeDisabled()
  await dialogue.getByRole('button', { name: 'Annuler' }).click()
  await page.reload()
  await expect(page.getByText('TEST-E2E Redisx')).toHaveCount(0)
})

test('dates de version incohérentes (fin avant la sortie) : refusées, aucune version ajoutée', async ({ page }) => {
  const dialogue = await ajouterVersion(page, 'TEST-E2E Interne')
  await dialogue.getByRole('textbox', { name: 'Numéro de version' }).fill('0.9')
  await dialogue.getByRole('textbox', { name: 'Sortie' }).fill('2027-06-01')
  await dialogue.getByRole('textbox', { name: 'Fin des correctifs de sécurité' }).fill('2026-06-01')
  await dialogue.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(dialogue.getByText('Les dates de la version sont incohérentes (fin avant la sortie).')).toBeVisible()
  await dialogue.getByRole('button', { name: 'Annuler' }).click()
  await expect(page.getByRole('row', { name: /TEST-E2E Interne 0\.9/ })).toHaveCount(0)
})

test('fichier d\'import invalide (zip) : « Type non accepté », aucun lot déposé', async ({ page }) => {
  const dossier = mkdtempSync(join(tmpdir(), 'cadre-e2e-import-'))
  const fichier = join(dossier, 'essai.zip')
  writeFileSync(fichier, 'pas un classeur')
  await page.goto('/import')
  // Le champ fichier (masqué visuellement, dans la zone de dépôt) porte le libellé de la zone.
  await page.getByRole('button', { name: /Glissez vos fichiers ici ou parcourir mes fichiers/ }).setInputFiles(fichier)
  await expect(page.getByRole('alert')).toHaveText('Type non accepté : essai.zip')
  await expect(page.getByText('Aucun lot', { exact: true })).toBeVisible()
})

test('adresses inconnues : objet introuvable et page 404 lisibles', async ({ page }) => {
  for (const id of ['INI-999', 'abc']) {
    await page.goto(`/fiches/${id}`)
    await expect(page.getByText('Objet introuvable')).toBeVisible()
    await expect(page.getByText(`L'ID « ${id} » ne correspond à aucun objet du référentiel.`)).toBeVisible()
  }
  const r = await page.goto('/page-qui-n-existe-pas')
  expect(r?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'La ressource demandée n\'existe pas.', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retour à l\'accueil' })).toBeVisible()
})

test('double clic sur « Enregistrer » : une seule version créée', async ({ page }) => {
  const dialogue = await ajouterVersion(page, 'TEST-E2E Double clic')
  await dialogue.getByRole('textbox', { name: 'Numéro de version' }).fill('1.0')
  await dialogue.getByRole('textbox', { name: 'Sortie' }).fill('2026-01-15')
  await dialogue.getByRole('button', { name: 'Enregistrer' }).dblclick()
  await expect(dialogue).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('row', { name: /^TEST-E2E Double clic 1\.0 / })).toHaveCount(1)
})

test('contenu piégé (<script>, <img onerror>) : affiché en texte, jamais exécuté', async ({ page }) => {
  const dialogues: string[] = []
  page.on('dialog', (d) => {
    dialogues.push(d.message())
    void d.dismiss()
  })
  const titre = 'TEST-E2E <script>window.__piege = 1</script>'
  const description = '<img src=x onerror="window.__piege = 2"> fin'
  await page.goto('/fiches/INI-010')
  await page.getByRole('button', { name: 'Modifier', exact: true }).click()
  await page.getByRole('textbox', { name: 'Titre *' }).fill(titre)
  await page.getByRole('textbox', { name: 'Description' }).fill(description)
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { name: titre, level: 1 })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: titre, level: 1 })).toBeVisible()
  await expect(page.getByText(description)).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __piege?: number }).__piege)).toBeUndefined()
  expect(dialogues).toEqual([])
})
