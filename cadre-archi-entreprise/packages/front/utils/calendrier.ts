import { dateIsoVersDate, dateVersIsoLocale } from '~/utils/dates'

/**
 * Géométrie d'affichage du calendrier des instances : quelles dates une semaine de travail ou un mois montre, comment on navigue, comment on
 * range les séances par jour. Rien de métier ici : la liste des séances et la fenêtre des 30 jours viennent du serveur (`GET /agenda`, `GET /agenda/echeances`).
 */
export type VueCalendrier = 'semaine' | 'mois'
export type CaseMois = { readonly iso: string; readonly dansMois: boolean }

export const VUES_CALENDRIER: readonly VueCalendrier[] = ['semaine', 'mois']

/** Vue lue dans l'URL (`?vue=`) : la semaine de travail par défaut. */
export const vueDeUrl = (valeur: unknown): VueCalendrier => (valeur === 'mois' ? 'mois' : 'semaine')

/** Jour de référence lu dans l'URL (`?date=`) : une date ISO réelle, sinon le repli (le jour du serveur). */
export const dateDeUrl = (valeur: unknown, repli: string): string => (typeof valeur === 'string' && dateIsoVersDate(valeur) !== null ? valeur : repli)

const ajouter = (iso: string, jours: number): string => {
  const d = dateIsoVersDate(iso) ?? new Date(NaN)
  d.setDate(d.getDate() + jours)
  return dateVersIsoLocale(d)
}
/** 0 pour le lundi, 6 pour le dimanche (la semaine française commence le lundi). */
const rangDansSemaine = (iso: string): number => ((dateIsoVersDate(iso)?.getDay() ?? 1) + 6) % 7

/** Lundi de la semaine qui contient le jour. */
export const lundiDe = (iso: string): string => ajouter(iso, -rangDansSemaine(iso))

/** Semaine de travail : du lundi au vendredi. Un samedi ou un dimanche, on montre la semaine de travail qui suit (comme un agenda de bureau). */
export const semaineTravail = (iso: string): readonly string[] => {
  const rang = rangDansSemaine(iso)
  const lundi = rang >= 5 ? ajouter(iso, 7 - rang) : ajouter(iso, -rang)
  return [0, 1, 2, 3, 4].map((n) => ajouter(lundi, n))
}

/** Grille du mois : des semaines complètes du lundi au dimanche, les jours des mois voisins marqués `dansMois: false`. */
export const grilleMois = (iso: string): readonly (readonly CaseMois[])[] => {
  const mois = iso.slice(0, 7)
  const premier = `${mois}-01`
  const dernier = dateVersIsoLocale(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0))
  const semaines: CaseMois[][] = []
  for (let debut = lundiDe(premier); debut <= dernier; debut = ajouter(debut, 7)) {
    semaines.push([0, 1, 2, 3, 4, 5, 6].map((n) => ({ iso: ajouter(debut, n), dansMois: ajouter(debut, n).startsWith(mois) })))
  }
  return semaines
}

/** Période précédente (`-1`) ou suivante (`1`) : une semaine, ou un mois (le quantième est ramené au dernier jour d'un mois plus court). */
export const decalerPeriode = (vue: VueCalendrier, iso: string, sens: -1 | 1): string => {
  if (vue === 'semaine') return ajouter(iso, 7 * sens)
  const d = dateIsoVersDate(iso) ?? new Date(NaN)
  const cible = new Date(d.getFullYear(), d.getMonth() + sens, 1)
  const dernierJour = new Date(cible.getFullYear(), cible.getMonth() + 1, 0).getDate()
  cible.setDate(Math.min(d.getDate(), dernierJour))
  return dateVersIsoLocale(cible)
}

/** Les jours que montre la vue pour ce jour de référence, à plat (cadrage d'une période : première et dernière date affichées). */
export const joursAffiches = (vue: VueCalendrier, iso: string): readonly string[] => (vue === 'semaine' ? semaineTravail(iso) : grilleMois(iso).flat().map((c) => c.iso))

/**
 * Range des séances par jour. Les agendas arrivent instance par instance : on trie ici par date puis par ID (ordre stable, comme le serveur),
 * ce qui donne dans chaque jour les séances par ID.
 */
export const parJour = <T extends { readonly id: string; readonly date: string }>(seances: readonly T[]): ReadonlyMap<string, readonly T[]> => {
  const m = new Map<string, T[]>()
  for (const s of seances.toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) m.set(s.date, [...(m.get(s.date) ?? []), s])
  return m
}
