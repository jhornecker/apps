import { useI18n } from 'vue-i18n'
import type { CoupleDoublon } from '~/api/rapprochement.types'
import { useParametrage } from '~/composables/useParametrage'

/**
 * Raisons d'un couple de doublons mises en phrase : le serveur rend des codes et des éléments (identifiants, codes de portefeuille, sponsor, mots) ;
 * ici seulement le texte (i18n `rapprochement.raisons.*`) et les titres des éléments (`libelles` du serveur, sinon l'identifiant).
 */
export const useRaisonsDoublons = () => {
  const { t } = useI18n()
  const { libelle: libellePortefeuille } = useParametrage()
  return (couple: CoupleDoublon, libelles: Readonly<Record<string, string>>): string[] =>
    couple.raisons.map((r) => {
      const noms = r.elements.map((e) => (r.code === 'meme_portefeuille' ? libellePortefeuille(e) : libelles[e] ?? e))
      return t(`rapprochement.raisons.${r.code}`, { liste: noms.join(r.code === 'mots_proches' ? ' / ' : ', ') }, r.elements.length)
    })
}
