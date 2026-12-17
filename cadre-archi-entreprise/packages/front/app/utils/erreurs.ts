import { lireErreurApi } from '~/utils/actions'
import { CODE_MAQUETTE_NON_DISPONIBLE } from '~/utils/indisponible'

declare const __MAQUETTE__: boolean | undefined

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
  // `__MAQUETTE__` vaut `false` à la construction de production : la branche (code et texte) quitte le bundle ; `undefined` sous test.
  if ((typeof __MAQUETTE__ === 'undefined' || __MAQUETTE__) && err.code === CODE_MAQUETTE_NON_DISPONIBLE) return t('maquette.indisponible.ecriture')
  const detail = `erreur.detail.${err.detail ?? ''}`
  const manque = `erreur.manque.${err.manque ?? ''}`
  const cle = err.detail !== undefined && te(detail) ? detail : err.manque !== undefined && te(manque) ? manque : `erreur.${err.code}`
  // Un chemin de champ (« saisie.duree ») se dit par son libellé, jamais tel quel.
  const chemin = err.chemin === undefined ? '' : te(`erreur.champ.${err.chemin}`) ? t(`erreur.champ.${err.chemin}`) : err.chemin
  return te(cle) ? t(cle, { champ: options.champ ?? chemin }) : t(options.generique ?? 'erreur.generique')
}
