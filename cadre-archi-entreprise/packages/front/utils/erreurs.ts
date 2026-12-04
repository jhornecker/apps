import { lireErreurApi } from '~/utils/actions'

/**
 * Message d'une erreur d'API pour l'utilisateur : le détail connu (`erreur.detail.<détail>`), sinon le message du code (`erreur.<code>`),
 * sinon le message générique. Jamais le message brut du serveur.
 */
export const messageErreur = (e: unknown, t: (cle: string, parametres?: Record<string, unknown>) => string, te: (cle: string) => boolean): string => {
  const err = lireErreurApi(e)
  const detail = `erreur.detail.${err.detail ?? ''}`
  const code = `erreur.${err.code}`
  if (err.detail !== undefined && te(detail)) return t(detail)
  return te(code) ? t(code, { champ: err.chemin ?? '' }) : t('erreur.generique')
}
