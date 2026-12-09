import { lireErreurApi } from '~/utils/actions'
import { CODE_MAQUETTE_NON_DISPONIBLE } from '~/utils/indisponible'

type Traduire = (cle: string, parametres?: Record<string, unknown>) => string

/**
 * Message d'une erreur d'API pour l'utilisateur : le détail connu (`erreur.detail.<détail>`), sinon le message du code (`erreur.<code>`),
 * sinon le message générique (`generique`, par défaut `erreur.generique`). Jamais le message brut du serveur.
 * Code `maquette_non_disponible` (faux serveur seul) : « pas encore disponible en maquette ».
 * `champ` remplace le chemin du champ fautif transmis aux messages qui le citent.
 */
export const messageErreur = (e: unknown, t: Traduire, te: (cle: string) => boolean, options: { champ?: string; generique?: string } = {}): string => {
  const err = lireErreurApi(e)
  // Maquette : une écriture que le faux serveur ne simule pas le dit (le vrai serveur ne produit jamais ce code).
  if (err.code === CODE_MAQUETTE_NON_DISPONIBLE) return t('maquette.indisponible.ecriture')
  const detail = `erreur.detail.${err.detail ?? ''}`
  const cle = err.detail !== undefined && te(detail) ? detail : `erreur.${err.code}`
  return te(cle) ? t(cle, { champ: options.champ ?? err.chemin ?? '' }) : t(options.generique ?? 'erreur.generique')
}
