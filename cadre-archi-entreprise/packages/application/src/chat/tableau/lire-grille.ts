import { err, MOTIFS_PERSONNELS, ok, type Conversation, type Result } from '@cadre/domaine'
import type { Cellule, Feuille } from '../../ports/import.ts'
import type { ContexteOutilChat } from '../outils-chat.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { ouvrirClasseur, positionMessage } from './lire-tableau.ts'
import type { EntreeLireTableau, RefusLireTableau } from './schemas.ts'
import { motifCellule, nombreDepuisTexte, tableauDepuisTexte, texteDe } from './texte.ts'

/**
 * `lire_tableau` (UX-E13-L6, LLD mcp-ecriture § 9) : le corps de la lecture **libre** d'un tableau. Contrairement à `preparer_masse_source`, aucune ligne d'en-têtes n'est
 * cherchée : la feuille est une grille de cellules adressées comme dans Excel (A1), pour que le modèle lise un classeur de forme libre (un budget, un phasage, des
 * pourcentages). Lecture seule : rien n'est rangé ni écrit. Les totaux sont **calculés par le code** (`synthese`), jamais par le modèle.
 */

/** Cellules rendues par un appel (LLD § 9) ; `LIMITES_CHAT.resultatOutil` borne en plus le texte rendu. */
export const CELLULES_LIRE_TABLEAU_MAX = 2000
/** Lectures par conversation (LLD § 10). */
export const LECTURES_TABLEAU_MAX = 10

/** Nombre d'appels à `lire_tableau` déjà faits dans la conversation. */
export const lecturesFaites = (conversation: Conversation): number =>
  conversation.messages.reduce((n, m) => n + (m.role === 'assistant' ? m.appels.filter((a) => a.nom === 'lire_tableau').length : 0), 0)

/** Une grille lue : ses lignes (rang Excel à partir de 1), les lignes et colonnes masquées, et les feuilles du classeur. */
export type Grille = {
  readonly feuille: string | null
  readonly feuilles: readonly { readonly nom: string; readonly lignes: number; readonly colonnes: number }[]
  readonly lignes: ReadonlyArray<readonly Cellule[]>
  readonly lignesMasquees: ReadonlySet<number>
  readonly colonnesMasquees: ReadonlySet<number>
}

type Refus = { readonly code: RefusLireTableau; readonly detail?: string }
const refus = (code: RefusLireTableau, detail?: string): Result<never, Refus> => err(detail === undefined ? { code } : { code, detail })

/** Lettres d'une colonne (1 → A, 27 → AA) et l'inverse. */
export const lettres = (rang: number): string => {
  let n = rang
  let s = ''
  while (n > 0) {
    const r = (n - 1) % 26
    s = String.fromCharCode(65 + r) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}
export const rangColonne = (l: string): number => [...l].reduce((n, c) => n * 26 + (c.charCodeAt(0) - 64), 0)

/** Une plage `A1:N60` lue en rangs (à partir de 1) ; `null` si elle est à l'envers. */
export const lirePlage = (plage: string): { readonly l1: number; readonly c1: number; readonly l2: number; readonly c2: number } | null => {
  const m = /^([A-Z]{1,3})(\d+):([A-Z]{1,3})(\d+)$/.exec(plage)
  if (m === null) return null
  const c1 = rangColonne(m[1] ?? '')
  const l1 = Number(m[2])
  const c2 = rangColonne(m[3] ?? '')
  const l2 = Number(m[4])
  return c2 < c1 || l2 < l1 ? null : { l1, c1, l2, c2 }
}

const nette = (c: Cellule): Cellule => {
  // Une donnée personnelle (courriel, téléphone, IBAN, numéro de personne) n'est jamais rendue au modèle : le code la remplace par son genre (LLD § 10).
  const motif = motifCellule(c)
  if (motif !== null && (MOTIFS_PERSONNELS as readonly string[]).includes(motif)) return `[masqué : ${motif}]`
  // eslint-disable-next-line no-control-regex -- retire les caractères de contrôle d'une cellule
  return typeof c === 'string' ? c.replaceAll(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, LIMITES_CHAT.celluleTranscrite) : c
}
const largeur = (lignes: ReadonlyArray<readonly Cellule[]>): number => lignes.reduce((m, l) => Math.max(m, l.length), 0)
const visible = (f: Feuille): boolean => f.masquee !== true

/** La grille d'une feuille de classeur : la feuille nommée, sinon la première visible qui a du contenu. */
export const grilleDeFeuilles = (feuilles: readonly Feuille[], nom?: string): Result<Grille, Refus> => {
  const visibles = feuilles.filter(visible)
  const resume = visibles.map((f) => ({ nom: f.nom.slice(0, 31), lignes: f.lignes.length, colonnes: largeur(f.lignes) }))
  const f = nom === undefined ? visibles.find((x) => x.lignes.some((l) => l.some((c) => texteDe(c) !== ''))) : visibles.find((x) => x.nom === nom)
  if (f === undefined) return nom === undefined ? refus('source_illisible') : refus('plage_invalide', 'feuille_inconnue')
  return ok({ feuille: f.nom.slice(0, 31), feuilles: resume, lignes: f.lignes, lignesMasquees: new Set(f.lignesMasquees ?? []), colonnesMasquees: new Set(f.colonnesMasquees ?? []) })
}

/** La grille d'un texte (message collé, document texte) : le bloc tableau repéré par `tableauDepuisTexte`, en-têtes compris, sur une seule « feuille ». */
export const grilleDeTexte = (texte: string): Result<Grille, Refus> => {
  const t = tableauDepuisTexte(texte)
  if (t === null) return refus('source_illisible')
  const lignes = t.lignes.map((l) => l.cellules)
  return ok({ feuille: null, feuilles: [], lignes, lignesMasquees: new Set(), colonnesMasquees: new Set() })
}

/** Résout la source désignée en grille. Un fichier retiré, absent ou d'un format non tabulaire sans tableau repérable est illisible. */
export const lireGrille = async (ctx: ContexteOutilChat, entree: EntreeLireTableau): Promise<Result<Grille, Refus>> => {
  const { conversation } = ctx
  // Les lectures des tours précédents sont dans la conversation (celles du tour en cours n'y sont pas encore) : au plafond, la lecture est refusée.
  if (lecturesFaites(conversation) >= LECTURES_TABLEAU_MAX) return refus('trop_de_lectures', `plafond ${String(LECTURES_TABLEAU_MAX)}`)
  if (entree.source.genre === 'texte_colle') {
    const pos = positionMessage(conversation, entree.source.message)
    const m = pos === undefined ? undefined : conversation.messages[pos]
    return m?.role === 'utilisateur' ? grilleDeTexte(m.texte) : refus('source_illisible')
  }
  const fichier = entree.source.fichier
  const meta = conversation.fichiers.find((f) => f.id === fichier)
  if (meta === undefined || meta.retireLe !== null) return refus('source_illisible')
  if (meta.format === 'xlsx' || meta.format === 'csv') {
    const classeur = await ouvrirClasseur(ctx.deps, ctx.utilisateur.id, conversation as Conversation, meta.id)
    return classeur.ok ? grilleDeFeuilles(classeur.valeur.feuilles, entree.feuille) : refus('source_illisible')
  }
  return grilleDeTexte(meta.passages.map((p) => p.texte).join('\n'))
}

type LigneRendue = { readonly r: number; readonly c: Readonly<Record<string, Cellule>> }

/** Transcrit une zone de la grille : seules les cellules non vides, lignes et colonnes masquées sautées. */
const transcrire = (g: Grille, l1: number, c1: number, l2: number, c2: number): LigneRendue[] => {
  const rendu: LigneRendue[] = []
  for (let r = l1; r <= Math.min(l2, g.lignes.length); r++) {
    if (g.lignesMasquees.has(r)) continue
    const ligne = g.lignes[r - 1] ?? []
    const c: Record<string, Cellule> = {}
    for (let k = c1; k <= Math.min(c2, ligne.length); k++) {
      if (g.colonnesMasquees.has(k)) continue
      const v = ligne[k - 1] ?? null
      if (texteDe(v) !== '') c[lettres(k)] = nette(v)
    }
    if (Object.keys(c).length > 0) rendu.push({ r, c })
  }
  return rendu
}

/** Nombre d'une cellule : un nombre, ou un texte qui en est un (« 1 200 », « 12,5 % » non : le code ne devine pas les pourcentages). */
const nombreDe = (c: Cellule): number | undefined => (typeof c === 'number' ? c : typeof c === 'string' ? nombreDepuisTexte(c) : undefined)

/** Synthèse d'une colonne, calculée par le code sur les lignes `l1`..`l2` visibles : nombre de cellules numériques, somme, min, max, et les cellules non numériques comptées à part. */
export const synthetiser = (g: Grille, colonne: string, operation: 'nombre' | 'somme' | 'min' | 'max', l1 = 1, l2 = g.lignes.length) => {
  const k = rangColonne(colonne)
  const nombres: number[] = []
  let autres = 0
  for (let r = l1; r <= Math.min(l2, g.lignes.length); r++) {
    if (g.lignesMasquees.has(r)) continue
    const v = g.lignes[r - 1]?.[k - 1] ?? null
    if (texteDe(v) === '') continue
    const n = nombreDe(v)
    if (n === undefined || !Number.isFinite(n)) autres++
    else nombres.push(n)
  }
  const valeur = operation === 'nombre' ? nombres.length
    : nombres.length === 0 ? null
      : operation === 'somme' ? Math.round(nombres.reduce((s, x) => s + x, 0) * 1e6) / 1e6
        : operation === 'min' ? Math.min(...nombres) : Math.max(...nombres)
  return { colonne, operation, lignes: [l1, Math.min(l2, g.lignes.length)] as const, valeur, cellulesNumeriques: nombres.length, cellulesNonNumeriques: autres }
}

/** Réponse de l'outil, bornée en cellules puis en caractères ; `tronque` dit à quelle ligne la transcription s'arrête. */
export const repondre = (g: Grille, entree: EntreeLireTableau): Result<Record<string, unknown>, Refus> => {
  const plage = entree.plage === undefined ? null : lirePlage(entree.plage)
  if (entree.plage !== undefined && plage === null) return refus('plage_invalide')
  const tete = { feuille: g.feuille, feuilles: g.feuilles, dimensions: { lignes: g.lignes.length, colonnes: lettres(Math.max(1, largeur(g.lignes))) } }
  const synthese = entree.synthese === undefined ? undefined : synthetiser(g, entree.synthese.colonne, entree.synthese.operation, plage?.l1, plage?.l2)
  if (plage !== null && (plage.l2 - plage.l1 + 1) * (plage.c2 - plage.c1 + 1) > CELLULES_LIRE_TABLEAU_MAX && synthese === undefined) return refus('trop_de_cellules', `plafond ${String(CELLULES_LIRE_TABLEAU_MAX)}`)
  // Sans plage : un aperçu (les premières lignes, toutes colonnes) ; avec une synthèse seule, pas de transcription.
  const zone = plage ?? (synthese === undefined ? { l1: 1, c1: 1, l2: LIMITES_CHAT.apercuLignes, c2: largeur(g.lignes) } : null)
  const cellules = zone === null ? [] : transcrire(g, zone.l1, zone.c1, zone.l2, zone.c2)
  const reponse: Record<string, unknown> = { ok: true, ...tete, ...(zone === null ? {} : { plage: `${lettres(zone.c1)}${String(zone.l1)}:${lettres(Math.max(zone.c1, zone.c2))}${String(zone.l2)}`, cellules }), ...(synthese === undefined ? {} : { synthese }) }
  // Borne en caractères : on retire des lignes par la fin et on dit où la lecture s'arrête (le modèle redemande la suite par une plage).
  let rendues = cellules
  while (rendues.length > 0 && JSON.stringify({ ...reponse, cellules: rendues }).length > LIMITES_CHAT.resultatOutil - 200) rendues = rendues.slice(0, Math.max(0, Math.floor(rendues.length * 0.8)))
  if (rendues.length < cellules.length) return ok({ ...reponse, cellules: rendues, tronque: { derniereLigne: rendues.at(-1)?.r ?? null, suite: 'redemander avec une plage qui commence plus bas' } })
  return ok(reponse)
}
