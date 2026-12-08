import { distanceEdition, type MotifColonne, type UniteMontant } from '@cadre/domaine'
import type { Cellule } from '../../ports/import.ts'
import { comparable } from '../modification/comparable.ts'
import { lireTrimestre } from '../modification/normaliser.ts'

/**
 * Fonctions **pures** de lecture d'un tableau (UX-E13-L5, LLD § 5) : clé de comparaison d'un nom, motif d'une cellule, unité dite par un en-tête, tableau tiré d'un
 * texte collé. Aucune ne dépend d'un type d'objet, d'un champ ou d'un classeur précis : rien n'est codé pour un fichier particulier.
 */

/** Clé de comparaison d'un nom : casse, accents, ponctuation et espaces sont sans effet. */
export const cleNom = (nom: string): string => comparable(nom)

/** Distance d'édition entre deux noms déjà réduits par `cleNom`. */
export const distanceNom = (a: string, b: string): number => distanceEdition(a, b)

const ID_CADRE = /^[A-Z]{1,4}(?:-[A-Z]{1,4})?-\d{1,4}(?:-L\d{1,3})?$/
const COURRIEL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[A-Za-z]{2,}$/
const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/
const NUMERO_PERSONNE = /^[12]\d{2}(0[1-9]|1[0-2])\d{8,10}$/
const MONTANT_TEXTE = /^-?\d[\d\s\u00a0\u202f.,]*\s*(?:k|m|md)?\s*(?:€|eur|euros)$|^-?\d[\d\s\u00a0\u202f.,]*\s*(?:k|m|md)$/i
const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/
const DATE_SLASH = /^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/

export const texteDe = (c: Cellule): string => (c === null ? '' : typeof c === 'string' ? c.trim() : String(c))

/**
 * Motif reconnu dans **une** cellule : identifiant de Cadre, trimestre, date, montant écrit avec son unité, pourcentage, ou motif personnel (courriel, téléphone, IBAN,
 * numéro de personne). Nul si rien n'est reconnu. Les motifs personnels sont posés par le code : ils rendent la colonne `sensible` (jamais envoyée au modèle).
 */
export const motifCellule = (cellule: Cellule): MotifColonne | null => {
  const t = texteDe(cellule)
  if (t === '') return null
  const compact = t.replaceAll(/[\s\u00a0\u202f]/g, '')
  if (COURRIEL.test(t)) return 'courriel'
  if (IBAN.test(compact.toUpperCase()) && compact.length >= 14) return 'iban'
  if (typeof cellule === 'string' && NUMERO_PERSONNE.test(compact)) return 'numero_personne'
  if (/^\+?\d[\d\s().-]{8,}$/.test(t) && (compact.match(/\d/g) ?? []).length >= 9 && (/^\+/.test(t) || /^0\d/.test(compact)) && /[\s().+-]/.test(t)) return 'telephone'
  if (ID_CADRE.test(t)) return 'identifiant'
  if (typeof cellule === 'string' && lireTrimestre(t).ok && /[tq]/i.test(t)) return 'trimestre'
  if (DATE_ISO.test(t) || DATE_SLASH.test(t)) return 'date'
  if (/^-?\d+(?:[.,]\d+)?\s*%$/.test(t)) return 'pourcentage'
  if (typeof cellule === 'string' && MONTANT_TEXTE.test(t)) return 'montant'
  return null
}

/**
 * Unité de montant dite par un en-tête (« Budget (k€) », « Coût en milliers d'euros », « M€ », « montant € »), nulle si l'en-tête n'en dit pas. `k€` et `M€` sont
 * testés avant `€` : « k€ » ne se lit pas « euros ».
 */
export const uniteEntete = (entete: string): UniteMontant | null => {
  const t = entete.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase()
  if (/\bk\s?(?:€|eur|euros?)|\bkeur\b|milliers?\b|\bk\b/.test(t)) return 'milliers_euros'
  if (/\bm\s?(?:€|eur|euros?)|\bmeur\b|millions?\b|\bmd?\s?€/.test(t)) return 'millions_euros'
  if (/€|\beuros?\b|\beur\b/.test(t)) return 'euros'
  return null
}

/** Nombre écrit à la française ou à l'anglaise (« 1 234,5 », « 1.234,56 », « 1,234.56 », « 12.5 ») ; `undefined` si ce n'est pas un nombre. */
export const nombreDepuisTexte = (brut: string): number | undefined => {
  let t = brut.replaceAll(/[\s\u00a0\u202f]/g, '').replace(/(?:€|eur|euros)$/i, '')
  if (!/^-?\d[\d.,]*$/.test(t)) return undefined
  const virgule = t.lastIndexOf(',')
  const point = t.lastIndexOf('.')
  if (virgule !== -1 && point !== -1) {
    const decimal = virgule > point ? ',' : '.'
    t = decimal === ',' ? t.replaceAll('.', '').replace(',', '.') : t.replaceAll(',', '')
  } else if (virgule !== -1) t = /^-?\d{1,3}(,\d{3})+$/.test(t) ? t.replaceAll(',', '') : t.replace(',', '.')
  else if (point !== -1 && /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replaceAll('.', '')
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

// --- Tableau tiré d'un texte collé ---------------------------------------------------------------------------------------------

export type TableauTexte = {
  /** Lignes du bloc tableau, déjà découpées en cellules ; la première est celle des en-têtes si `avecEntetes`. */
  readonly lignes: readonly { readonly rang: number; readonly cellules: readonly string[] }[]
  readonly avecEntetes: boolean
  /** Étendue du bloc dans le texte (indices de lignes, fin exclue) : le reste est de la prose. */
  readonly debut: number
  readonly fin: number
}

const SEPARATEURS_TEXTE = ['\t', ';', '|'] as const
const LISTE_ID = /^\s*([A-Z]{1,4}(?:-[A-Z]{1,4})?-\d{1,4}(?:-L\d{1,3})?)\s*[:\-–—=]\s*(.+?)\s*$/

const decouperLigne = (ligne: string, sep: string): string[] => {
  const brut = ligne.split(sep).map((c) => c.trim())
  // Un tableau markdown (`| a | b |`) borde ses lignes de séparateurs.
  if (sep === '|' && brut[0] === '') brut.shift()
  if (sep === '|' && brut.at(-1) === '') brut.pop()
  return brut
}

const estEntete = (cellules: readonly string[]): boolean =>
  cellules.filter((c) => c !== '').length >= 2 && cellules.every((c) => c === '' || (motifCellule(c) === null && nombreDepuisTexte(c) === undefined && !/^\d/.test(c)))

/**
 * Cherche **le plus long bloc de lignes consécutives** de même largeur (2 colonnes au moins) séparées par une tabulation, un point-virgule ou une barre verticale, ou, à
 * défaut, une liste « ID : valeur » (3 lignes au moins). Les lignes de séparation markdown (`---|---`) sont sautées. Rend `null` si le texte n'est pas un tableau : c'est
 * ce qui décide qu'un message est masqué pour le modèle (A9). Le reste du texte est de la prose, jamais lue comme tableau.
 */
export const tableauDepuisTexte = (texte: string): TableauTexte | null => {
  const lignes = texte.split(/\r?\n/)
  let meilleur: TableauTexte | null = null
  for (const sep of SEPARATEURS_TEXTE) {
    let i = 0
    while (i < lignes.length) {
      const l = lignes[i] ?? ''
      if (!l.includes(sep) || /^[\s|:-]+$/.test(l)) {
        i++
        continue
      }
      const largeur = decouperLigne(l, sep).length
      let j = i
      const bloc: { rang: number; cellules: string[] }[] = []
      while (j < lignes.length) {
        const lj = lignes[j] ?? ''
        if (/^[\s|:-]{3,}$/.test(lj) && lj.includes('-')) {
          j++
          continue
        }
        const c = decouperLigne(lj, sep)
        if (!lj.includes(sep) || c.length !== largeur) break
        bloc.push({ rang: j + 1, cellules: c })
        j++
      }
      if (largeur >= 2 && bloc.length >= 2 && (meilleur === null || bloc.length > meilleur.lignes.length)) {
        const avecEntetes = estEntete(bloc[0]?.cellules ?? [])
        if (bloc.length - (avecEntetes ? 1 : 0) >= 1) meilleur = { lignes: bloc, avecEntetes, debut: i, fin: j }
      }
      i = Math.max(j, i + 1)
    }
  }
  if (meilleur !== null) return meilleur
  const liste: { rang: number; cellules: string[] }[] = []
  let debut = -1
  lignes.forEach((l, i) => {
    const m = LISTE_ID.exec(l)
    if (m === null) return
    if (debut === -1) debut = i
    liste.push({ rang: i + 1, cellules: [m[1] ?? '', m[2] ?? ''] })
  })
  return liste.length >= 3 ? { lignes: liste, avecEntetes: false, debut, fin: debut + liste.length } : null
}

/** Le texte du message sans son tableau : de la prose et le repère `[tableau collé : n lignes × m colonnes]`, ce que le modèle voit à la place (A9). */
export const masquerTableau = (texte: string): string | null => {
  const t = tableauDepuisTexte(texte)
  if (t === null) return null
  const lignes = texte.split(/\r?\n/)
  const donnees = t.lignes.length - (t.avecEntetes ? 1 : 0)
  const largeur = t.lignes[0]?.cellules.length ?? 0
  const repere = `[tableau collé : ${String(donnees)} lignes × ${String(largeur)} colonnes]`
  return [...lignes.slice(0, t.debut), repere, ...lignes.slice(t.fin)].filter((l, i, a) => l.trim() !== '' || (i > 0 && a[i - 1]?.trim() !== '')).join('\n').trim()
}
