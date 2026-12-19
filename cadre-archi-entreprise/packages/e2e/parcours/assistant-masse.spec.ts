import type { Locator, Page } from '@playwright/test'
import { assurerJeuDuFichier, expect, test } from '../outillage/test.ts'

// Assistant en masse (passe Haiku N11, `rapports-passe-2026-12-18-ko/N11.md`) : par le chat, avec le modèle factice scripté
// (`outillage/factices.ts`) ; le code de Cadre résout les segments, calcule les lignes, écrit à la confirmation et trace l'assistant.

const TITRES = ['TEST-E2E-M1 Borne d\'accueil', 'TEST-E2E-M2 Rendez-vous par SMS', 'TEST-E2E-M3 Temps d\'attente']

test.describe.serial('assistant en masse', () => {
  let page: Page
  let chat: Locator
  let ids: string[] = []

  /** Réponses de l'assistant (les cartes contiennent leurs propres articles, qui ne commencent pas par « Assistant »). */
  const reponses = (): Locator => chat.getByRole('log', { name: 'Conversation avec l\'assistant' }).getByRole('article').filter({ hasText: /^Assistant/ })
  const reponse = (): Locator => reponses().last()
  const dire = async (texte: string): Promise<void> => {
    const avant = await reponses().count()
    await chat.getByRole('textbox', { name: 'Votre message à l\'assistant' }).fill(texte)
    await chat.getByRole('button', { name: 'Envoyer' }).click()
    await expect(reponses()).toHaveCount(avant + 1)
  }
  /** Une demande de masse : la carte attend le « oui », on confirme, elle passe « Appliquée ». */
  const masse = async (texte: string, consigne: string | RegExp, lignes = 3): Promise<void> => {
    await dire(`${texte} ${ids.join(', ')}`)
    const carte = reponse().getByRole('region', { name: 'Mise à jour en masse' })
    await expect(carte.getByText('En attente de votre « oui »')).toBeVisible()
    await expect(carte.getByRole('listitem').filter({ hasText: consigne })).toBeVisible()
    await carte.getByRole('button', { name: `Oui, appliquer les ${String(lignes)} lignes` }).click()
    await expect(carte.getByText('Appliquée', { exact: true })).toBeVisible()
    await expect(carte.getByText(`${String(lignes)} modifiées · 0 inchangées · 0 en conflit · 0 en échec`)).toBeVisible()
  }

  test.beforeAll(async ({ browser }, infos) => {
    await assurerJeuDuFichier(infos.file)
    page = await browser.newPage()
    await page.goto('/initiatives?vue=liste')
    await page.getByRole('button', { name: 'Ouvrir l\'assistant' }).click()
    chat = page.getByRole('region', { name: 'Assistant IA' })
  })
  test.afterAll(async () => {
    await page.close()
  })

  test('crée trois initiatives en une seule carte, confirmée par un seul « oui »', async () => {
    await dire(`Crée les initiatives ${TITRES.map((t) => `« ${t} »`).join(', ')}`)
    const carte = reponse().getByRole('region', { name: 'Création proposée' })
    await expect(carte.getByText('En attente de votre « oui »')).toBeVisible()
    for (const t of TITRES) await expect(carte.getByRole('cell', { name: t })).toBeVisible()
    await carte.getByRole('button', { name: 'Oui, créer' }).click()
    await expect(carte.getByText('Créée', { exact: true })).toBeVisible()
    const liens = carte.getByRole('link', { name: /^INI-\d+$/ })
    await expect(liens).toHaveCount(3)
    ids = await liens.allTextContents()
    expect(new Set(ids).size).toBe(3)
  })

  test('passe les trois initiatives en P3 (après P2), puis décale leur démarrage d\'un trimestre', async () => {
    await masse('Passe en priorité P2', 'Priorité → P2')
    await masse('Mets le démarrage à T1 2027 de', 'Démarrage → T1 2027')
    await masse('Passe en priorité P3', 'Priorité → P3')
    await masse('Décale d\'un trimestre le démarrage de', /Démarrage : décalé de 1 trimestre/)
  })

  test('ajoute le tag « Typologie : expérimentation » aux trois initiatives', async () => {
    await masse('Ajoute le tag « Typologie : expérimentation » à', 'Étiquettes → Typologie : expérimentation')
  })

  test('une demande ambiguë (portefeuille inconnu) ne change rien après « Ne rien changer »', async () => {
    await dire(`Passe dans le portefeuille Numérique ${ids.join(', ')}`)
    const carte = reponse().getByRole('region', { name: 'Valeur inconnue' })
    await expect(carte.getByText('cette valeur n\'existe pas dans Cadre', { exact: false })).toBeVisible()
    await carte.getByRole('button', { name: 'Ne rien changer' }).click()
    await expect(reponse().getByText('Entendu, je ne prépare aucune modification.')).toBeVisible()
  })

  test('chaque fiche porte les valeurs appliquées ; l\'historique mentionne l\'assistant', async () => {
    for (const id of ids) {
      await page.goto(`/fiches/${id}`)
      await expect(page.getByRole('button', { name: 'Modifier la valeur — Priorité : P3' }).first()).toBeVisible()
      await expect(page.getByRole('button', { name: 'Modifier la valeur — Portefeuille : Digital' }).first()).toBeVisible()
      await expect(page.getByText('T2 2027 → T2 2027', { exact: false })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Retirer le tag Typologie : expérimentation' })).toBeVisible()
    }
    await page.goto(`/fiches/${ids[0] ?? ''}?onglet=historique`)
    await expect(page.getByRole('checkbox', { name: 'Via l\'assistant seulement' })).toBeVisible()
    const versions = page.getByRole('main').getByRole('listitem').filter({ hasText: /via l'assistant · repère PRO-\d+/ })
    for (const geste of ['création de l\'initiative', 'priorité', 'démarrage', 'modification de la fiche']) {
      await expect(versions.filter({ hasText: geste }).first()).toBeVisible()
    }
  })
})
