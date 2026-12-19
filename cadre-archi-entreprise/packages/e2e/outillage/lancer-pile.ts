import { URL_FRONT } from './environnement.ts'
import { rechargerJeu } from './jeu.ts'
import pile from './pile.ts'

/** Lance la pile du banc et un jeu frais, sans jouer les parcours (mise au point d'un parcours à la main) ; Ctrl+C arrête tout. */
const arreter = await pile()
try {
  await rechargerJeu()
} catch (e) {
  await arreter()
  throw e
}
console.info(`Pile du banc prête : ${URL_FRONT}/auth/essai/session?role=architecte ouvre une session d'essai.`)
const fin = (): void => {
  void arreter().then(() => process.exit(0))
}
process.on('SIGINT', fin)
process.on('SIGTERM', fin)
