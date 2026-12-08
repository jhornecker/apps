import type { ProfilColonne as Profil } from '@cadre/domaine'

export type ProfilColonne = Profil
export type SortieColonnesSource = { readonly colonnes: readonly { readonly rang: number; readonly role: 'identifiant' | 'titre' | 'champ' | 'ignoree'; readonly champ: string | null }[] }
