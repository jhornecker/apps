import type { LectureTjmApi, NatureTjm, TjmResoluApi } from '~/api/tjm.types'

export type { LectureTjmApi, NatureTjm, OrigineTjm, SurchargeTjmApi, TjmGlobalApi, TjmResoluApi, TjmResolusApi, ValorisationApi } from '~/api/tjm.types'

/** Ce que voit un niveau qui n'a pas sa propre valeur : la valeur du niveau au-dessus, ou rien (externe global non saisi). */
export type TjmHerite = Readonly<Record<NatureTjm, TjmResoluApi | null>>

export const NATURES_TJM: readonly NatureTjm[] = ['interne', 'externe']

/**
 * Ce que reçoit un niveau sans valeur propre, tel que le serveur l'a résolu (aucune règle d'héritage ici) : la valeur résolue du portefeuille (sa propre valeur,
 * sinon le global), ou `globalResolu` quand il n'y a pas de portefeuille.
 */
export const heriteDuPortefeuille = (lecture: LectureTjmApi | null, portefeuille: string | null): TjmHerite | undefined => {
  if (lecture === null) return undefined
  return (portefeuille === null ? undefined : lecture.portefeuilles.find((p) => p.code === portefeuille)?.resolu) ?? lecture.globalResolu
}

/** Saisie d'un TJM : vide = hérite (`null`), entier de 1 à 99 999 = valeur, tout autre texte = `undefined` (refusé avant l'envoi). */
export const tjmDeSaisie = (v: string): number | null | undefined => {
  const texte = v.trim()
  if (texte === '') return null
  return /^\d{1,5}$/.test(texte) && Number(texte) >= 1 ? Number(texte) : undefined
}

export const texteTjm = (v: number | null | undefined): string => (v === null || v === undefined ? '' : String(v))
