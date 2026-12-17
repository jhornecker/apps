/** Modèle de checklist du comité de mise en production (UX-E37), tel que `GET /settings/production-checklist` le rend. */
export type RubriqueMepApi = 'contenu' | 'pret' | 'risques' | 'retour_arriere' | 'exploitation'
export type QuiRemplitApi = 'porteur' | 'responsable_production' | 'architecte'
export type SourceCadreApi = 'documents' | 'aucune_nc_ouverte' | 'autres_versions_meme_soir'
export type RemplissageApi = { par: 'manuel'; qui: QuiRemplitApi } | { par: 'cadre'; source: SourceCadreApi; documents: string[] }
export type PointChecklistApi = { id: string; rubrique: RubriqueMepApi; libelle: string; remplissage: RemplissageApi; actif: boolean }
export type ModeleChecklistMepApi = { version: number; points: PointChecklistApi[] }
export type VueChecklistMepApi = {
  modele: ModeleChecklistMepApi
  source: 'fichier' | 'defaut'
  erreur: string | null
  pointsCadre: string[]
  /** Geste servi : l'utilisateur peut modifier le modèle (rôle) et le fichier est valide. */
  modifiable: boolean
}
