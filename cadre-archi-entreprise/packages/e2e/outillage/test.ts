import { test as base, expect } from '@playwright/test'
import { rechargerJeu } from './jeu.ts'

/** Dernier fichier de parcours pour lequel le jeu a été rechargé (un seul processus de test : `workers: 1`). */
let fichierCharge: string | undefined

/** Recharge le jeu si ce n'est pas déjà fait pour ce fichier. À appeler en tête d'un `beforeAll` qui ouvre une page ou lit des données. */
export const assurerJeuDuFichier = async (fichier: string): Promise<void> => {
  if (fichierCharge === fichier) return
  await rechargerJeu()
  fichierCharge = fichier
}

/**
 * `test` des parcours : le jeu fictif de référence est rechargé (API relancée sur une copie neuve) avant le premier test de chaque
 * fichier, quel que soit l'ordre des fichiers ; les tests d'un fichier s'enchaînent ensuite sur ce même jeu (`describe.serial` quand
 * un test s'appuie sur le précédent). Fixture automatique plutôt qu'un `beforeAll` de module, qui ne s'attacherait qu'au premier fichier.
 */
export const test = base.extend<{ jeuDuFichier: undefined }>({
  jeuDuFichier: [
    // Playwright exige la déstructuration du premier argument, même vide.
    // eslint-disable-next-line no-empty-pattern
    async ({}, utiliser, infos) => {
      await assurerJeuDuFichier(infos.file)
      await utiliser(undefined)
    },
    { auto: true, timeout: 90_000 },
  ],
})

export { expect }
