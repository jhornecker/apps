import { LIMITES_CHAT, plafonnerResultat } from '@cadre/application'

// Pagination générique du résultat d'`appeler_operation` (rejeu du 14 décembre : la grille d'arbitrage sortait tronquée en pleine ligne). Aucun droit ni calcul ici :
// la réponse de la route est découpée, jamais modifiée. La « liste » est le tableau d'objets le plus profond qui porte au moins la moitié de la réponse (les lignes d'une grille,
// pas ses blocs ni les petites listes d'une ligne) ; une réponse sans liste est rendue telle quelle, plafonnée comme avant. Une réponse qui tient n'est pas touchée.

type Json = null | boolean | number | string | Json[] | { [cle: string]: Json }
export type DemandePage = { readonly limite?: number | undefined; readonly decalage?: number | undefined }
export type Pagination = { readonly liste: string; readonly total: number; readonly decalage: number; readonly retournes: number; readonly reste: number; readonly suivant: number | null }

/** Part minimale de la réponse que doit porter la liste choisie. */
const PART_LISTE = 0.5
const LIMITE_PAR_DEFAUT = 25
/** Place gardée pour les balises dont le chat ou le MCP entourent le résultat (le plafond s'applique ensuite à l'ensemble). */
const MARGE_ENVELOPPE = 200
const estObjet = (v: Json): v is { [cle: string]: Json } => typeof v === 'object' && v !== null && !Array.isArray(v)
const estListeObjets = (v: Json): v is { [cle: string]: Json }[] => Array.isArray(v) && v.length > 0 && v.every(estObjet)

/** Chemins (clés seules) des tableaux d'objets, avec le poids (caractères) et le nombre de leurs éléments. */
const listesDe = (valeur: Json): Map<string, { poids: number; nombre: number }> => {
  const listes = new Map<string, { poids: number; nombre: number }>()
  const parcourir = (v: Json, chemin: string): void => {
    if (Array.isArray(v)) {
      if (estListeObjets(v)) {
        const l = listes.get(chemin) ?? { poids: 0, nombre: 0 }
        listes.set(chemin, { poids: l.poids + JSON.stringify(v).length, nombre: l.nombre + v.length })
      }
      for (const x of v) parcourir(x, chemin)
    } else if (estObjet(v)) for (const [k, x] of Object.entries(v)) parcourir(x, chemin === '' ? k : `${chemin}.${k}`)
  }
  parcourir(valeur, '')
  return listes
}

/** La liste qui porte l'essentiel de la réponse : la plus profonde dont le poids atteint la moitié du total ; `null` s'il n'y en a pas. */
export const listePrincipale = (valeur: Json): { chemin: string; total: number } | null => {
  const poidsTotal = JSON.stringify(valeur).length
  const candidates = [...listesDe(valeur)].filter(([, l]) => l.poids >= poidsTotal * PART_LISTE)
  const profondeur = (c: string): number => (c === '' ? 0 : c.split('.').length)
  candidates.sort(([a, la], [b, lb]) => profondeur(b) - profondeur(a) || lb.nombre - la.nombre)
  const choisie = candidates[0]
  return choisie === undefined ? null : { chemin: choisie[0], total: choisie[1].nombre }
}

/** Copie de la réponse où seuls les éléments de la liste dont le rang (dans l'ordre du document) est dans la page sont gardés. */
const decouper = (valeur: Json, liste: string, debut: number, fin: number): Json => {
  let rang = 0
  const copier = (v: Json, chemin: string): Json => {
    if (Array.isArray(v)) {
      const garde = chemin === liste && estListeObjets(v)
      const elements = garde ? v.filter(() => { const k = rang++; return k >= debut && k < fin }) : v
      return elements.map((x) => copier(x, chemin))
    }
    if (estObjet(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copier(x, chemin === '' ? k : `${chemin}.${k}`)]))
    return v
  }
  return copier(valeur, '')
}

/**
 * Réponse d'une route pour le modèle : intacte si elle tient et qu'aucune page n'est demandée ; sinon la page demandée (25 lignes par défaut, réduite jusqu'à tenir) de la liste
 * principale, avec `pagination` : le nombre de lignes rendues et ce qui reste, et le décalage de la page suivante.
 */
export const paginerReponse = (corps: string, demande: DemandePage, max: number = LIMITES_CHAT.resultatOutil - MARGE_ENVELOPPE): string => {
  const demandee = demande.limite !== undefined || demande.decalage !== undefined
  if (corps.length <= max && !demandee) return corps
  let valeur: Json
  try { valeur = JSON.parse(corps) as Json } catch { return plafonnerResultat(corps, max) }
  const liste = listePrincipale(valeur)
  if (liste === null) return plafonnerResultat(corps, max)
  const decalage = Math.min(demande.decalage ?? 0, liste.total)
  let limite = Math.max(1, demande.limite ?? LIMITE_PAR_DEFAUT)
  for (;;) {
    const retournes = Math.min(limite, liste.total - decalage)
    const reste = liste.total - decalage - retournes
    const pagination: Pagination = { liste: liste.chemin, total: liste.total, decalage, retournes, reste, suivant: reste > 0 ? decalage + retournes : null }
    const texte = JSON.stringify({ pagination, donnees: decouper(valeur, liste.chemin, decalage, decalage + retournes) })
    if (texte.length <= max || limite === 1) return plafonnerResultat(texte, max)
    limite = Math.max(1, Math.floor(limite / 2))
  }
}
