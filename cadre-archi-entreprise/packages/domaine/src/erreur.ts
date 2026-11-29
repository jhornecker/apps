import type { AdrId, IniId, NcId, TypeObjet } from './id.ts'

/**
 * Erreurs métier : codes neutres et paramètres, jamais de libellé (les textes sont dans les fichiers de langue).
 * Elles sont **retournées** (`Result`), jamais levées.
 */
export type ErreurMetier =
  | { readonly code: 'validation'; readonly chemin: string; readonly detail: string }
  | { readonly code: 'objet_introuvable'; readonly id: string }
  | { readonly code: 'non_authentifie' }
  | { readonly code: 'non_autorise'; readonly usecase: string }
  | { readonly code: 'transition_interdite'; readonly type: TypeObjet; readonly de: string; readonly vers: string }
  | { readonly code: 'lien_couple_interdit'; readonly source: TypeObjet; readonly lien: string; readonly cible: string }
  | { readonly code: 'lien_vers_soi_meme'; readonly lien: string; readonly cible: string }
  | { readonly code: 'lien_en_double'; readonly lien: string; readonly cible: string }
  | { readonly code: 'adr_bloquant_non_tranche'; readonly initiative: IniId; readonly adrs: readonly AdrId[] }
  | { readonly code: 'nc_acceptee_sans_adr'; readonly nc: NcId }
  | { readonly code: 'nc_remediation_sans_gap'; readonly nc: NcId }
  | { readonly code: 'initiative_transitoire_sans_echeance'; readonly initiative: IniId }
  | { readonly code: 'objet_deja_existant'; readonly id: string }
  | { readonly code: 'piece_jointe_refusee'; readonly raison: 'type' | 'taille' | 'vide' | 'nom' }
  /** L'objet est dans un état qui ne permet pas la commande (statut final, issue déjà donnée…). */
  | { readonly code: 'etat_incompatible'; readonly id: string; readonly statut: string }

export type CodeErreur = ErreurMetier['code']
