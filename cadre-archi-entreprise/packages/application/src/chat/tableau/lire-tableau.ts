import { COLONNES_SOURCE_MAX, err, LIGNES_SOURCE_MAX, LONGUEUR_ENTETE_MAX, ok, type Conversation, type FichierId, type RefusSourceTableau, type Result } from '@cadre/domaine'
import { empreinteTexte } from '../../commandes/empreinte.ts'
import type { Cellule, Classeur, Feuille } from '../../ports/import.ts'
import type { DepsChat } from '../deps.ts'
import { motifCellule, nombreDepuisTexte, tableauDepuisTexte, texteDe } from './texte.ts'

/**
 * Un tableau lu **par le code** (UX-E13-L5, § 5) : en-têtes, lignes de données et colonnes masquées. Il vit le temps d'un appel de l'outil : il n'est **jamais rangé**
 * (ni dans la conversation, ni dans le référentiel) ; on le relit de la source à chaque besoin. Les cellules ne vont jamais au modèle.
 */
export type LigneTableau = { readonly rang: number; readonly cellules: readonly Cellule[] }
export type TableauLu = {
  /** Un en-tête par colonne (rang 1 = indice 0), tronqué à `LONGUEUR_ENTETE_MAX` ; vide si la source n'en a pas. */
  readonly entetes: readonly string[]
  readonly sansEntetes: boolean
  readonly lignes: readonly LigneTableau[]
  /** Rangs (à partir de 1) des colonnes masquées dans le classeur. */
  readonly masquees: ReadonlySet<number>
  readonly feuille: string | null
  readonly formulesSansValeur: number
  readonly empreinte: string
}

export type RefusLecture = { readonly code: RefusSourceTableau; readonly nombre?: number; readonly plafond?: number }
const refus = (code: RefusSourceTableau, plus: { nombre?: number; plafond?: number } = {}): Result<never, RefusLecture> => err({ code, ...plus })

/** Où la source se lit : un message de l'utilisateur (rang absolu) ou un fichier de la conversation. */
export type RefSource = { readonly genre: 'texte_colle'; readonly message: number } | { readonly genre: 'document'; readonly fichier: FichierId }

/** Rang absolu du message de l'utilisateur désigné (`rang` : 0 = le dernier, 1 = l'avant-dernier…), ou `undefined`. */
export const positionMessage = (conversation: Conversation, rang: number): number | undefined =>
  conversation.messages.flatMap((m, i) => (m.role === 'utilisateur' ? [i] : [])).at(-1 - rang)

// eslint-disable-next-line no-control-regex -- retire les caractères de contrôle d'une cellule
const nette = (c: Cellule): Cellule => (typeof c === 'string' ? c.replaceAll(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '') : c)
const vide = (l: readonly Cellule[]): boolean => l.every((c) => texteDe(c) === '')
const entetePropre = (c: Cellule): string => texteDe(c).replaceAll(/\s+/g, ' ').slice(0, LONGUEUR_ENTETE_MAX)
const TOTAL = /^\s*(?:sous[- ])?totaux?\b/i

/** Une ligne d'en-têtes : au moins deux cellules remplies, aucun identifiant de Cadre, et surtout du texte (pas des nombres ni des dates). */
const ressembleEntetes = (l: readonly Cellule[]): boolean => {
  const remplies = l.filter((c) => texteDe(c) !== '')
  if (remplies.length < 2) return false
  if (remplies.some((c) => motifCellule(c) === 'identifiant')) return false
  const texte = remplies.filter((c) => typeof c === 'string' && nombreDepuisTexte(c) === undefined && motifCellule(c) === null)
  return texte.length / remplies.length >= 0.6
}

const cleCellule = (c: Cellule): string => texteDe(c).replaceAll(/\s+/g, ' ').toLowerCase()

/** Les cellules (toutes colonnes) des lignes qui suivent `indice`, sous leur forme de comparaison. */
const valeursApres = (lignes: readonly (readonly Cellule[])[], indice: number): ReadonlySet<string> =>
  new Set(lignes.slice(indice + 1).flatMap((l) => l.map(cleCellule)).filter((t) => t !== ''))

/**
 * Une ligne n'est un en-tête que si au moins **60 %** de ses cellules sont **distinctes** de toutes les valeurs des lignes suivantes : un en-tête décrit une colonne, il
 * n'est pas une de ses valeurs. Sinon (« Préparé par ; Jean Dupont », une liste de noms), c'est une ligne de données, et ses cellules ne partiront jamais comme en-têtes.
 */
const enteteCredible = (lignes: readonly (readonly Cellule[])[], indice: number): boolean => {
  const remplies = (lignes[indice] ?? []).map(cleCellule).filter((t) => t !== '')
  if (remplies.length === 0) return false
  const apres = valeursApres(lignes, indice)
  return remplies.filter((t) => !apres.has(t)).length / remplies.length >= 0.6
}

/**
 * Cherche les en-têtes parmi les **10 premières lignes** : la première ligne qui ressemble à des en-têtes ; si `enteteCredible` ne l'accepte pas, ce n'est pas un en-tête : le tableau est lu **sans en-têtes** (colonnes décidées par le contenu, question « type à confirmer » si besoin) et cette ligne devient
 * une donnée. À défaut, une première ligne qui porte déjà un identifiant de Cadre est une liste sans en-têtes (l'identifiant se reconnaît à son motif, pas à un nom de
 * colonne). Sinon `en_tetes_introuvables`.
 */
const trouverEntetes = (lignes: readonly (readonly Cellule[])[]): { readonly indice: number; readonly sans: boolean } | undefined => {
  for (let i = 0; i < Math.min(10, lignes.length); i++) {
    if (!ressembleEntetes(lignes[i] ?? [])) continue
    // La première ligne qui y ressemble décide : si elle n'est pas crédible, on ne cherche pas plus bas (une ligne de données suivante passerait pour un en-tête).
    return { indice: i, sans: !enteteCredible(lignes, i) }
  }
  const premiere = lignes.findIndex((l) => !vide(l))
  return premiere !== -1 && premiere < 10 && (lignes[premiere] ?? []).some((c) => motifCellule(c) === 'identifiant') ? { indice: premiere, sans: true } : undefined
}

type Brute = { readonly lignes: readonly (readonly Cellule[])[]; readonly rangs: readonly number[]; readonly masquees: ReadonlySet<number>; readonly feuille: string | null; readonly formulesSansValeur: number; readonly sansEntetesForce?: boolean }

const construire = (b: Brute): Result<TableauLu, RefusLecture> => {
  const trouve = b.sansEntetesForce === true ? { indice: -1, sans: true } : trouverEntetes(b.lignes)
  if (trouve === undefined) return refus('en_tetes_introuvables')
  const debut = trouve.sans ? Math.max(0, trouve.indice) : trouve.indice + 1
  const donnees: LigneTableau[] = []
  for (let i = debut; i < b.lignes.length; i++) {
    const cellules = (b.lignes[i] ?? []).slice(0, COLONNES_SOURCE_MAX).map(nette)
    if (vide(cellules)) continue
    const premiere = cellules.map(texteDe).find((t) => t !== '') ?? ''
    if (TOTAL.test(premiere)) continue
    donnees.push({ rang: b.rangs[i] ?? i + 1, cellules })
  }
  if (donnees.length === 0) return refus('source_vide')
  if (donnees.length > LIGNES_SOURCE_MAX) return refus('trop_de_lignes', { nombre: donnees.length, plafond: LIGNES_SOURCE_MAX })
  const largeur = Math.min(COLONNES_SOURCE_MAX, Math.max(trouve.sans ? 0 : (b.lignes[trouve.indice] ?? []).length, ...donnees.map((l) => l.cellules.length)))
  // Jamais un en-tête égal à une valeur de sa colonne : il partirait comme en-tête alors que c'est une cellule.
  const valeurs = trouve.sans ? new Set<string>() : valeursApres(b.lignes, trouve.indice)
  const entetes = Array.from({ length: largeur }, (_, j) => {
    const c = (b.lignes[trouve.indice] ?? [])[j] ?? null
    return trouve.sans || valeurs.has(cleCellule(c)) ? '' : entetePropre(c)
  })
  const lignes = donnees.map((l) => ({ rang: l.rang, cellules: Array.from({ length: largeur }, (_, j) => l.cellules[j] ?? null) }))
  return ok({
    entetes, sansEntetes: trouve.sans, lignes, masquees: b.masquees, feuille: b.feuille, formulesSansValeur: b.formulesSansValeur,
    empreinte: empreinteTexte(JSON.stringify([entetes, lignes.map((l) => l.cellules)])),
  })
}

/** Texte (message collé, document texte) : le bloc tableau repéré par `tableauDepuisTexte`, le reste est de la prose. */
export const tableauDepuisTexteBrut = (texte: string): Result<TableauLu, RefusLecture> => {
  const t = tableauDepuisTexte(texte)
  if (t === null) return refus('source_illisible')
  return construire({ lignes: t.lignes.map((l) => l.cellules), rangs: t.lignes.map((l) => l.rang), masquees: new Set(), feuille: null, formulesSansValeur: 0, sansEntetesForce: !t.avecEntetes })
}

const lignesNonVides = (f: Feuille): number => f.lignes.filter((l) => !vide(l)).length

/**
 * La feuille lue d'un classeur : la feuille visible qui compte le plus de lignes (une feuille masquée n'est jamais lue ; `listes` et `lisez-moi` du fichier d'arbitrage non
 * plus). `undefined` : aucune feuille lisible.
 */
export const feuilleLue = (classeur: Classeur, nom?: string): Feuille | undefined => {
  const visibles = classeur.feuilles.filter((f) => f.masquee !== true && !/^(listes|lisez-moi)$/i.test(f.nom) && lignesNonVides(f) >= 2)
  if (nom !== undefined) return visibles.find((f) => f.nom === nom)
  return visibles.reduce<Feuille | undefined>((m, f) => (m === undefined || lignesNonVides(f) > lignesNonVides(m) ? f : m), undefined)
}

export const tableauDepuisFeuille = (f: Feuille): Result<TableauLu, RefusLecture> => {
  const masquees = new Set(f.colonnesMasquees ?? [])
  return construire({ lignes: f.lignes, rangs: f.lignes.map((_, i) => i + 1), masquees, feuille: f.nom.slice(0, 64), formulesSansValeur: f.formulesSansValeur ?? 0 })
}

/** Octets d'un fichier tabulaire de la conversation (`xlsx`, `csv`), lus par le lecteur de son format, formules en valeur en cache. */
export const ouvrirClasseur = async (deps: DepsChat, proprietaire: string, conversation: Conversation, fichier: FichierId): Promise<Result<Classeur, RefusLecture>> => {
  const meta = conversation.fichiers.find((f) => f.id === fichier)
  if (meta === undefined) return refus('source_illisible')
  if (meta.retireLe !== null) return refus('fichier_retire')
  const lecteur = meta.format === 'xlsx' ? deps.lecteur : meta.format === 'csv' ? deps.lecteurCsv : undefined
  if (lecteur === undefined) return refus('source_illisible')
  const octets = await deps.conversations?.lireFichier(proprietaire, conversation.id, fichier)
  if (octets === undefined) return refus('source_illisible')
  const lu = lecteur.lire(octets, { formules: 'valeur_en_cache' })
  return lu.ok ? ok(lu.valeur) : refus('source_illisible')
}

/**
 * Lit la source d'une lecture : message collé, document texte, classeur ou csv. Ne touche à rien. `ouvert` : le classeur déjà ouvert par l'appelant (un fichier n'est lu qu'une fois par
 * appel de l'outil, UX-E13-L5 n° 21).
 */
export const lireTableau = async (
  deps: DepsChat, proprietaire: string, conversation: Conversation, ref: RefSource, feuille?: string | null, ouvert?: Classeur,
): Promise<Result<TableauLu, RefusLecture>> => {
  if (ref.genre === 'texte_colle') {
    const m = conversation.messages[ref.message]
    return m?.role === 'utilisateur' ? tableauDepuisTexteBrut(m.texte) : refus('source_vide')
  }
  const meta = conversation.fichiers.find((f) => f.id === ref.fichier)
  if (meta === undefined) return refus('source_illisible')
  if (meta.retireLe !== null) return refus('fichier_retire')
  if (meta.format === 'xlsx' || meta.format === 'csv') {
    const classeur = ouvert === undefined ? await ouvrirClasseur(deps, proprietaire, conversation, ref.fichier) : ok(ouvert)
    if (!classeur.ok) return classeur
    const f = feuilleLue(classeur.valeur, feuille ?? undefined)
    return f === undefined ? refus('source_vide') : tableauDepuisFeuille(f)
  }
  // Document texte (md, txt, docx, pdf) : le texte extrait au dépôt, un passage par morceau.
  return tableauDepuisTexteBrut(meta.passages.map((p) => p.texte).join('\n'))
}
