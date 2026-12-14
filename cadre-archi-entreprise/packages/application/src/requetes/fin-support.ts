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
  /** Technologie dont une version fixe la fin ; nulle pour le repli sur l'année saisie. */
  readonly technologie: { readonly id: string; readonly titre: string } | null
}

/** Fin de support d'une application, calculée à la date du jour ; `null` sans aucune date (ni version de technologie, ni année saisie). */
export const finSupportDe = (app: Application, technologies: readonly Technologie[], aujourdhui: DateIso): FinSupportLigne | null => {
  const fin = finDeSupportApplication(app, technologies)
  if (fin === null) return null
  const niveau = critereFinDeSupport(fin, aujourdhui)
  const idTechnologie = fin.ref?.split(':')[0]
  const technologie = technologies.find((t) => t.id === idTechnologie)
  return { le: fin.le, atteinte: niveau === 'hors_support', niveau, niveauLibelle: libelleNiveauFinSupport(niveau), technologie: technologie === undefined ? null : { id: technologie.id, titre: technologie.titre } }
}
