// Types de réponse du domaine « mep » (mises en production, comité) : déplacés de `utils/mep.ts` (LLD clients d'API § 2.2). Aucune règle ici.
import type { DecisionComite, EtatRelease, TypeDocument } from '~/utils/mep'
import type { NomsApi } from '~/utils/personnes'

export type EtatPointApi = 'fait' | 'manque' | 'na'
export type RubriqueMepApi = 'contenu' | 'pret' | 'risques' | 'retour_arriere' | 'exploitation'
/** Une ligne de la fiche de passage, calculée par le serveur (`marquable` : le geste est permis à cette personne). */
export type LigneFicheApi = {
  cle: string; rubrique: RubriqueMepApi; libelle: string; etat: EtatPointApi | 'signal'; note: string; source: 'cadre' | 'manuel' | 'ajout'; marqueEnSeance: boolean
  document: TypeDocument | null; lien: { url: string; libelle: string } | null; detail: string[]; nonLisibles: number; par: string | null; le: string | null; marquable: boolean
}
export type ReserveApi = { libelle: string; responsable: string | { annuaire: string }; echeance: string; statut: 'a_faire' | 'fait' }
export type FicheApi = {
  lignes: LigneFicheApi[]; compteurs: { faits: number; total: number; na: number }; versionModele: number; figee: boolean; anterieure: boolean
  reserves: ReserveApi[]; gestes: { marquer: boolean; ajouterEntree: boolean }
}

export type ReleaseApi = {
  id: string; initiative: string; titreInitiative: string; lot: string | null; titreLot: string | null; version: string
  prevue: string | null; reelle: string | null; seance: string | null; dateSeance: string | null; decision: DecisionComite | null
  commentaire: string; heureBascule: string | null; fiche: FicheApi | null; ncs: NcApi[]; documents: { type: TypeDocument; fourni: boolean }[]; nc: string | null
  /** Servis par le serveur : le front ne les déduit pas. */
  etat: EtatRelease; inscriptible: boolean; decidable: boolean; retirable: boolean; passages: number
}
export type DocumentApi = { type: TypeDocument; lien: { url: string; libelle: string; par: string; le: string } | null }
export type NcApi = { id: string; initiative: string; release: string | null; intitule: string; description: string; bloquante: boolean; levee: boolean }
export type SeanceMepApi = { id: string; date: string; statut?: string }
export type GestesInitiativeMepApi = { documents: boolean; releases: boolean; inscrire: boolean; ncs: boolean }
export type VueInitiativeMepApi = {
  documents: DocumentApi[]; releases: ReleaseApi[]; ncs: NcApi[]; lots: { id: string; titre: string }[]; seances: SeanceMepApi[]
  /** Non-conformité bloquante qui refuse toute inscription de l'initiative (RG-MEP-042), ou `null`. */
  bloqueePar: string | null
  /** Alertes non bloquantes (Q4) : un des trois documents manque. */
  alertes: 'documents_gouvernance_manquants'[]
  gestes: GestesInitiativeMepApi
}
export type VueSeanceApi = { seance: SeanceMepApi; releases: ReleaseApi[]; inscriptibles: ReleaseApi[]; gestes: { inscrire: boolean; decider: boolean; demarrer: boolean; clore: boolean }; compteurs: { inscrites: number; jugees: number }; noms: NomsApi }
