import { test as base, expect } from '@playwright/test'
import { rechargerJeu } from './jeu.ts'

/**
 * `test` des parcours : chaque fichier recharge le jeu fictif de référence avant son premier test (API relancée sur une copie neuve),
 * puis ses tests s'enchaînent dans l'ordre sur ce même jeu (`describe.serial` conseillé quand un test s'appuie sur le précédent).
 */
export const test = base
test.beforeAll(async () => {
  await rechargerJeu()
})

export { expect }
