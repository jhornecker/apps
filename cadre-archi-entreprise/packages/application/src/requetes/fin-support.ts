import { libelleNiveauFinSupport } from './libelles-sortie.ts'
import { critereFinDeSupport, finDeSupportApplication, type DateIso, type NiveauFinDeSupport, type Technologie } from '@cadre/domaine'
import type { Objet } from '@cadre/domaine'

type Application = Extract<Objet, { type: 'application' }>

/** Fin de support d'une application telle que la liste, la fiche et l'assistant la rendent : une seule source, la version de technologie (RG-TEC-07). */
export type FinSupportLigne = {
  /** Date de fin retenue ; nulle quand la fin est atteinte sans date. */
  readonly le: DateIso | null
  /** Calculé à la date du jour : fin atteinte sans date, ou date de fin dépassée (jamais le seul drapeau stocké). */
  readonly atteinte: boolean
  /** Niveau à la date du jour : `supportee`, `moins_de_2_ans` ou `hors_support` (RG-CRI-03). */
  readonly niveau: NiveauFinDeSupport | null
  /** Le niveau en clair (« hors support », « fin de support dans moins de 2 ans ») : à citer à la place du code. */
  readonly niveauLibelle: string | null
  /** Le délai restant en clair (« dans 3 mois », « il y a 2 ans »), calculé par le serveur à la date du jour : « moins de 2 ans » n'est qu'un cran, pas une durée ; à citer avec la date. */
  readonly delaiLibelle: string | null
  /** Technologie dont une version fixe la fin ; nulle pour le repli sur l'année saisie. */
  readonly technologie: { readonly id: string; readonly titre: string } | null
}

/** Mois entiers entre deux dates ISO (AAAA-MM-JJ), le jour du mois comptant : positif si `vers` est après `de`. */
const moisEntre = (de: string, vers: string): number => {
  const m = (Number(vers.slice(0, 4)) - Number(de.slice(0, 4))) * 12 + Number(vers.slice(5, 7)) - Number(de.slice(5, 7))
  return m > 0 && Number(vers.slice(8, 10)) < Number(de.slice(8, 10)) ? m - 1 : m < 0 && Number(vers.slice(8, 10)) > Number(de.slice(8, 10)) ? m + 1 : m
}
export const delaiEnClair = (fin: string, aujourdhui: string): string => {
  if (fin === aujourdhui) return "aujourd'hui"
  const futur = fin > aujourdhui
  const mois = Math.abs(futur ? moisEntre(aujourdhui, fin) : moisEntre(fin, aujourdhui))
  const duree = mois < 1 ? "moins d'un mois" : mois < 24 ? `${String(mois)} mois` : `${String(Math.floor(mois / 12))} ans`
  return futur ? `dans ${duree}` : `depuis ${duree}`
}

/**
 * Rejeu du 16 décembre (Q25) : la synthèse disait « dans environ 3 mois » et le tableau « moins de 2 ans » pour la même fin de support. Le niveau en clair porte le délai quand la date
 * est connue : « fin de support dans 3 mois » ; un seul libellé, calculé ici, pour la liste, la fiche et l'assistant.
 */
export const niveauEnClair = (niveau: NiveauFinDeSupport | null, delai: string | null): string | null =>
  niveau === 'moins_de_2_ans' && delai !== null ? `fin de support ${delai}` : libelleNiveauFinSupport(niveau)

/** Fin de support d'une application, calculée à la date du jour ; `null` sans aucune date (ni version de technologie, ni année saisie). */
export const finSupportDe = (app: Application, technologies: readonly Technologie[], aujourdhui: DateIso): FinSupportLigne | null => {
  const fin = finDeSupportApplication(app, technologies)
  if (fin === null) return null
  const niveau = critereFinDeSupport(fin, aujourdhui)
  const delai = fin.le === null ? null : delaiEnClair(fin.le, aujourdhui)
  const idTechnologie = fin.ref?.split(':')[0]
  const technologie = technologies.find((t) => t.id === idTechnologie)
  return { le: fin.le, atteinte: niveau === 'hors_support', niveau, niveauLibelle: niveauEnClair(niveau, delai), delaiLibelle: delai, technologie: technologie === undefined ? null : { id: technologie.id, titre: technologie.titre } }
}
