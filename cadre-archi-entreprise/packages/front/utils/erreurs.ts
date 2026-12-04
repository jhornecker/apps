import { lireErreurApi } from '~/utils/actions'

type Traduire = (cle: string, parametres?: Record<string, unknown>) => string

/**
 * Message d'une erreur d'API pour l'utilisateur : le détail connu (`erreur.detail.<détail>`), sinon le message du code (`erreur.<code>`),
 * sinon le message générique (`generique`, par défaut `erreur.generique`). Jamais le message brut du serveur.
 * `champ` remplace le chemin du champ fautif transmis aux messages qui le citent.
 */
export const messageErreur = (e: unknown, t: Traduire, te: (cle: string) => boolean, options: { champ?: string; generique?: string } = {}): string => {
  const err = lireErreurApi(e)
  const detail = `erreur.detail.${err.detail ?? ''}`
  const cle = err.detail !== undefined && te(detail) ? detail : `erreur.${err.code}`
  return te(cle) ? t(cle, { champ: options.champ ?? err.chemin ?? '' }) : t(options.generique ?? 'erreur.generique')
}
