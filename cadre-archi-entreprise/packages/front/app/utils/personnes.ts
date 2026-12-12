/** Initiales d'un identifiant de personne (`a.durand` → `AD`, `Anne Durand` → `AD`) ; `?` si rien d'exploitable. */
export const initiales = (identifiant: string | null | undefined): string => {
  const parties = (identifiant ?? '').split(/[.\s_@-]+/).filter((p) => /\p{L}/u.test(p))
  const lettres = parties.slice(0, 2).map((p) => [...p].find((c) => /\p{L}/u.test(c)) ?? '')
  const r = lettres.join('').toUpperCase()
  return r === '' ? '?' : r
}

/** Hauteur d'une zone de texte qui grandit avec son contenu, bornée : jamais sous `min`, jamais au-delà de `max` (alors elle défile). */
export const hauteurAuto = (contenu: number, min: number, max: number): number => Math.min(Math.max(contenu, min), max)
