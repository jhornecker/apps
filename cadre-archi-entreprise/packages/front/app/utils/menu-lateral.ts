/** Menu latéral : épinglé (ouvert en permanence, il pousse le contenu) ou en barre d'icônes (il s'ouvre par-dessus au survol ou au focus). */
export const COOKIE_MENU = 'cadre_menu'
export type EtatMenu = 'epingle' | 'rail'
export const ETAT_MENU_PAR_DEFAUT: EtatMenu = 'epingle'

/** Valeur lue d'un cookie : hors de la liste fermée, le menu est épinglé (état d'origine). */
export const etatMenuValide = (valeur: unknown): EtatMenu => (valeur === 'rail' ? 'rail' : ETAT_MENU_PAR_DEFAUT)

export const basculerMenu = (courant: EtatMenu): EtatMenu => (courant === 'epingle' ? 'rail' : 'epingle')

/** Initiale affichée dans la barre d'icônes (le libellé complet reste en infobulle et pour les lecteurs d'écran). */
export const initialeRubrique = (libelle: string): string => Array.from(libelle.trim())[0]?.toUpperCase() ?? ''
