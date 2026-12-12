import { lireErreurApi } from '~/utils/actions'
import { messageErreur } from '~/utils/erreurs'

type Traduire = (cle: string, parametres?: Record<string, unknown>) => string
/** Message d'une erreur des écrans MEP : texte propre (`mep.erreur.<code>`), sinon le message commun (`erreur.<code>`, `non_autorise`, générique). */
export const texteErreurMep = (e: unknown, t: Traduire, te: (cle: string) => boolean): string => {
  const cle = `mep.erreur.${lireErreurApi(e).code}`
  return te(cle) ? t(cle) : messageErreur(e, t, te)
}
