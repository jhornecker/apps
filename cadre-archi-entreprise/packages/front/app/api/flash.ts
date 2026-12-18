import type { FlashProfil } from './flash.types'
import type { TransportApi } from './transport'

/** Client d'API du Flash (UX-E14) : seul endroit où les chemins `flash` et `flash-profil` sont écrits. */
export const PREFIXES = ['flash'] as const

export const creerApiFlash = (t: TransportApi) => ({
  lireFlashProfil: (): Promise<FlashProfil> => t.lire<FlashProfil>('flash-profil'),
  noterVisiteFlash: (): Promise<void> => t.ecrire<undefined>('flash-profil/visite', 'POST', {}),
})
export type ApiFlash = ReturnType<typeof creerApiFlash>
export const useApiFlash = (): ApiFlash => creerApiFlash(useApi())
