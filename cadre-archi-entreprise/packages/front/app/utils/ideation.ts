import type { CouleurStatut } from '~/utils/statuts'
import type { StatutIdee, PersonnesIdees, FiltresIdees } from '~/api/idees.types'

export type { EnjeuIdee, GainsIdee, StatutIdee, PersonneIdee, PersonnesIdees, ArchiveIdee, EcartIdee, LigneIdee, SortieListeIdees, GesteIdee, CommentaireIdee, FicheIdee, CarteIdee, MatchIdee, FiltresIdees, ReglagesIdeesApi } from '~/api/idees.types'



/** Couleur de la pastille de statut d'une idée (le libellé vient de `ideation.statut.*`). */
export const COULEUR_STATUT_IDEE: Readonly<Record<StatutIdee, CouleurStatut>> = { a_l_etude: 'attente', incorporee: 'conforme', ecartee: 'brouillon', archivee: 'brouillon' }


/** Paramètres de lecture de la liste : seuls les filtres renseignés partent. */
export const cheminListe = (f: FiltresIdees): string => {
  const p = new URLSearchParams({ statut: f.statut, tri: f.tri })
  if (f.enjeu !== '') p.set('enjeu', f.enjeu)
  if (f.recherche.trim() !== '') p.set('recherche', f.recherche.trim())
  return p.toString()
}

/** Chemin d'un document ou du visuel d'une idée (octets servis par le serveur, lus en blob). */
export const cheminDocumentIdee = (id: string, chemin: string): string => `/api/idees/${encodeURIComponent(id)}/documents?chemin=${encodeURIComponent(chemin)}`

/** Nom à afficher d'une personne : celui que le serveur a servi, sinon son identifiant. */
export const nomPersonne = (personnes: PersonnesIdees, id: string): string => personnes[id]?.nom ?? id
export const directionPersonne = (personnes: PersonnesIdees, id: string): string | null => personnes[id]?.direction ?? null
