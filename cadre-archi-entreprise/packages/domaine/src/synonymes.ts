import { z } from 'zod'

// Synonymes du client (UX-E33-F03, LLD assistant-outils-manquants § 2.3 et 3) : section `## Synonymes` de `parametrage/assistant.md`.
// Fonctions pures. Le fichier est une donnée : tout est borné, une ligne hors bornes est ignorée (jamais une erreur).

export const SYNONYMES_GROUPES_MAX = 200
export const SYNONYMES_TERMES_MAX = 20
export const SYNONYMES_LONGUEUR_MAX = 80
/** Un terme plus court que la recherche minimale de Cadre (2 caractères) ne chercherait rien d'utile. */
export const SYNONYMES_LONGUEUR_MIN = 2

const Terme = z.string().min(SYNONYMES_LONGUEUR_MIN).max(SYNONYMES_LONGUEUR_MAX)

/** Un groupe : le terme de tête (`CRM`) et ses synonymes (`base client`, `V360`). Au plus 20 termes en tout, tête comprise. */
export const GroupeSynonymes = z.strictObject({
  terme: Terme,
  synonymes: z.array(Terme).max(SYNONYMES_TERMES_MAX - 1),
})
export type GroupeSynonymes = z.infer<typeof GroupeSynonymes>

/** Minuscules, sans accents, espaces ramenés à un : « Base  Clientèle » et « base clientele » se valent. */
export const normaliserTerme = (s: string): string => s.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase().replaceAll(/\s+/g, ' ').trim()

const ENTETE = /^##\s+(.*?)\s*#*\s*$/
const LIGNE = /^\s*[-*]\s+([^:]+?)\s*:\s*(.+?)\s*$/

/**
 * Groupes déclarés dans la section `## Synonymes` : une ligne `- CRM : base client, V360` par groupe. La section court jusqu'au titre suivant
 * (de n'importe quel niveau). Une ligne sans deux-points, un terme hors bornes (2 à 80 caractères) ou un doublon dans le groupe est ignoré ;
 * au-delà de 20 termes par groupe et de 200 groupes, le reste est ignoré.
 */
export const analyserSynonymes = (texte: string | undefined): readonly GroupeSynonymes[] => {
  if (texte === undefined) return []
  const groupes: GroupeSynonymes[] = []
  let dansSection = false
  for (const brute of texte.split(/\r?\n/)) {
    const entete = ENTETE.exec(brute)
    if (entete !== null) {
      dansSection = normaliserTerme(entete[1] ?? '') === 'synonymes'
      continue
    }
    if (/^#{1,6}\s/.test(brute)) {
      dansSection = false
      continue
    }
    if (!dansSection) continue
    if (groupes.length >= SYNONYMES_GROUPES_MAX) break
    const ligne = LIGNE.exec(brute)
    if (ligne === null) continue
    const vus = new Set<string>()
    const termes: string[] = []
    for (const t of [ligne[1] ?? '', ...(ligne[2] ?? '').split(',')]) {
      const propre = t.trim()
      const cle = normaliserTerme(propre)
      if (!Terme.safeParse(propre).success || vus.has(cle) || termes.length >= SYNONYMES_TERMES_MAX) continue
      vus.add(cle)
      termes.push(propre)
    }
    const [terme, ...synonymes] = termes
    // La tête doit être valable : sans elle, la ligne n'est pas un groupe.
    if (terme === undefined || normaliserTerme(ligne[1] ?? '') !== normaliserTerme(terme) || synonymes.length === 0) continue
    groupes.push({ terme, synonymes })
  }
  return groupes
}

export type AlternativeSynonyme = {
  /** Terme à chercher en plus du texte. */
  readonly terme: string
  /** Trace pour l'utilisateur : `V360 → CRM` (le terme est un synonyme du terme de tête) ; le terme de tête seul s'il l'est lui-même. */
  readonly via: string
}

/**
 * Termes à chercher en plus du texte : pour chaque groupe qui contient le texte (égalité avec un de ses termes, ou terme contenu dans le texte,
 * sans casse ni accents), les autres termes du groupe. Sans doublon, texte lui-même exclu, au plus 20 alternatives en tout.
 */
export const alternativesDeRecherche = (groupes: readonly GroupeSynonymes[], texte: string): readonly AlternativeSynonyme[] => {
  const q = normaliserTerme(texte)
  const sortie: AlternativeSynonyme[] = []
  const vus = new Set<string>([q])
  for (const g of groupes) {
    const termes = [g.terme, ...g.synonymes]
    if (!termes.some((t) => { const n = normaliserTerme(t); return n === q || q.includes(n) })) continue
    for (const t of termes) {
      const n = normaliserTerme(t)
      if (vus.has(n) || sortie.length >= SYNONYMES_TERMES_MAX) continue
      vus.add(n)
      sortie.push({ terme: t, via: t === g.terme ? g.terme : `${t} → ${g.terme}` })
    }
  }
  return sortie
}
