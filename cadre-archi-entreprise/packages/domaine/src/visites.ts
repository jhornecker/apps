import { z } from 'zod'
import { IdUtilisateurPerimetre } from './perimetres.ts'
import { ajouterJours, DateIso } from './temps.ts'

// Dernière visite du Flash (LLD docs/lld/flash-profil.md, 2.5, RG-FLP-06) : `parametrage/visites.json`, deux dates par personne (identifiant de l'IdP).

/** Jours retirés à aujourd'hui quand la personne n'a jamais été notée. */
export const DERNIERE_VISITE_PAR_DEFAUT_JOURS = 7
/** Un fichier de visites est minuscule : une entrée par personne. */
export const VISITES_BORNES = { utilisateurs: 10000 } as const

/** Les deux dernières visites d'une personne : `courante` (la plus récente notée), `precedente` (celle d'avant, absente à la première). */
export const VisiteUtilisateur = z.strictObject({ precedente: DateIso.nullable(), courante: DateIso })
export type VisiteUtilisateur = z.infer<typeof VisiteUtilisateur>

/** `parametrage/visites.json` : identifiant de l'IdP → visites. Fichier absent : aucune visite. */
export const VisitesParUtilisateur = z
  .record(IdUtilisateurPerimetre, VisiteUtilisateur)
  .refine((v) => Object.keys(v).length <= VISITES_BORNES.utilisateurs, { message: 'trop_de_visites' })
export type VisitesParUtilisateur = z.infer<typeof VisitesParUtilisateur>

/** Entrée de la commande `noterVisite` : aucune (le jour vient de l'horloge, la personne de la session). */
export const EntreeNoterVisite = z.strictObject({})

/** Sortie de la commande `noterVisite` : le jour noté. */
export const SortieNoterVisite = z.strictObject({ jour: DateIso })
export type SortieNoterVisite = z.infer<typeof SortieNoterVisite>

/**
 * Note la visite du jour : si `courante < jour`, `precedente ← courante` et `courante ← jour` ; sinon rien (plusieurs visites le même jour ne vident pas
 * « depuis votre dernière visite »). Première visite : `precedente` reste nulle.
 */
export const noterVisite = (etat: VisiteUtilisateur | null, jour: DateIso): VisiteUtilisateur => {
  if (etat === null) return { precedente: null, courante: jour }
  return etat.courante < jour ? { precedente: etat.courante, courante: jour } : etat
}

/** « Depuis votre dernière visite » : la visite précédente, sinon aujourd'hui moins 7 jours. */
export const derniereVisite = (etat: VisiteUtilisateur | null, aujourdhui: DateIso): DateIso =>
  etat?.precedente ?? ajouterJours(aujourdhui, -DERNIERE_VISITE_PAR_DEFAUT_JOURS)
