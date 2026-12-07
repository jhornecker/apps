/**
 * Les dates circulent en chaînes ISO (`2026-12-03`). Une date seule est lue en date **locale**
 * pour ne jamais décaler d'un jour selon le fuseau.
 */
export const dateIsoVersDate = (iso: string): Date | null => {
  const jour = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (jour) {
    const [annee, mois, j] = [Number(jour[1]), Number(jour[2]), Number(jour[3])]
    const date = new Date(annee, mois - 1, j)
    return date.getFullYear() === annee && date.getMonth() === mois - 1 && date.getDate() === j ? date : null
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(iso)) {
    const date = new Date(iso)
    return Number.isNaN(date.getTime()) ? null : date
  }
  return null
}

/** Date du jour **locale** en ISO (`2026-12-03`) : `toISOString()` donnerait la date UTC, la veille ou le lendemain près de minuit. */
export const dateVersIsoLocale = (date: Date): string =>
  `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** Échéance au sens de la spec : `2027`, `2027-T3` ou `2027-09-30`. */
export type Echeance =
  | { readonly nature: 'annee'; readonly annee: number }
  | { readonly nature: 'trimestre'; readonly annee: number; readonly trimestre: 1 | 2 | 3 | 4 }
  | { readonly nature: 'jour'; readonly date: Date }

export const lireEcheance = (valeur: string | number): Echeance | null => {
  const texte = String(valeur)
  if (/^\d{4}$/.test(texte)) return { nature: 'annee', annee: Number(texte) }
  const trimestre = /^(\d{4})-T([1-4])$/.exec(texte)
  if (trimestre) {
    return { nature: 'trimestre', annee: Number(trimestre[1]), trimestre: Number(trimestre[2]) as 1 | 2 | 3 | 4 }
  }
  const date = dateIsoVersDate(texte)
  return date ? { nature: 'jour', date } : null
}
