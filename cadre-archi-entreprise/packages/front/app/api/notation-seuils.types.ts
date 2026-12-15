// Types de réponse du domaine « notation-seuils » : déplacés de `utils/seuils.ts` (LLD clients d'API § 2.2). Aucune règle ici.
import type { Geste } from '~/api/communs.types'
import type { CleSeuil } from '~/utils/seuils'
import type { NomsApi } from '~/utils/personnes'

/** Contrats de l'écran des seuils de la notation (maquette 08) tels que le front les lit ; le contrat complet est côté API. */
export type SeuilsApi = {
  prioriteRefonte: { adequationMax: number }
  delaiRevueMois: number
  horizonFinSupportMois: number
  synchronisationAuto: boolean
}
export type CleNumerique = Exclude<CleSeuil, 'synchronisationAuto'>
export type EcranSeuilsApi = {
  seuils: SeuilsApi
  defauts: SeuilsApi
  source: 'fichier' | 'defaut'
  erreur: string | null
  modifier: Geste
  synchronisation: { verrouille: boolean; derniere: string | null }
  historique: { le: string; par: string; motif: string | null; changements: { cle: CleSeuil; avant: number | boolean; apres: number | boolean }[] }[]
  /** Noms des auteurs de l'historique, par identifiant. */
  noms?: NomsApi
}
export type EffetSeuilsApi = { haute: number; moyenne: number; basse: number; sansPriorite: number; aRevoir: number; finProche: number }
export type ApercuSeuilsApi = { actuel: EffetSeuilsApi; apercu: EffetSeuilsApi | null; ecart: EffetSeuilsApi | null; erreur: { chemin: string; detail: string } | null }
/** Saisie à plat de l'écran : une valeur par seuil (texte des champs, booléen de l'interrupteur). */
export type SaisieSeuils = Record<CleNumerique, string> & { synchronisationAuto: boolean }
