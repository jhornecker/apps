import type { CouleurStatut } from '~/utils/statuts'

/** Flash par profil (`GET /flash-profil`) : ce que le serveur sert, à afficher tel quel. Le front ne calcule ni total, ni droit, ni périmètre. */
export type PastilleFlash = { code: string; n?: number; couleur: CouleurStatut }
export type LienFlash = { cle: string; chemin: string }
export type TuileFlash = {
  code: string
  /** Prête à afficher : en `pourcentage`, c'est déjà le pourcentage arrondi servi par le serveur. */
  valeur: number
  format: 'entier' | 'euros' | 'pourcentage' | 'fraction'
  sur?: number
  precision: { code: string; n?: number; m?: number } | null
  couleur: CouleurStatut | null
  lien: LienFlash
}
export type LigneEcheanceFlash = { date: string; instance: string; objet: string; preparer: PastilleFlash; lien: LienFlash }
export type LigneBarreFlash = { libelle: string; segments: { code: string; valeur: number; couleur: CouleurStatut | 'neutre' }[]; montants: { engage: number; enveloppe: number } | null; lien: LienFlash | null }
export type LigneListeFlash = { id: string | null; titre: string; pastille: PastilleFlash | null; indication: string | null; lien: LienFlash }
type EnteteBloc = { code: string; largeur: number; lien: LienFlash | null }
export type BlocFlash =
  | (EnteteBloc & { type: 'echeances'; lignes: LigneEcheanceFlash[] })
  | (EnteteBloc & { type: 'barres'; lignes: LigneBarreFlash[] })
  | (EnteteBloc & { type: 'liste'; lignes: LigneListeFlash[] })
  | (EnteteBloc & { type: 'dette'; dette: { assumee: number; subie: number; enResorption: number }; lignes: LigneListeFlash[] })
export const PROFILS_FLASH = ['architecte', 'gouvernance_dsi', 'manager_portfolio', 'directeur_hors_dsi', 'lecteur_transverse'] as const
export type ProfilFlash = (typeof PROFILS_FLASH)[number]
export type FlashProfil = {
  profil: ProfilFlash
  lectureSeule: boolean
  perimetre: { type: 'si' | 'portefeuille' | 'direction'; libelle: string }
  derniereVisite: string
  tuiles: TuileFlash[]
  blocs: BlocFlash[]
  simule: string[]
}

/** Colonnes (sur 12) d'un bloc : jamais moins de 4, jamais plus de 8, le reste est décidé par le serveur. */
export const largeurBloc = (n: number): number => Math.min(8, Math.max(4, Math.round(n)))
