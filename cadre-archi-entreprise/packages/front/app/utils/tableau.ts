export type Sens = 'asc' | 'desc'
export type Ligne = Readonly<Record<string, unknown>>

const collateur = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' })

const comparer = (a: unknown, b: unknown): number => {
  const vide = (v: unknown) => v === null || v === undefined || v === ''
  if (vide(a) || vide(b)) {
    // les vides toujours en dernier
    if (vide(a) === vide(b)) return 0
    return vide(a) ? 1 : -1
  }
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return collateur.compare(String(a), String(b))
}

/** Tri stable sur une colonne ; les valeurs vides restent en bas quel que soit le sens. */
export const trierLignes = <L extends Ligne>(lignes: readonly L[], cle: string, sens: Sens): L[] =>
  lignes
    .map((l, i) => [l, i] as const)
    .sort(([a, i], [b, j]) => {
      const va = a[cle]
      const vb = b[cle]
      const videA = va === null || va === undefined || va === ''
      const videB = vb === null || vb === undefined || vb === ''
      if (videA || videB) return comparer(va, vb) || i - j
      return (sens === 'asc' ? 1 : -1) * comparer(va, vb) || i - j
    })
    .map(([l]) => l)

/** Filtre texte (sans casse ni accents) sur les colonnes données. */
export const filtrerLignes = <L extends Ligne>(lignes: readonly L[], filtre: string, cles: readonly string[]): L[] => {
  const normaliser = (s: string) => s.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase()
  const f = normaliser(filtre.trim())
  if (f === '') return [...lignes]
  return lignes.filter((l) => cles.some((c) => normaliser(String(l[c] ?? '')).includes(f)))
}

/**
 * Tri piloté par l'appelant (`triExterne` du tableau) qui laisse en bas, dans leur ordre, les lignes fixes (total, réserve : UX-E04-F18, F19). Sans tri, l'ordre reçu.
 * La ligne porte la valeur brute de chaque colonne (le nombre), la cellule l'affiche mise en forme par son slot.
 */
export const trierAvecFixes = <L extends Ligne>(lignes: readonly L[], tri: { cle: string; sens: Sens } | null, fixe: (l: L) => boolean): L[] => {
  const mobiles = lignes.filter((l) => !fixe(l))
  return [...(tri === null ? mobiles : trierLignes(mobiles, tri.cle, tri.sens)), ...lignes.filter(fixe)]
}
