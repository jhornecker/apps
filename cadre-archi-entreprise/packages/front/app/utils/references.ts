import type { TypeObjet } from '~/composables/useI18nStatut'

/** Suggestion d'un champ de recherche d'objet lié (`GET /references`). `date` et `instance` : revues seulement. */
export type Reference = {
  id: string
  type: TypeObjet
  titre: string
  statut: string
  date?: string | undefined
  instance?: string | undefined
}

/** « INI-006 · Référentiel client unique » : on n'affiche pas un ID seul quand son libellé est connu. */
export const etiquette = (r: Pick<Reference, 'id' | 'titre'>): string => (r.titre === '' ? r.id : `${r.id} · ${r.titre}`)

export const urlReferences = (texte: string, types: readonly TypeObjet[], statuts?: readonly string[], limite?: number, pour?: 'ordre_du_jour', niveaux?: readonly string[]): string => {
  const p = new URLSearchParams({ texte, types: types.join(',') })
  if (statuts !== undefined && statuts.length > 0) p.set('statuts', statuts.join(','))
  if (limite !== undefined) p.set('limite', String(limite))
  if (pour !== undefined) p.set('pour', pour)
  if (niveaux !== undefined && niveaux.length > 0) p.set('niveaux', niveaux.join(','))
  return `references?${p.toString()}`
}

/** Un ID saisi en entier (casse libre) parmi des suggestions : retenu sans passer par la liste. */
export const suggestionExacte = (texte: string, suggestions: readonly Reference[]): Reference | undefined => {
  const t = texte.trim().toUpperCase()
  return t === '' ? undefined : suggestions.find((s) => s.id.toUpperCase() === t)
}
