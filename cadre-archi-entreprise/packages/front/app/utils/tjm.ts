import type { LectureTjmApi, NatureTjm, TjmResoluApi } from '~/api/tjm.types'

export type { LectureTjmApi, NatureTjm, OrigineTjm, SurchargeTjmApi, TjmGlobalApi, TjmResoluApi, TjmResolusApi, ValorisationApi } from '~/api/tjm.types'

/** Ce que voit un niveau qui n'a pas sa propre valeur : la valeur du niveau au-dessus, ou rien (externe global non saisi). */
export type TjmHerite = Readonly<Record<NatureTjm, TjmResoluApi | null>>

export const NATURES_TJM: readonly NatureTjm[] = ['interne', 'externe']

/**
 * Aperçu d'affichage de l'héritage, à partir des niveaux lus (le serveur reste l'autorité : toute valeur enregistrée est résolue par lui). Le portefeuille
 * (nul : aucun, donc le global) fournit sa valeur propre, sinon la valeur globale.
 */
export const heriteDuPortefeuille = (lecture: LectureTjmApi | null, portefeuille: string | null): TjmHerite | undefined => {
  if (lecture === null) return undefined
  const propre = portefeuille === null ? undefined : lecture.portefeuilles.find((p) => p.code === portefeuille)?.propre
  const niveau = (n: NatureTjm): TjmResoluApi | null => {
    const p = propre?.[n] ?? null
    if (p !== null) return { valeur: p, origine: 'portefeuille' }
    const g = lecture.global[n]
    return g === null ? null : { valeur: g, origine: 'global' }
  }
  return { interne: niveau('interne'), externe: niveau('externe') }
}

/** Saisie d'un TJM : vide = hérite (`null`), entier de 1 à 99 999 = valeur, tout autre texte = `undefined` (refusé avant l'envoi). */
export const tjmDeSaisie = (v: string): number | null | undefined => {
  const texte = v.trim()
  if (texte === '') return null
  return /^\d{1,5}$/.test(texte) && Number(texte) >= 1 ? Number(texte) : undefined
}

export const texteTjm = (v: number | null | undefined): string => (v === null || v === undefined ? '' : String(v))
