import type { TypeObjet } from '~/composables/useI18nStatut'

/** Suggestion d'un champ de recherche d'objet lié (`GET /references`). `date` et `instance` : revues seulement. */
export type Reference = {
  id: string
  type: TypeObjet
  titre: string
  statut: string
  date?: string | undefined
  instance?: string | undefined
  /** Capacité : ses ancêtres (`Zone › Quartier`). */
  chemin?: string | undefined
}

/** « INI-006 · Référentiel client unique » : on n'affiche pas un ID seul quand son libellé est connu. */
export const etiquette = (r: Pick<Reference, 'id' | 'titre'> & { chemin?: string | undefined }): string => (r.titre === '' ? r.id : `${r.id} · ${r.titre}${r.chemin === undefined ? '' : ` (${r.chemin})`}`)

/** Un ID saisi en entier (casse libre) parmi des suggestions : retenu sans passer par la liste. */
export const suggestionExacte = (texte: string, suggestions: readonly Reference[]): Reference | undefined => {
  const t = texte.trim().toUpperCase()
  return t === '' ? undefined : suggestions.find((s) => s.id.toUpperCase() === t)
}
