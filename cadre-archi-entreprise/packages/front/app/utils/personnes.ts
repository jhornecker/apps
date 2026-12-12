/** Noms servis par l'API à côté des identifiants d'auteur (`noms` des lectures) : nom et direction, jamais d'adresse. Un identifiant inconnu en est absent. */
export type NomsApi = Readonly<Record<string, { readonly nom: string; readonly direction: string | null }>>

/** Nom à afficher d'une personne : celui de l'annuaire, sinon son identifiant tel quel (jamais d'erreur). */
export const nomAffiche = (noms: NomsApi | undefined, id: string | null | undefined): string => noms?.[id ?? '']?.nom ?? id ?? ''

/** Initiales d'un identifiant de personne (`a.durand` → `AD`, `Anne Durand` → `AD`) ; `?` si rien d'exploitable. */
export const initiales = (identifiant: string | null | undefined): string => {
  const parties = (identifiant ?? '').split(/[.\s_@-]+/).filter((p) => /\p{L}/u.test(p))
  const lettres = parties.slice(0, 2).map((p) => [...p].find((c) => /\p{L}/u.test(c)) ?? '')
  const r = lettres.join('').toUpperCase()
  return r === '' ? '?' : r
}

/** Hauteur d'une zone de texte qui grandit avec son contenu, bornée : jamais sous `min`, jamais au-delà de `max` (alors elle défile). */
export const hauteurAuto = (contenu: number, min: number, max: number): number => Math.min(Math.max(contenu, min), max)
