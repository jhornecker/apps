// Types de réponse du domaine « idees » : déplacés de `utils/ideation.ts` (LLD clients d'API § 2.2). Aucune règle ici.

/** Formes lues sur l'API d'idéation (`/idees`) : le front affiche ce que le serveur rend, il ne calcule ni vote ni droit. */
export type EnjeuIdee = { id: string; titre: string; niveau: string }
export type GainsIdee = { texte: string | null; montantAnnuel: number | null }
export type StatutIdee = 'a_l_etude' | 'incorporee' | 'ecartee' | 'archivee'
export type PersonneIdee = { nom: string; direction: string | null }
/** Nom et direction des personnes citées, par identifiant ; une personne absente se montre par son identifiant. */
export type PersonnesIdees = Record<string, PersonneIdee>
export type ArchiveIdee = { motif: 'manuel' | 'expiration' | 'fusion'; statutAvant: Exclude<StatutIdee, 'archivee'>; par: string; le: string }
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
export type GesteAnnulerFusion = { permis: boolean; raison: 'role' | 'statut' | 'perimetre' | 'sans_perimetre' | 'delai' | 'fusion_non_annulable' | null }
/** `origine` : l'idée d'où vient le commentaire quand elle a été fusionnée dans celle-ci. */
export type CommentaireIdee = { auteur: string; date: string; texte: string; role: 'architecte' | 'gouvernance' | null; origine: string | null }
export type FusionIdee = { dans: string; titre: string | null; le: string; par: string; annulableJusquau: string; annulable: boolean }
export type FicheIdee = {
  idee: {
    id: string; titre: string; statut: StatutIdee; corps: string; gains: GainsIdee | null; portefeuille: string | null; portefeuilleLibelle: string | null; liensDocuments: { libelle: string; url: string }[]
    documents: { nom: string; chemin: string; type: string; origine: string | null }[]; visuel: string | null; enjeux: EnjeuIdee[]; demandeur: string; deposeeLe: string; derniereActivite: string
    votes: number; aVote: boolean; commentaires: CommentaireIdee[]
    incorporation: { initiative: string; titre: string | null; par: string; le: string; ouvrable: boolean } | null
    ecart: (EcartIdee & { par: string; rattacheeTitre: string | null }) | null
    expiration: string | null; archive: ArchiveIdee | null
    fusionnees: { id: string; titre: string }[]; fusion: FusionIdee | null
  }
  gestes: { modifier: boolean; soutenir: boolean; commenter: boolean; incorporer: GesteIdee; ecarter: GesteIdee; remettreALEtude: GesteIdee; archiver: GesteIdee; restaurer: GesteIdee; supprimer: GesteIdee; annulerFusion: GesteAnnulerFusion }
  portefeuillesProposes: { code: string; libelle: string }[]
  categories: string[]
  motifsEcart: string[]
  rattachables: { id: string; titre: string }[]
  personnes: PersonnesIdees
}
export type CarteIdee = { id: string; titre: string; ligne: string; visuel: string | null; incorporer: boolean; expiration: string | null }
export type MatchIdee = { id: string; titre: string; ligne: string; visuel: string | null; affinite: number | null; votes: number; enjeux: EnjeuIdee[]; portefeuille: string | null }
export type FiltresIdees = { statut: StatutIdee; tri: 'votes' | 'recentes' | 'commentaires'; enjeu: string; recherche: string }
/** Réglages de durée de vie (Paramétrage › Idées), tels que le serveur les sert. */
export type ReglagesIdeesApi = {
  reglages: { dureeVieJours: number; rappelJours: number }
  erreur: string | null
  source: 'fichier' | 'defaut'
  bornes: { dureeMin: number; dureeMax: number; rappelMin: number; rappelMax: number }
}
