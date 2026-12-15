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

/**
 * Date relative (« il y a 3 j », « hier », « il y a 2 sem. ») par `Intl.RelativeTimeFormat`, au jour près : le jour de `maintenant` est « aujourd'hui ». Moins de 7 jours : en jours ;
 * moins de 5 semaines : en semaines ; moins d'un an : en mois ; au-delà : en années. Une date illisible est rendue telle quelle ; une date future est dite au futur (« dans 3 j »).
 */
export const dateRelative = (iso: string, maintenant: Date, langue: string): string => {
  const date = dateIsoVersDate(iso)
  if (date === null) return iso
  const jour = (d: Date): number => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const ecart = Math.round((jour(date) - jour(maintenant)) / 86_400_000)
  const absolu = Math.abs(ecart)
  // « aujourd'hui », « hier », « demain » seulement : au-delà « il y a 2 j » (et non « avant-hier »), comme les écrans validés.
  const f = new Intl.RelativeTimeFormat(langue, { numeric: absolu < 2 ? 'auto' : 'always', style: 'short' })
  const signe = Math.sign(ecart)
  if (absolu < 7) return f.format(ecart, 'day')
  if (absolu < 35) return f.format(signe * Math.floor(absolu / 7), 'week')
  // Mois et années en toutes lettres : l'abréviation « m. » est ambiguë.
  const l = new Intl.RelativeTimeFormat(langue, { numeric: 'always', style: 'long' })
  if (absolu < 365) return l.format(signe * Math.max(1, Math.floor(absolu / 30)), 'month')
  return l.format(signe * Math.floor(absolu / 365), 'year')
}

/** Les dates ISO d'un texte (`Instance technique du 2026-12-02`) dites au format de l'application (`02/12/2026`) ; le reste du texte est inchangé. */
export const datesIsoEnTexte = (texte: string): string => texte.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, a: string, mo: string, j: string) => (dateIsoVersDate(m) === null ? m : `${j}/${mo}/${a}`))

/** Un titre d'objet tel que l'écran le dit : dates ISO au format de l'application et « Design Authority » avec ses majuscules (les jeux de démo écrivent « Design authority »). */
export const titreLisible = (titre: string): string => datesIsoEnTexte(titre).replace(/\bDesign authority\b/g, 'Design Authority')
