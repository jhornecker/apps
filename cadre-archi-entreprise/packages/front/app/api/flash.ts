import type { SourceFlash } from '~/utils/badges'
import type { FlashProfil } from './flash.types'
import type { TransportApi } from './transport'

/** Client d'API du Flash (UX-E14) : seul endroit où les chemins `flash` et `flash-profil` sont écrits. */
export const PREFIXES = ['flash'] as const

export const creerApiFlash = (t: TransportApi) => ({
  lireFlashProfil: (): Promise<FlashProfil> => t.lire<FlashProfil>('flash-profil'),
  /** Flash d'avant les profils, encore lu pour les pastilles du menu. */
  lireFlash: (): Promise<SourceFlash> => t.lire<SourceFlash>('flash'),
  noterVisiteFlash: (): Promise<void> => t.ecrire<undefined>('flash-profil/visite', 'POST', {}),
})
export type ApiFlash = ReturnType<typeof creerApiFlash>
export const useApiFlash = (): ApiFlash => creerApiFlash(useApi())
