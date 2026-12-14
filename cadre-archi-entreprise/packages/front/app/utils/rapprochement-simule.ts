/**
 * Rapprochement des doublons (idées et initiatives) : calcul de proximité SIMULÉ dans la maquette (PNG validés 14 déc., /mnt/project-files/rapprochement/).
 * Le serveur n'a pas ce modèle : la proximité des idées est estimée ici sur les données réelles de la liste (mots communs, enjeux communs) ;
 * les couples d'initiatives sont des exemples fixes. Rien n'est écrit : « pas la même », « lier » et « fusionner » ne changent que l'écran.
 */
export type Proximite = 'tres' | 'peu'
export type IdeePossible = { id: string; titre: string; statut: string; votes: number; demandeur: string; enjeux: readonly string[] }
export type IdeeProche = IdeePossible & { proximite: Proximite; motsCommuns: readonly string[]; enjeuxCommuns: readonly string[] }

const MOTS_VIDES = new Set(['dans', 'pour', 'avec', 'sans', 'cette', 'plus', 'tous', 'tout', 'aux', 'des', 'les', 'une', 'par', 'sur', 'entre', 'leurs', 'leur', 'chaque', 'unique', 'doublon'])
const sansAccent = (s: string): string => s.normalize('NFD').replaceAll(/[̀-ͯ]/g, '').toLowerCase()
/** Racine d'un mot (6 lettres, sans accent, pluriel retiré) : « ruptures » et « rupture » se retrouvent. */
const racine = (mot: string): string => mot.replace(/s$/, '').slice(0, 6)
export const motsDe = (texte: string): readonly string[] => {
  const mots = sansAccent(texte).split(/[^a-z0-9]+/).filter((m) => m.length > 3 && !MOTS_VIDES.has(m))
  return [...new Set(mots.map(racine))]
}
/** Mots du texte tels qu'écrits (pour les montrer), par racine. */
const motsLisibles = (texte: string): Map<string, string> => {
  const m = new Map<string, string>()
  for (const mot of texte.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    const sa = sansAccent(mot)
    if (sa.length > 3 && !MOTS_VIDES.has(sa) && !m.has(racine(sa))) m.set(racine(sa), mot)
  }
  return m
}

/** Idées les plus proches d'un texte : au moins deux mots communs, ou un mot et un enjeu communs. */
export const idesProches = (texte: string, enjeux: readonly string[], autres: readonly IdeePossible[], limite = 3): IdeeProche[] => {
  const miens = motsDe(texte)
  const lisibles = motsLisibles(texte)
  const resultat: IdeeProche[] = []
  for (const autre of autres) {
    const theirs = new Set(motsDe(autre.titre))
    const communs = miens.filter((m) => theirs.has(m))
    const enjeuxCommuns = enjeux.filter((e) => autre.enjeux.includes(e))
    const score = communs.length + (enjeuxCommuns.length > 0 ? 1 : 0)
    if (communs.length < 1 || score < 2) continue
    resultat.push({ ...autre, proximite: communs.length >= 2 ? 'tres' : 'peu', motsCommuns: communs.map((m) => lisibles.get(m) ?? m), enjeuxCommuns })
  }
  return resultat.sort((a, b) => b.motsCommuns.length - a.motsCommuns.length || b.votes - a.votes).slice(0, limite)
}

/** Segment d'un texte, surligné quand le mot fait partie des mots communs. */
export type SegmentTexte = { texte: string; surligne: boolean }
/** Découpe un texte en segments pour surligner les mots communs (comparés par racine, sans accent ni pluriel). */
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

/** Couples d'initiatives qui semblent être la même : EXEMPLES de la maquette (deux paires créées par le scénario de démo), avec leurs raisons simulées. */
export type CoupleInitiatives = { cle: string; a: string; b: string; proximite: Proximite; raisons: readonly string[] }
export const COUPLES_INITIATIVES: readonly CoupleInitiatives[] = [
  { cle: 'INI-020|INI-021', a: 'INI-020', b: 'INI-021', proximite: 'tres', raisons: ['mêmes applications (Portail distributeurs, CRM ventes)', 'même enjeu', 'même portefeuille et même sponsor', 'mots proches : « commande », « achat », « parcours », « tunnel »'] },
  { cle: 'INI-022|INI-023', a: 'INI-022', b: 'INI-023', proximite: 'peu', raisons: ['application commune (GED documentaire)', 'même enjeu', 'mots proches : « réponse », « connaissances »'] },
]

export const cleCouple = (a: string, b: string): string => [a, b].sort().join('|')
