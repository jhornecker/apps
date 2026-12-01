/**
 * Priorisation (L4-E05) : formes de l'API et aides de présentation. Aucune règle de gestion : le serveur calcule le plafond, les alertes,
 * les changements et le WSJF ; ici, des libellés et de l'ordre d'affichage.
 */
export type PrioriteApi = 'p1' | 'p2' | 'p3'
export const PRIORITES: readonly PrioriteApi[] = ['p1', 'p2', 'p3']

export type NotesWsjfApi = { valeurMetier: number | null; urgence: number | null; reductionRisque: number | null; taille: number | null }
/** Échelle courte des notes du WSJF, la même que celle du serveur. */
export const ECHELLE_WSJF: readonly number[] = [1, 2, 3, 5, 8]

export type AlerteRangApi = 'rang_hors_p1' | 'rang_en_double'
export type LignePriorisationApi = {
  id: string
  titre: string
  statut: string
  portefeuille: string | null
  origine: string | null
  priorite: PrioriteApi
  rang: number | null
  valeur: { nature: readonly string[]; valeurAttendue: string | null }
  cout: { build: number; runAnnuel: number; devise: string } | null
  periode: { debut: string; fin: string } | null
  dependances: { recues: number; emises: number }
  scoreAdherence: number
  decisionsBloquantes: number
  wsjf: { notes: NotesWsjfApi | null; coutDuRetard: number | null; score: number | null }
  alertes: readonly AlerteRangApi[]
}
export type DeclasseApi = { id: string; priorite: 'p2' | 'p3' }
export type NatureChangementApi = 'classee' | 'monte' | 'descend' | 'declassee' | 'promue'
export type ChangementApi = { id: string; nature: NatureChangementApi; avant: { priorite: PrioriteApi; rang: number | null }; apres: { priorite: PrioriteApi; rang: number | null } }
export type AlerteClassementApi = { code: 'classee_avant_prerequis' | 'conflit_cote_a_cote'; id: string; avec: string }
export type PlafondApi = { portefeuille: string; plafond: number; nombre: number; depasse: boolean; excedent: number }
export type VuePriorisationApi = {
  portefeuille: string
  portefeuilles: readonly { code: string; libelle: string; nombreP1: number; depasse: boolean }[]
  plafond: PlafondApi
  classees: readonly LignePriorisationApi[]
  nonClassees: readonly LignePriorisationApi[]
  autres: readonly LignePriorisationApi[]
  brouillon: { id: string; generePar: 'assistant' | null; ordre: readonly string[]; declasses: readonly DeclasseApi[] } | null
  evaluation: { ordre: readonly string[]; declasses: readonly DeclasseApi[]; depuisBrouillon: boolean; changements: readonly ChangementApi[]; alertes: readonly AlerteClassementApi[] }
  ordreWsjf: readonly string[]
  decisionEnAttente: { id: string; statut: string } | null
  assistantActif: boolean
}

/** Déplace l'élément d'un cran (`-1` : plus haut, `1` : plus bas) ; un déplacement hors limites rend la liste telle quelle. Alternative clavier au glisser-déplacer. */
export const decalerDansListe = <T>(liste: readonly T[], index: number, sens: -1 | 1): readonly T[] => {
  const cible = index + sens
  if (index < 0 || index >= liste.length || cible < 0 || cible >= liste.length) return liste
  const copie = [...liste]
  const [x] = copie.splice(index, 1)
  copie.splice(cible, 0, x as T)
  return copie
}

/** Déplace l'élément à l'index cible (glisser-déplacer). */
export const deplacerElement = <T>(liste: readonly T[], de: number, vers: number): readonly T[] => {
  if (de < 0 || de >= liste.length || vers < 0 || vers >= liste.length || de === vers) return liste
  const copie = [...liste]
  const [x] = copie.splice(de, 1)
  copie.splice(vers, 0, x as T)
  return copie
}
