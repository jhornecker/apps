import type { CouleurStatut } from '~/utils/statuts'

/** Formes lues sur l'API d'idéation (`/idees`) : le front affiche ce que le serveur rend, il ne calcule ni vote ni droit. */
export type EnjeuIdee = { id: string; titre: string; niveau: string }
export type GainsIdee = { texte: string | null; montantAnnuel: number | null }
export type StatutIdee = 'a_l_etude' | 'incorporee' | 'ecartee' | 'archivee'
export type PersonneIdee = { nom: string; direction: string | null }
/** Nom et direction des personnes citées, par identifiant ; une personne absente se montre par son identifiant. */
export type PersonnesIdees = Record<string, PersonneIdee>
export type ArchiveIdee = { motif: 'manuel' | 'expiration'; statutAvant: Exclude<StatutIdee, 'archivee'>; par: string; le: string }
export type EcartIdee = { motif: string; explication: string | null; rattacheeA: string | null; le: string }
export type LigneIdee = {
  id: string; titre: string; statut: StatutIdee; demandeur: string; enjeux: EnjeuIdee[]; gains: GainsIdee | null; votes: number; aVote: boolean
  commentaires: number; deposeeLe: string; portefeuille: string | null; initiative: string | null; ecart: EcartIdee | null
  expiration: string | null; archive: ArchiveIdee | null
}
export type SortieListeIdees = {
  lignes: LigneIdee[]; compteurs: { a_l_etude: number; incorporee: number; ecartee: number; archivee: number }; ongletArchivees: boolean; personnes: PersonnesIdees
  matchs: number; tronquee: boolean; peutDeposer: boolean
}
export type GesteIdee = { permis: boolean; raison: 'role' | 'statut' | 'perimetre' | 'sans_perimetre' | 'incorporee' | null }
export type CommentaireIdee = { auteur: string; date: string; texte: string; role: 'architecte' | 'gouvernance' | null }
export type FicheIdee = {
  idee: {
    id: string; titre: string; statut: StatutIdee; corps: string; gains: GainsIdee | null; portefeuille: string | null; portefeuilleLibelle: string | null; liensDocuments: { libelle: string; url: string }[]
    documents: { nom: string; chemin: string; type: string }[]; visuel: string | null; enjeux: EnjeuIdee[]; demandeur: string; deposeeLe: string; derniereActivite: string
    votes: number; aVote: boolean; commentaires: CommentaireIdee[]
    incorporation: { initiative: string; titre: string | null; par: string; le: string; ouvrable: boolean } | null
    ecart: (EcartIdee & { par: string; rattacheeTitre: string | null }) | null
    expiration: string | null; archive: ArchiveIdee | null
  }
  gestes: { modifier: boolean; soutenir: boolean; commenter: boolean; incorporer: GesteIdee; ecarter: GesteIdee; remettreALEtude: GesteIdee; archiver: GesteIdee; restaurer: GesteIdee; supprimer: GesteIdee }
  portefeuillesProposes: { code: string; libelle: string }[]
  categories: string[]
  motifsEcart: string[]
  rattachables: { id: string; titre: string }[]
  personnes: PersonnesIdees
}
export type CarteIdee = { id: string; titre: string; ligne: string; visuel: string | null; incorporer: boolean; expiration: string | null }
export type MatchIdee = { id: string; titre: string; ligne: string; visuel: string | null; affinite: number | null; votes: number; enjeux: EnjeuIdee[]; portefeuille: string | null }

/** Couleur de la pastille de statut d'une idée (le libellé vient de `ideation.statut.*`). */
export const COULEUR_STATUT_IDEE: Readonly<Record<StatutIdee, CouleurStatut>> = { a_l_etude: 'attente', incorporee: 'conforme', ecartee: 'brouillon', archivee: 'brouillon' }

export type FiltresIdees = { statut: StatutIdee; tri: 'votes' | 'recentes' | 'commentaires'; enjeu: string; recherche: string }

/** Chemin de lecture de la liste : seuls les filtres renseignés partent. */
export const cheminListe = (f: FiltresIdees): string => {
  const p = new URLSearchParams({ statut: f.statut, tri: f.tri })
  if (f.enjeu !== '') p.set('enjeu', f.enjeu)
  if (f.recherche.trim() !== '') p.set('recherche', f.recherche.trim())
  return `idees?${p.toString()}`
}

/** Chemin d'un document ou du visuel d'une idée (octets servis par le serveur, lus en blob). */
export const cheminDocumentIdee = (id: string, chemin: string): string => `/api/idees/${encodeURIComponent(id)}/documents?chemin=${encodeURIComponent(chemin)}`

/** Nom à afficher d'une personne : celui que le serveur a servi, sinon son identifiant. */
export const nomPersonne = (personnes: PersonnesIdees, id: string): string => personnes[id]?.nom ?? id
export const directionPersonne = (personnes: PersonnesIdees, id: string): string | null => personnes[id]?.direction ?? null

/** Réglages de durée de vie (Paramétrage › Idées), tels que le serveur les sert. */
export type ReglagesIdeesApi = {
  reglages: { dureeVieJours: number; rappelJours: number }
  erreur: string | null
  source: 'fichier' | 'defaut'
  bornes: { dureeMin: number; dureeMax: number; rappelMin: number; rappelMax: number }
}
