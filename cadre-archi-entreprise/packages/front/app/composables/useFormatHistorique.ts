import { useI18n } from 'vue-i18n'
import type { NomsApi } from '~/utils/personnes'
import { libelleAction, libelleChamp, nomCampagneCourt, sourceModification, valeurHistorique, type FormateurHistorique, type NoteApi, type ValeurHistoriqueApi } from '~/utils/historique'

/** Valeurs, champs et sources de l'historique, formatés par vue-i18n : aucun libellé ni format en dur dans les composants. */
export const useFormatHistorique = () => {
  const { n, t, te } = useI18n()
  const f: FormateurHistorique = { n: (v, format) => n(v, format), t: (cle, parametres) => t(cle, parametres ?? {}), te: (cle) => te(cle) }
  return {
    valeur: (champ: string, v: ValeurHistoriqueApi, forme: 'tableau' | 'phrase', noms?: NomsApi): string => valeurHistorique(champ, v, f, forme, noms),
    champ: (champ: string): string => libelleChamp(champ, f),
    action: (action: string): string => libelleAction(action, f),
    campagne: (periode: string): string => nomCampagneCourt(periode, f),
    source: (note: NoteApi | null, nomSnapshot?: (id: string) => string | undefined): string => sourceModification(note, f, nomSnapshot),
  }
}
