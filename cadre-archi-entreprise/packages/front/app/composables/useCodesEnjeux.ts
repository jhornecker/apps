import { reactive } from 'vue'
import type { ArbreEnjeuxApi } from '~/api/enjeux.types'

/**
 * Codes hiérarchiques des enjeux (S1, O1.1) : un seul code partout à l'écran, l'identifiant technique (ENJ-04) ne reste qu'au survol et dans les liens
 * (UX-E20, E1). Les codes sont calculés par le serveur (`GET /enjeux/arbre`) ; ce composable les lit une fois par session du navigateur et ne calcule rien.
 * Côté serveur de rendu rien n'est partagé : la table n'existe que dans le navigateur, un enjeu sans code s'affiche par son identifiant.
 */
const codes = reactive<Record<string, string>>({})
/** Enjeux sans enjeu stratégique (à rattacher) : titre par identifiant ; jamais montrés par leur identifiant technique. */
const nonRattaches = reactive<Record<string, string>>({})
let demande: Promise<void> | undefined

export const codeEnjeuAffiche = (id: string): string | undefined => codes[id]
export const titreEnjeuNonRattache = (id: string): string | undefined => nonRattaches[id]

/** `lireArbre` : le client d'API, obtenu par l'appelant pendant son `setup` (un composable ne s'appelle pas hors contexte). */
export const chargerCodesEnjeux = (lireArbre: () => Promise<ArbreEnjeuxApi>): Promise<void> => {
  if (typeof window === 'undefined') return Promise.resolve()
  demande ??= (async (): Promise<void> => {
    try {
      const arbre = await lireArbre()
      for (const s of arbre.strategiques) {
        codes[s.id] = s.code
        for (const o of s.operationnels) codes[o.id] = o.code
      }
      for (const n of arbre.nonRattaches) nonRattaches[n.id] = n.titre
    } catch {
      demande = undefined
    }
  })()
  return demande
}

/** Oublie les codes lus (après la création ou le rattachement d'un enjeu, ou en test). */
export const oublierCodesEnjeux = (): void => {
  for (const k of Object.keys(codes)) Reflect.deleteProperty(codes, k)
  for (const k of Object.keys(nonRattaches)) Reflect.deleteProperty(nonRattaches, k)
  demande = undefined
}
