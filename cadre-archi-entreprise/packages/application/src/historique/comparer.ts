import type { Objet } from '@cadre/domaine'

export type DifferenceChamp = { readonly champ: string; readonly avant: unknown; readonly apres: unknown }
export type LigneDiff = { readonly sorte: 'identique' | 'ajout' | 'suppression'; readonly ligne: string }
export type Comparaison = { readonly champs: readonly DifferenceChamp[]; readonly corps: readonly LigneDiff[] }

const memeValeur = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

const tableLcs = (a: readonly string[], b: readonly string[]): number[][] => {
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const ligne = lcs[i]
      const suivante = lcs[i + 1]
      if (ligne && suivante) ligne[j] = a[i] === b[j] ? (suivante[j + 1] ?? 0) + 1 : Math.max(suivante[j] ?? 0, ligne[j + 1] ?? 0)
    }
  }
  return lcs
}

const pasDiff = (a: readonly string[], b: readonly string[], lcs: readonly (readonly number[])[], i: number, j: number): { readonly sorte: LigneDiff['sorte'] } => {
  if (i < a.length && j < b.length && a[i] === b[j]) return { sorte: 'identique' }
  if (j < b.length && (i === a.length || (lcs[i]?.[j + 1] ?? 0) >= (lcs[i + 1]?.[j] ?? 0))) return { sorte: 'ajout' }
  return { sorte: 'suppression' }
}

/** Différence ligne à ligne (plus longue sous-séquence commune). */
export const differenceLignes = (avant: string, apres: string): readonly LigneDiff[] => {
  const a = avant === '' ? [] : avant.split('\n')
  const b = apres === '' ? [] : apres.split('\n')
  const lcs = tableLcs(a, b)
  const sortie: LigneDiff[] = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    const pas = pasDiff(a, b, lcs, i, j)
    sortie.push({ sorte: pas.sorte, ligne: pas.sorte === 'ajout' ? (b[j] ?? '') : (a[i] ?? '') })
    if (pas.sorte !== 'suppression') j++
    if (pas.sorte !== 'ajout') i++
  }
  return sortie
}

/** Compare deux versions d'un objet : champs de l'en-tête puis corps. */
export const comparerObjets = (avant: Objet, apres: Objet): Comparaison => {
  const { corps: corpsAvant, ...enteteAvant } = avant
  const { corps: corpsApres, ...enteteApres } = apres
  const cles = [...new Set([...Object.keys(enteteAvant), ...Object.keys(enteteApres)])]
  const lire = (o: object, cle: string): unknown => (o as Record<string, unknown>)[cle]
  const champs = cles
    .filter((c) => !memeValeur(lire(enteteAvant, c), lire(enteteApres, c)))
    .map((champ) => ({ champ, avant: lire(enteteAvant, champ), apres: lire(enteteApres, champ) }))
  return { champs, corps: differenceLignes(corpsAvant, corpsApres) }
}
