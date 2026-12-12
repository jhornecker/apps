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
/** Un montant écrit en texte tient en quelques dizaines de caractères ; au-delà, la regex n'est pas appliquée (pas de retour arrière sur une cellule piégée). */
const LONGUEUR_MAX_MONTANT = 40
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
  return motifPersonnel(cellule, t, compact) ?? motifStructure(cellule, t)
}

const estTelephone = (t: string, compact: string): boolean =>
  /^\+?\d[\d\s().-]{8,}$/.test(t) && (compact.match(/\d/g) ?? []).length >= 9 && (/^\+/.test(t) || /^0\d/.test(compact)) && /[\s().+-]/.test(t)

/** Motifs personnels : courriel, IBAN, numéro de personne, téléphone. */
const motifPersonnel = (cellule: Cellule, t: string, compact: string): MotifColonne | null => {
  if (COURRIEL.test(t)) return 'courriel'
  if (IBAN.test(compact.toUpperCase()) && compact.length >= 14) return 'iban'
  if (typeof cellule === 'string' && NUMERO_PERSONNE.test(compact)) return 'numero_personne'
  return estTelephone(t, compact) ? 'telephone' : null
}

/** Motifs de structure : identifiant, trimestre, date, pourcentage, montant. */
const motifStructure = (cellule: Cellule, t: string): MotifColonne | null => {
  if (ID_CADRE.test(t)) return 'identifiant'
  if (typeof cellule === 'string' && lireTrimestre(t).ok && /[tq]/i.test(t)) return 'trimestre'
  if (DATE_ISO.test(t) || DATE_SLASH.test(t)) return 'date'
  if (/^-?\d+(?:[.,]\d+)?\s*%$/.test(t)) return 'pourcentage'
  if (typeof cellule === 'string' && t.length <= LONGUEUR_MAX_MONTANT && MONTANT_TEXTE.test(t)) return 'montant'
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
  /** Lignes du bloc tableau lu (le plus long), déjà découpées en cellules ; la première est celle des en-têtes si `avecEntetes`. */
  readonly lignes: readonly { readonly rang: number; readonly cellules: readonly string[] }[]
  readonly avecEntetes: boolean
  /** Étendue du bloc lu dans le texte (indices de lignes, fin exclue). */
  readonly debut: number
  readonly fin: number
  /**
   * Indices (à partir de 0) de **toutes** les lignes reconnues comme tableau : tous les blocs, les lignes de largeur voisine qui les prolongent, toute la liste
   * « ID : valeur » (rangs réels, même séparée par des lignes vides). C'est ce que `masquerTableau` retire pour le modèle (A9).
   */
  readonly rangsMasques: readonly number[]
  /** Nombre de cellules de chaque ligne masquée (indice de ligne → largeur), pour écrire le repère. */
  readonly largeurs: ReadonlyMap<number, number>
}

const SEPARATEURS_TEXTE = ['\t', ';', '|', ','] as const
/** Ligne « ID : valeur » : bornée avant la regex (le motif `(.+?)\s*$` revient en arrière sur une longue ligne d'espaces). */
const LONGUEUR_MAX_LIGNE_LISTE = 2000
const LISTE_ID = /^\s*([A-Z]{1,4}(?:-[A-Z]{1,4})?-\d{1,4}(?:-L\d{1,3})?)\s*[:\-–—=]\s*(.+?)\s*$/
const LIGNE_TRAIT = /^[\s|:-]{3,}$/

const decouperLigne = (ligne: string, sep: string): string[] => {
  const brut = ligne.split(sep).map((c) => c.trim())
  // Un tableau markdown (`| a | b |`) borde ses lignes de séparateurs.
  if (sep === '|' && brut[0] === '') brut.shift()
  if (sep === '|' && brut.at(-1) === '') brut.pop()
  return brut
}

const estEntete = (cellules: readonly string[]): boolean =>
  cellules.filter((c) => c !== '').length >= 2 && cellules.every((c) => c === '' || (motifCellule(c) === null && nombreDepuisTexte(c) === undefined && !/^\d/.test(c)))

type Bloc = { rang: number; cellules: string[] }
type MeilleurBloc = Omit<TableauTexte, 'rangsMasques' | 'largeurs'>

/** Bloc de lignes consécutives de même largeur qui commence en `i` ; retourne les lignes et l'indice de la première ligne qui n'en est plus. */
const blocDeLignes = (lignes: readonly string[], i: number, sep: string, largeur: number): { bloc: Bloc[]; fin: number } => {
  let j = i
  const bloc: Bloc[] = []
  while (j < lignes.length) {
    const lj = lignes[j] ?? ''
    if (LIGNE_TRAIT.test(lj) && lj.includes('-')) {
      j++
      continue
    }
    const c = decouperLigne(lj, sep)
    if (!lj.includes(sep) || c.length !== largeur) break
    bloc.push({ rang: j + 1, cellules: c })
    j++
  }
  return { bloc, fin: j }
}

/** Fin du groupe masqué : le bloc (jusqu'à `j`) et les lignes de largeur voisine qui le prolongent (une cellule en moins ou en trop reste une ligne du tableau). */
const finDuGroupeMasque = (lignes: readonly string[], j: number, sep: string): number => {
  let k = j
  while (k < lignes.length && (lignes[k] ?? '').includes(sep) && !LIGNE_TRAIT.test(lignes[k] ?? '') && decouperLigne(lignes[k] ?? '', sep).length >= 2) k++
  return k
}

type EtatTableau = { meilleur: MeilleurBloc | null; readonly masques: Set<number>; readonly largeurs: Map<number, number> }

/** Retient le bloc s'il forme un tableau (plus long que le précédent) et masque ses lignes ; retourne l'indice où reprendre la lecture. */
const retenirBloc = (lignes: readonly string[], sep: string, i: number, bloc: Bloc[], fin: number, etat: EtatTableau): number => {
  const avecEntetes = estEntete(bloc[0]?.cellules ?? [])
  if (bloc.length - (avecEntetes ? 1 : 0) < 1) return fin
  if (etat.meilleur === null || bloc.length > etat.meilleur.lignes.length) etat.meilleur = { lignes: bloc, avecEntetes, debut: i, fin }
  const k = finDuGroupeMasque(lignes, fin, sep)
  for (let m = i; m < k; m++) {
    etat.masques.add(m)
    etat.largeurs.set(m, decouperLigne(lignes[m] ?? '', sep).length)
  }
  return k
}

/** Parcourt le texte pour un séparateur : retient le plus long bloc et masque toutes les lignes reconnues. */
const lireBlocs = (lignes: readonly string[], sep: string, etat: EtatTableau): void => {
  const minimum = sep === ',' ? 3 : 2
  let i = 0
  while (i < lignes.length) {
    const l = lignes[i] ?? ''
    if (!l.includes(sep) || LIGNE_TRAIT.test(l)) {
      i++
      continue
    }
    const largeur = decouperLigne(l, sep).length
    const { bloc, fin } = blocDeLignes(lignes, i, sep, largeur)
    const j = largeur >= minimum && bloc.length >= minimum ? retenirBloc(lignes, sep, i, bloc, fin, etat) : fin
    i = Math.max(j, i + 1)
  }
}

/** Lignes de la forme « ID : valeur », à leur rang réel. */
const listeIdValeur = (lignes: readonly string[]): Bloc[] => {
  const liste: Bloc[] = []
  lignes.forEach((l, i) => {
    const m = l.length <= LONGUEUR_MAX_LIGNE_LISTE ? LISTE_ID.exec(l) : null
    if (m !== null) liste.push({ rang: i + 1, cellules: [m[1] ?? '', m[2] ?? ''] })
  })
  return liste
}

/**
 * Cherche le tableau d'un texte : **le plus long bloc de lignes consécutives** de même largeur (2 colonnes au moins) séparées par une tabulation, un point-virgule, une
 * barre verticale ou une virgule (trois colonnes et trois lignes au moins pour la virgule, qui est aussi de la prose), ou, à défaut, une liste « ID : valeur » (3 lignes au
 * moins). Ce bloc est celui qu'on lit. Pour le masquage, `rangsMasques` couvre **toutes** les lignes reconnues, pas seulement ce bloc. Les lignes de séparation markdown
 * (`---|---`) sont sautées. Rend `null` si le texte n'est pas un tableau : c'est ce qui décide qu'un message est masqué pour le modèle (A9).
 */
export const tableauDepuisTexte = (texte: string): TableauTexte | null => {
  const lignes = texte.split(/\r?\n/)
  const etat: EtatTableau = { meilleur: null, masques: new Set<number>(), largeurs: new Map<number, number>() }
  for (const sep of SEPARATEURS_TEXTE) lireBlocs(lignes, sep, etat)
  // Liste « ID : valeur » : toutes les lignes qui ont cette forme, à leur rang réel.
  const liste = listeIdValeur(lignes)
  if (liste.length >= 3) {
    for (const l of liste) {
      etat.masques.add(l.rang - 1)
      etat.largeurs.set(l.rang - 1, 2)
    }
    etat.meilleur ??= { lignes: liste, avecEntetes: false, debut: (liste[0]?.rang ?? 1) - 1, fin: liste.at(-1)?.rang ?? 1 }
  }
  if (etat.meilleur === null) return null
  const rangsMasques = [...etat.masques].sort((a, b) => a - b)
  return { ...etat.meilleur, rangsMasques, largeurs: etat.largeurs }
}

/** Dernière ligne masquée du groupe qui commence en `i` (les lignes vides ou de trait entre deux lignes masquées font partie du groupe). */
const dernierDuGroupe = (lignes: readonly string[], i: number, masque: ReadonlySet<number>): number => {
  let fin = i
  let dernier = i
  while (fin < lignes.length && (masque.has(fin) || (lignes[fin] ?? '').trim() === '' || LIGNE_TRAIT.test(lignes[fin] ?? ''))) {
    if (masque.has(fin)) dernier = fin
    fin++
  }
  return dernier
}

/** Repère qui remplace le groupe de lignes masquées `i`..`dernier`. */
const repereDuGroupe = (t: TableauTexte, lignes: readonly string[], i: number, dernier: number): string => {
  const groupe = t.rangsMasques.filter((m) => m >= i && m <= dernier)
  const estLu = i <= t.debut && t.debut <= dernier
  const donnees = groupe.filter((m) => !LIGNE_TRAIT.test(lignes[m] ?? '')).length - (estLu && t.avecEntetes ? 1 : 0)
  const largeur = estLu ? (t.lignes[0]?.cellules.length ?? 0) : Math.max(0, ...groupe.map((m) => t.largeurs.get(m) ?? 0))
  return `[tableau collé : ${String(donnees)} lignes × ${String(largeur)} colonnes]`
}

/**
 * Le texte du message sans son tableau : de la prose et, à la place de chaque groupe de lignes de tableau, le repère `[tableau collé : n lignes × m colonnes]`, ce que le
 * modèle voit (A9). Toutes les lignes reconnues partent, pas seulement le bloc lu ; des lignes vides entre deux lignes de tableau ne séparent pas deux groupes.
 */
export const masquerTableau = (texte: string): string | null => {
  const t = tableauDepuisTexte(texte)
  if (t === null) return null
  const lignes = texte.split(/\r?\n/)
  const masque = new Set(t.rangsMasques)
  const sortie: string[] = []
  let i = 0
  while (i < lignes.length) {
    if (!masque.has(i)) {
      sortie.push(lignes[i] ?? '')
      i++
      continue
    }
    const dernier = dernierDuGroupe(lignes, i, masque)
    sortie.push(repereDuGroupe(t, lignes, i, dernier))
    i = dernier + 1
  }
  return sortie.filter((l, k, a) => l.trim() !== '' || (k > 0 && a[k - 1]?.trim() !== '')).join('\n').trim()
}
