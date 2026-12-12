
export type { PastilleFlash, LienFlash, TuileFlash, LigneEcheanceFlash, LigneBarreFlash, LigneListeFlash, BlocFlash, FlashProfil } from '~/api/flash.types'


export const PROFILS_FLASH = ['architecte', 'gouvernance_dsi', 'manager_portfolio', 'directeur_hors_dsi', 'lecteur_transverse'] as const
export type ProfilFlash = (typeof PROFILS_FLASH)[number]

/** Colonnes (sur 12) d'un bloc : jamais moins de 4, jamais plus de 8, le reste est décidé par le serveur. */
export const largeurBloc = (n: number): number => Math.min(8, Math.max(4, Math.round(n)))
