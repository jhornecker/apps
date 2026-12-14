/** Découpage d'un texte pour surligner des mots (affichage seulement : les mots communs viennent du serveur). */
export type SegmentTexte = { texte: string; surligne: boolean }

const sansAccent = (s: string): string => s.normalize('NFD').replaceAll(/[̀-ͯ]/g, '').toLowerCase()
/** Racine d'un mot (6 lettres, sans accent, pluriel retiré) : « ruptures » et « rupture » se retrouvent. */
const racine = (mot: string): string => mot.replace(/s$/, '').slice(0, 6)

/** Découpe un texte en segments pour surligner les mots donnés (comparés par racine, sans accent ni pluriel). */
export const surligner = (texte: string, mots: readonly string[]): SegmentTexte[] => {
  const racines = new Set(mots.map((m) => racine(sansAccent(m))))
  const segments: SegmentTexte[] = []
  for (const morceau of texte.split(/(\p{L}+)/u)) {
    if (morceau === '') continue
    const mot = /^\p{L}+$/u.test(morceau)
    const surligne = mot && racines.has(racine(sansAccent(morceau)))
    const dernier = segments.at(-1)
    if (dernier !== undefined && dernier.surligne === surligne) dernier.texte += morceau
    else segments.push({ texte: morceau, surligne })
  }
  return segments
}
