import type { ChampSaisie, GenreColonne, MotifColonne, ProfilColonne } from '@cadre/domaine'
import { MOTIFS_PERSONNELS } from '@cadre/domaine'
import type { Cellule } from '../../ports/import.ts'
import type { LigneTableau, TableauLu } from './lire-tableau.ts'
import { motifCellule, nombreDepuisTexte, texteDe } from './texte.ts'
import { convertirCellule, cleValeur, type ContexteConversion } from './valeurs.ts'

/**
 * Profil d'une colonne (UX-E13-L5, § 4, § 5 « Profiler ») : **ce que le modèle d'analyse voit d'elle avec son en-tête** : des comptes, des parts et des codes. Aucune cellule ne
 * sort de cette fonction. Le code décide seul de ce qui est `sensible` (courriel, téléphone, IBAN, numéro de personne) et `masquee`.
 */

const mediane = (valeurs: readonly number[]): number => {
  if (valeurs.length === 0) return 0
  const t = [...valeurs].sort((a, b) => a - b)
  return t[Math.floor(t.length / 2)] ?? 0
}

/** Genre d'une cellule seule : booléen, date, entier, décimal ou texte. */
const genreDeCellule = (c: Cellule): GenreColonne => {
  if (typeof c === 'boolean') return 'booleen'
  if (motifCellule(c) === 'date') return 'date'
  const n = typeof c === 'number' ? c : typeof c === 'string' ? nombreDepuisTexte(c.trim()) : undefined
  if (n === undefined) return 'texte'
  return Number.isInteger(n) ? 'entier' : 'decimal'
}

const genreDe = (cellules: readonly Cellule[]): GenreColonne => {
  const genres = new Set<GenreColonne>(cellules.map(genreDeCellule))
  if (genres.size === 0) return 'vide'
  if (genres.size === 1) return [...genres][0] as GenreColonne
  return genres.size === 2 && genres.has('entier') && genres.has('decimal') ? 'decimal' : 'mixte'
}

/** Le motif partagé par au moins 80 % des cellules remplies ; les motifs personnels dès 30 % (prudence : la colonne n'est alors jamais envoyée). */
const motifDe = (cellules: readonly Cellule[]): MotifColonne | null => {
  if (cellules.length === 0) return null
  const comptes = new Map<MotifColonne, number>()
  for (const c of cellules) {
    const m = motifCellule(c)
    if (m !== null) comptes.set(m, (comptes.get(m) ?? 0) + 1)
  }
  for (const m of MOTIFS_PERSONNELS) if ((comptes.get(m) ?? 0) / cellules.length >= 0.3) return m
  const [meilleur, n] = [...comptes].sort((a, b) => b[1] - a[1])[0] ?? [null, 0]
  return meilleur !== null && n / cellules.length >= 0.8 ? meilleur : null
}

/** Cellules distinctes (50 au plus) : l'échantillon sur lequel on mesure la lisibilité de chaque champ, pour que le profil reste peu coûteux. */
const echantillon = (cellules: readonly Cellule[]): Cellule[] => {
  const vues = new Set<string>()
  const sortie: Cellule[] = []
  for (const c of cellules) {
    const k = cleValeur(c)
    if (vues.has(k)) continue
    vues.add(k)
    sortie.push(c)
    if (sortie.length >= 50) break
  }
  return sortie
}

/** Contexte de lisibilité : unité et format **supposés** (on mesure si la cellule peut être lue comme ce champ, pas ce qu'elle veut dire). */
export const contexteLisibilite = (parametre: ContexteConversion['parametre'], statuts: readonly string[]): ContexteConversion => ({
  unite: 'euros', format: 'jour_mois', parametre, statuts, sousEnveloppe: { nature: 'capex', source: 'interne', mode: 'remplacer' },
})

/** Part (0 à 100) des cellules de l'échantillon que le champ lit sans refus : une valeur de liste inconnue n'est pas « lisible ». */
export const partLisible = (champ: ChampSaisie, cellules: readonly Cellule[], ctx: ContexteConversion): number => {
  const remplies = cellules.filter((c) => texteDe(c) !== '')
  if (remplies.length === 0) return 0
  const lues = remplies.filter((c) => convertirCellule(champ, c, ctx).genre === 'ok').length
  return Math.round((lues / remplies.length) * 100)
}

export type ChampsCandidats = readonly { readonly champ: ChampSaisie; readonly ctx: ContexteConversion }[]

/** Profil de la colonne `j` du tableau. */
const profilDeColonne = (tableau: TableauLu, candidats: ChampsCandidats, entete: string, j: number): ProfilColonne => {
  const brutes = tableau.lignes.map((l: LigneTableau) => l.cellules[j] ?? null)
  const remplies = brutes.filter((c) => texteDe(c) !== '')
  const motif = motifDe(remplies)
  const nombres = remplies.flatMap((c) => (typeof c === 'number' ? [c] : typeof c === 'string' ? nombreDepuisTexte(c.trim()) ?? [] : []))
  const sample = echantillon(remplies)
  const lisibles = candidats
    .map(({ champ, ctx }) => ({ champ: champ.champ, part: partLisible(champ, sample, ctx) }))
    .filter((x) => x.part >= 50)
    .sort((a, b) => b.part - a.part)
    .slice(0, 40)
  return {
    rang: j + 1,
    entete: entete.slice(0, 60),
    genre: genreDe(remplies),
    remplies: remplies.length,
    distinctes: new Set(remplies.map(cleValeur)).size,
    motif,
    chiffresMedian: nombres.length === 0 ? null : Math.min(40, mediane(nombres.map((n) => String(Math.trunc(Math.abs(n))).length))),
    longueurMediane: Math.min(1000, mediane(remplies.map((c) => texteDe(c).length))),
    lisibles,
    sensible: motif !== null && (MOTIFS_PERSONNELS as readonly string[]).includes(motif),
    masquee: tableau.masquees.has(j + 1),
  }
}

/** Profil de **chaque** colonne du tableau. `candidats` : les champs que l'utilisateur peut modifier (visibles, massables) avec leur contexte de lecture. */
export const profilerColonnes = (tableau: TableauLu, candidats: ChampsCandidats): ProfilColonne[] =>
  tableau.entetes.map((entete, j) => profilDeColonne(tableau, candidats, entete, j))
