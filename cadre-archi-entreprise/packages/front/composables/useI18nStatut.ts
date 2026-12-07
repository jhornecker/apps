import { useI18n } from 'vue-i18n'

/** Les types d'objets (voir `TYPES_OBJET` du domaine) : `decision` et `instance` remplacent `adr` et `revue` (L4-E07). */
export type TypeObjet = 'regle' | 'enjeu' | 'capacite' | 'gap' | 'application' | 'initiative' | 'decision' | 'instance' | 'nc' | 'scenario' | 'exercice' | 'technologie' | 'evaluation'

/** Libellé d'un code neutre de statut. Code inconnu : on affiche le code, jamais une clé brute. */
export const useI18nStatut = () => {
  const { t, te } = useI18n()
  const libelleStatut = (type: TypeObjet, code: string): string => {
    const cle = `statut.${type}.${code}`
    return te(cle) ? t(cle) : code
  }
  return { libelleStatut }
}
