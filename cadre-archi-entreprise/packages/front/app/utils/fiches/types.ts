import type { TypeObjet } from '~/composables/useI18nStatut'
import type { HierarchieApi } from '~/utils/capacites'
import type { NomsApi } from '~/utils/personnes'

/** Forme de la réponse de `GET /objets/:id` (LireFiche) telle que le front la lit : le contrat complet est côté API. */
export type ResumeApi = { id: string; type: TypeObjet; titre: string; statut: string; /** Statuts choisissables d'un clic sur la pastille (vide ou absent : non modifiable). */ statutsAtteignables?: readonly string[]; /** Champs modifiables sur place par cet utilisateur (listes). */ modifiable?: readonly string[] }
export type LienApi = { type: string; cible: string } & Record<string, unknown>
export type CommentaireApi = { auteur: string; date: string; source: string; texte: string }
export type PieceJointeApi = { nom: string; chemin: string; type?: string; ajoutePar: string; date: string }
export type ObjetApi = {
  id: string
  type: TypeObjet
  titre: string
  statut: string
  corps?: string
  commentaires?: readonly CommentaireApi[]
  piecesJointes?: readonly PieceJointeApi[]
} & Record<string, unknown>
export type FicheApi = {
  objet: ObjetApi
  /** `criticite` et `time` : lus par le serveur sur l'application d'un lien `touche` d'une initiative (aucune relecture par application). */
  sortants: readonly { lien: LienApi; cible: ResumeApi | null; criticite?: string | null; time?: string | null }[]
  entrants: readonly { source: ResumeApi; lien: LienApi }[]
  /** Champs que l'utilisateur peut modifier maintenant (liste blanche du serveur) ; vide ou absent : lecture seule. */
  modifiable?: readonly string[]
  /** Statuts que l'utilisateur peut choisir d'un clic sur le statut ; vide ou absent : pas de menu. */
  statutsAtteignables?: readonly string[]
  /** Liens que l'utilisateur peut ajouter ou retirer maintenant (type de lien, types de cibles) ; vide ou absent : listes en lecture seule. */
  liensGerables?: readonly { lien: string; cibles: readonly TypeObjet[] }[]
  /** Place d'une capacité dans l'arborescence POS ; `null` pour les autres types. */
  hierarchie?: HierarchieApi | null
  /** Empreinte du contenu, renvoyée à `modifierObjet` pour détecter une modification concurrente. */
  empreinte?: string
  /** Noms des personnes citées par la fiche (commentaires, pièces jointes, décision) ; un identifiant inconnu en est absent. */
  noms?: NomsApi
  /** Initiative seulement : début, durée, fin calculée par le serveur (`null` pour un autre type). */
  calendrier?: CalendrierApi | null
  /** Initiative seulement : taille, charge interne et accompagnement calculés par Cadre ; objet vide sans Budget ni exercice. */
  calcules?: CalculesApi | null
  /** Initiative seulement : maturité du chiffrage (code neutre). */
  maturiteChiffrage?: string | null
  /** Initiative seulement : réponses de qualification déduites de la fiche (sponsor, nature), jamais stockées. */
  qualificationDeduite?: { sponsor?: string; nature?: string } | null
  /** UX-E32 : état de chaque champ suivi, rendu par le serveur. */
  etats?: Record<string, unknown> | null
  /** UX-E42 : liens de l'objet vers un enjeu déprécié (alerte non bloquante, calculée par le serveur). */
  alertesLiens?: readonly AlerteLienApi[]
  /** Application seulement : la seule fin de support de l'application, calculée par le serveur (version de technologie la plus proche, sinon l'année saisie). */
  finDeSupport?: FinDeSupportApi | null
  /** UX-E42, enjeu seulement : gestes permis (déprécier, rétablir, supprimer) ; `null` pour un autre type. */
  gestesEnjeu?: GestesEnjeuApi | null
  /** Règle seulement : applications qui la notent (rejeu 19/12, B3). */
  notations?: readonly { application: string; titre: string; niveau: string }[] | null
  /** UX-E42-F06, enjeu déprécié seulement : données de l'état (date, auteur, motif) pour le bandeau ; `null` sinon. */
  depreciation?: DepreciationFicheApi | null
}
export type DepreciationFicheApi = { le: string; par: string; motif: string }
export type AlerteLienApi = { lien: string; cible: string; titre: string; code: string | null; depreciele: string; motif: string }
export type GestesEnjeuApi = { deprecier: boolean; retablir: boolean; supprimer: boolean }
/** Calendrier d'une initiative tel que le serveur le calcule (fin jamais saisie). */
export type CalendrierApi = { debut: string | null; duree: number; fin: string | null; provisoire: boolean; lotsFinissentLe: string | null }
export type CalculesApi = { chargeInterneJh?: number; chargeTransverseJh?: number; coutDemande?: number; taille?: string; accompagnementPct?: number }

/** Façon d'afficher une valeur : l'affichage traduit les codes et formate dates et nombres (Intl). */
export type FormatChamp = 'texte' | 'code' | 'date' | 'nombre' | 'annee' | 'echeance' | 'liste' | 'note5' | 'note10' | 'oui_non' | 'modification' | 'portefeuille' | 'origine'

/** Un champ à afficher : `cle` dans l'objet (ou dans le lien) ; `code` = espace de traduction des codes neutres. */
export type ChampConfig = { cle: string; format: FormatChamp; code?: string }

/** Une section de liens : quel type de lien, dans quel sens, vers quels types, avec quelles colonnes d'attributs de lien. */
export type SectionConfig = {
  cle: string
  sens: 'sortant' | 'entrant'
  type: string
  cibles?: readonly TypeObjet[]
  colonnes?: readonly ChampConfig[]
}

export type ConfigFiche = {
  bandeau: readonly ChampConfig[]
  attributs: readonly ChampConfig[]
  sections: readonly SectionConfig[]
}

export type Valeur = string | number | boolean | null | undefined | readonly string[]
export type ChampVue = ChampConfig & { valeur: Valeur }
export type LigneLienVue = { id: string; type: TypeObjet | undefined; titre: string | null; statut: string | null; atteignables: readonly string[]; /** Le lien tel que le serveur le porte (tous ses attributs), pour le mettre à jour sur place. */ lien: LienApi; champs: readonly ChampVue[]; /** Application touchée : criticité et TIME rendus avec le lien par le serveur (aucune relecture). */ application?: { criticite: string | null; time: string | null } }
/** `gerable` : la liste peut recevoir et perdre des liens (type de lien et types de cibles admis). Seules les listes sortantes le sont. */
export type SectionVue = { cle: string; sens: 'sortant' | 'entrant'; colonnes: readonly ChampConfig[]; lignes: readonly LigneLienVue[]; gerable?: { lien: string; cibles: readonly TypeObjet[]; inverse?: boolean } }
export type GroupeCiteVue = { type: TypeObjet; lignes: readonly LigneLienVue[] }
export type FinDeSupportApi = { le: string | null; atteinte: boolean; niveau: string | null; niveauLibelle: string | null; delaiLibelle: string | null; technologie: { id: string; titre: string } | null }
export type FicheVue = {
  statutsAtteignables: readonly string[]
  id: string
  type: TypeObjet
  titre: string
  statut: string
  bandeau: readonly ChampVue[]
  attributs: readonly ChampVue[]
  corps: string | null
  sections: readonly SectionVue[]
  citePar: readonly GroupeCiteVue[]
  commentaires: readonly CommentaireApi[]
  piecesJointes: readonly PieceJointeApi[]
  /** Objet tel que reçu (champs propres au type, pour les onglets spécifiques). */
  brut: ObjetApi
  modifiable: readonly string[]
  empreinte: string | null
  /** Noms des personnes citées par la fiche ; vide si l'annuaire n'en rend aucun. */
  noms?: NomsApi
  /** Ancêtres et enfants d'une capacité ; `null` pour les autres types. */
  hierarchie: HierarchieApi | null
  /** Initiative : calendrier, valeurs calculées, maturité et réponses déduites, tels que le serveur les rend. */
  calendrier?: CalendrierApi | null
  calcules?: CalculesApi
  maturiteChiffrage?: string | null
  qualificationDeduite?: { sponsor?: string; nature?: string }
  etats?: Record<string, unknown> | null
  /** UX-E42 : alertes « lien vers un enjeu déprécié » et gestes de dépréciation d'un enjeu, tels que le serveur les rend. */
  alertesLiens?: readonly AlerteLienApi[]
  finDeSupport?: FinDeSupportApi | null
  gestesEnjeu?: GestesEnjeuApi | null
  /** Règle seulement : applications qui la notent (rejeu 19/12, B3). */
  notations?: readonly { application: string; titre: string; niveau: string }[] | null
  depreciation?: DepreciationFicheApi | null
}
