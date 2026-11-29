import { useI18n } from 'vue-i18n'

/** Les huit types d'objets du MVP ; la liste fera foi dans le domaine (MVP-E02-F02). */
export type TypeObjet = 'regle' | 'enjeu' | 'capacite' | 'gap' | 'application' | 'initiative' | 'adr' | 'revue' | 'nc'

/** Libellé d'un code neutre de statut. Code inconnu : on affiche le code, jamais une clé brute. */
export const useI18nStatut = () => {
  const { t, te } = useI18n()
  const libelleStatut = (type: TypeObjet, code: string): string => {
    const cle = `statut.${type}.${code}`
    return te(cle) ? t(cle) : code
  }
  return { libelleStatut }
}
