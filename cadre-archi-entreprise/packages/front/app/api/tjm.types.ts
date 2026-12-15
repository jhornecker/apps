/**
 * Types du TJM moyen interne et externe du Paramétrage (UX-E34) : tels que `GET /daily-rates` et les écritures les rendent. Le serveur calcule la résolution
 * (équipe, puis portefeuille, puis global) et l'origine de chaque valeur ; le front ne fait que les afficher.
 */
export type NatureTjm = 'interne' | 'externe'
export type OrigineTjm = 'equipe' | 'portefeuille' | 'global'
/** Valeur propre d'un portefeuille ou d'une équipe : nul = hérite du niveau au-dessus. */
export type SurchargeTjmApi = { interne: number | null; externe: number | null }
/** Valeur résolue par le serveur, avec le niveau dont elle vient. */
export type TjmResoluApi = { valeur: number; origine: OrigineTjm }
/** Les deux TJM résolus : l'interne l'est toujours, l'externe est nul tant que le global n'est pas saisi. */
export type TjmResolusApi = { interne: TjmResoluApi; externe: TjmResoluApi | null }
/** TJM global du client : l'externe est nul tant qu'il n'est pas saisi. */
export type TjmGlobalApi = { interne: number; externe: number | null }
export type LignePortefeuilleTjmApi = { code: string; libelle: string; propre: SurchargeTjmApi; resolu: TjmResolusApi }
export type LigneEquipeTjmApi = LignePortefeuilleTjmApi & { portefeuille: string | null; active: boolean }
/** `GET /daily-rates` : les trois niveaux ; `modifiable` annonce le droit de saisie (le serveur revalide chaque écriture). */
export type LectureTjmApi = {
  global: TjmGlobalApi
  /** Ce que reçoit un niveau sans portefeuille ni valeur propre : le global, avec son origine. */
  globalResolu: TjmResolusApi
  portefeuilles: readonly LignePortefeuilleTjmApi[]
  equipes: readonly LigneEquipeTjmApi[]
  surcharges: { portefeuilles: number; equipes: number }
  modifiable: boolean
  erreur: string | null
  source: 'fichier' | 'defaut'
}
/** `GET /daily-rates/valuation` : une charge en jours valorisée par le serveur (euros entiers). */
export type ValorisationApi = {
  jours: number
  nature: NatureTjm
  unite: 'EUR'
  tjm: TjmResoluApi
  portefeuille: string | null
  equipe: string | null
  montant: number
  origineNom: string | null
  origineLibelle: string
}
/** Entrée de `definirTjmGlobal` : une clé absente est inchangée. */
export type EntreeTjmGlobal = { interne?: number; externe?: number }
/** Entrée de `definirTjmPortefeuille` et `definirTjmEquipe` : une clé absente est inchangée, `null` hérite. */
export type EntreeTjmSurcharge = { code: string; interne?: number | null; externe?: number | null }
