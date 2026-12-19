import { z } from 'zod'
import { err, ok, type Result } from './result.ts'
import { ProduitEndoflife } from './objets/technologie.ts'
import { proposerProduit } from './technologies.ts'
import { comparerCodes } from './ordre-ids.ts'

// Rattachement des technologies à endoflife.date (UX-E10-F15 ; LLD docs/lld/UX-E10-F15.md). Fonctions pures, aucune I/O.

/** Nombre maximal de produits lus dans `all.json` : au-delà, la liste est rejetée entière. */
export const MAX_PRODUITS_ENDOFLIFE = 2000

/** Réponse publique `GET /api/all.json` : une liste de noms courts de produits. */
export const ListeProduitsEndoflife = z.array(ProduitEndoflife).max(MAX_PRODUITS_ENDOFLIFE)
export type ListeProduitsEndoflife = z.infer<typeof ListeProduitsEndoflife>

/** Valide `all.json` (RG-RAT-10) : un nom invalide rejette la liste entière ; la liste rendue est dédoublonnée et triée. */
export const lireListeProduits = (brut: unknown): Result<string[], 'reponse_invalide'> => {
  const lu = ListeProduitsEndoflife.safeParse(brut)
  if (!lu.success) return err('reponse_invalide')
  return ok([...new Set(lu.data)].sort(comparerCodes))
}

/** Distance d'édition (Levenshtein) entre deux textes. */
export const distanceEdition = (a: string, b: string): number => {
  let precedente = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const courante = [i]
    for (let j = 1; j <= b.length; j++) {
      const cout = a[i - 1] === b[j - 1] ? 0 : 1
      courante.push(Math.min((precedente[j] ?? 0) + 1, (courante[j - 1] ?? 0) + 1, (precedente[j - 1] ?? 0) + cout))
    }
    precedente = courante
  }
  return precedente[b.length] ?? 0
}

const cle = (texte: string): string => texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

/** Recherche dans la liste (RG-RAT-01) : les noms qui commencent par la saisie, puis ceux qui la contiennent, chacun dans l'ordre alphabétique. */
export const rechercherProduits = (liste: readonly string[], saisie: string, max = 10): string[] => {
  const q = cle(saisie)
  if (q === '') return []
  const prefixes = liste.filter((p) => p.startsWith(q))
  const contenus = liste.filter((p) => !p.startsWith(q) && p.includes(q))
  return [...prefixes, ...contenus].slice(0, max)
}

/** « Vouliez-vous dire » (RG-RAT-03) : pour une saisie inconnue, les produits les plus proches, à une distance d'au plus max(2, longueur / 3). */
export const vouliezVousDire = (liste: readonly string[], saisie: string, max = 3): string[] => {
  const q = cle(saisie)
  if (q === '' || liste.includes(q)) return []
  const seuil = Math.max(2, Math.floor(q.length / 3))
  return liste
    .map((p) => ({ p, d: distanceEdition(q, p) }))
    .filter((x) => x.d <= seuil)
    .sort((x, y) => x.d - y.d || x.p.localeCompare(y.p))
    .slice(0, max)
    .map((x) => x.p)
}

export const PropositionProduit = z.strictObject({ produit: ProduitEndoflife, verifie: z.boolean(), exacte: z.boolean() })
export type PropositionProduit = z.infer<typeof PropositionProduit>

/**
 * Produit proposé pour un nom (RG-RAT-02). `exacte` : le nom deviné figure tel quel dans la liste, seul cas de rattachement d'office (UX-E43 R1). Liste connue : le nom deviné s'il y figure (vérifié), sinon le plus proche,
 * sinon aucun. Liste absente (mode libre) : le nom deviné, non vérifié.
 */
export const propositionProduit = (nom: string, liste: readonly string[] | null): PropositionProduit | null => {
  const devine = proposerProduit(nom)
  if (devine === null) return null
  if (liste === null) return { produit: devine, verifie: false, exacte: false }
  if (liste.includes(devine)) return { produit: devine, verifie: true, exacte: true }
  const proche = vouliezVousDire(liste, devine, 1)[0]
  return proche === undefined ? null : { produit: proche, verifie: true, exacte: false }
}

type CandidatRattachement = { readonly id: string; readonly titre: string; readonly statut: string; readonly produitEndoflife: string | null; readonly suiviEndoflife: string | null }

/**
 * Rattachements d'office (UX-E43 R1) : les technologies actives « non rattachées » dont le nom deviné figure tel quel dans la liste officielle.
 * Jamais d'office : une technologie `manuel` (choix explicite), un produit proche seulement, un produit que deux technologies donneraient (ex.
 * « Java » et « Java SE ») ou qu'une autre technologie active porte déjà.
 */
export const rattachementsAutomatiques = (technologies: readonly CandidatRattachement[], liste: readonly string[]): { technologie: string; produit: string }[] => {
  const actives = technologies.filter((t) => t.statut === 'active')
  const dejaPris = new Set(actives.map((t) => t.produitEndoflife).filter((p): p is string => p !== null))
  const propositions = actives
    .filter((t) => t.produitEndoflife === null && t.suiviEndoflife === null)
    .flatMap((t) => {
      const p = propositionProduit(t.titre, liste)
      return p?.exacte === true ? [{ technologie: t.id, produit: p.produit }] : []
    })
  return propositions.filter((p) => !dejaPris.has(p.produit) && propositions.filter((q) => q.produit === p.produit).length === 1)
}
