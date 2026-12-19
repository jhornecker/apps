import type { PersonneApi } from '~/utils/personnes'
import type { ApercuDepreciationEnjeuApi, ArbreEnjeuxApi, CalculApi, MatriceGapsApi, ModeMesure, PrioriteGapApi, ReponseEnjeuxServis, UniteResultat } from './enjeux.types'
import type { TransportApi } from './transport'

/** Client d'API des enjeux (arbre OKR, enjeux servis, matrice des gaps) : seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['enjeux', 'matrice-gaps', 'stakes/'] as const

/** Valeurs d'un résultat clé (UX-E05 enjeux OKR) : `calcul` seulement en mode `calcule`, `actuel` nul dans ce mode. */
export type ValeursResultatCle = {
  libelle: string; mode: ModeMesure; unite: UniteResultat; depart: number | null; actuel: number | null; cible: number | null; calcul: CalculApi | null
}
/** Création d'un enjeu : stratégique (avec horizon) ou opérationnel rattaché à un stratégique. */
export type EntreeCreerEnjeu =
  | { niveau: 'strategique'; titre: string; porteur?: PersonneApi; horizon: number }
  | { niveau: 'operationnel'; strategique: string; titre: string; porteur?: PersonneApi; horizon?: number }
export type EntreeCreerGap = {
  titre: string; priorite: PrioriteGapApi; etatActuel: string; etatCible: string; enjeu: string; echeance?: string; corps?: string
}

/** Choix demandé quand on déprécie un stratégique qui a des enjeux opérationnels actifs. */
export type ChoixOperationnels = { mode: 'deprecier' } | { mode: 'rattacher'; vers: string }
export type EntreeDeprecierEnjeu = { id: string; motif: string; empreinte?: string; operationnels?: ChoixOperationnels }

export const creerApiEnjeux = (t: TransportApi) => ({
  lireArbreEnjeux: (): Promise<ArbreEnjeuxApi> => t.lire<ArbreEnjeuxApi>('enjeux/arbre'),
  lireEnjeuxServis: (e: { initiative: string }): Promise<ReponseEnjeuxServis> => t.lire<ReponseEnjeuxServis>(`enjeux-servis?initiative=${encodeURIComponent(e.initiative)}`),
  /** `requete` : critères déjà encodés (`colonnes=…&portee=…`), vide sans critère. */
  lireMatriceGaps: (e: { requete: string }): Promise<MatriceGapsApi> => t.lire<MatriceGapsApi>(e.requete === '' ? 'matrice-gaps' : `matrice-gaps?${e.requete}`),
  creerEnjeu: (e: EntreeCreerEnjeu): Promise<void> => t.ecrire<undefined>('commandes/creerEnjeu', 'POST', e),
  creerGap: (e: EntreeCreerGap): Promise<void> => t.ecrire<undefined>('commandes/creerGap', 'POST', e),
  ajouterResultatCle: (e: { enjeu: string } & ValeursResultatCle): Promise<void> => t.ecrire<undefined>('commandes/ajouterResultatCle', 'POST', e),
  modifierResultatCle: (e: { enjeu: string; resultat: string | undefined } & ValeursResultatCle): Promise<void> => t.ecrire<undefined>('commandes/modifierResultatCle', 'POST', e),
  /** Dépréciation (UX-E42) : jamais de suppression d'un enjeu lié ; le serveur vérifie le motif, l'arbre et les droits. */
  lireApercuDepreciation: (e: { id: string }): Promise<ApercuDepreciationEnjeuApi> =>
    t.lire<ApercuDepreciationEnjeuApi>(`stakes/${encodeURIComponent(e.id)}/deprecation/preview`),
  deprecierEnjeu: (e: EntreeDeprecierEnjeu): Promise<void> => t.ecrire<undefined>('commandes/deprecierEnjeu', 'POST', e),
  retablirEnjeu: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/retablirEnjeu', 'POST', e),
  supprimerEnjeu: (e: { id: string; motif: string }): Promise<void> => t.ecrire<undefined>('commandes/supprimerEnjeu', 'POST', e),
  deprecierResultatCle: (e: { enjeu: string; resultat: string; motif: string }): Promise<void> => t.ecrire<undefined>('commandes/deprecierResultatCle', 'POST', e),
  retablirResultatCle: (e: { enjeu: string; resultat: string }): Promise<void> => t.ecrire<undefined>('commandes/retablirResultatCle', 'POST', e),
})
export type ApiEnjeux = ReturnType<typeof creerApiEnjeux>
export const useApiEnjeux = (): ApiEnjeux => creerApiEnjeux(useApi())
