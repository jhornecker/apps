/**
 * Priorité, notes et échelles WSJF : formes de l'API et aides de présentation (UX-E12-L4 : plus de classement ni de rang).
 * Aucune règle de gestion : le serveur calcule le coût du retard et le score WSJF.
 */
export type PrioriteApi = 'p1' | 'p2' | 'p3'
export const PRIORITES: readonly PrioriteApi[] = ['p1', 'p2', 'p3']

export type NotesWsjfApi = { valeurMetier: number | null; urgence: number | null; reductionRisque: number | null; taille: number | null; effetLevier?: number | null }
/** Échelles des notes, les mêmes que celles du serveur (UX-E08-F01) : coût du retard sur 1 à 5, taille sur 1, 2, 3, 5, 8. */
export const ECHELLE_VALEUR: readonly number[] = [1, 2, 3, 4, 5]
export const ECHELLE_TAILLE: readonly number[] = [1, 2, 3, 5, 8]
export const echelleNote = (cle: keyof NotesWsjfApi): readonly number[] => (cle === 'taille' ? ECHELLE_TAILLE : ECHELLE_VALEUR)
