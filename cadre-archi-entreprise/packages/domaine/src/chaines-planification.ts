import { indexDe, trimestreDe, type NiveauAlerte, type Trimestre } from './consolidation.ts'
import type { Fenetre } from './fenetre.ts'
import { rangerBlocs, type Chevauchement, type Insight, occupationParTrimestre } from './planification.ts'

/**
 * Vue dépendances de la planification (L4-E04-F02) : fonctions **pures** qui rangent les lots d'un scénario en **chaînes** (une ligne
 * = une suite de lots reliés par des dépendances), repèrent les chaînes critiques et les points de passage obligés. Aucune règle de
 * dépendance nouvelle : on range ce que `calculerDependances` a déjà évalué (tenue, non tenue, retard).
 */

/** Un lot posé dans le scénario. */
export type LotChaine = { readonly cle: string; readonly initiative: string; readonly titreInitiative: string; readonly debut: Trimestre; readonly duree: number }

/** Dépendance entre deux lots **du scénario** : `source` attend `cible` ; `nonTenu` quand l'alerte (non classée) est rouge ou orange. */
export type LienChaine = { readonly source: string; readonly cible: string; readonly nonTenu: NiveauAlerte | null }

export type LigneChaine = {
  /** Clé stable d'une ligne : le plus petit ID de ses lots (tant que les lots ne changent pas de ligne, elle ne change pas). */
  readonly cle: string
  /** Chaîne dont la ligne fait partie : l'ID du premier lot de la chaîne (vide pour une ligne libre). */
  readonly chaine: string
  /** `chaine` : suite de lots reliés ; `libre` : lots sans dépendance, posés librement (rangés côte à côte). */
  readonly genre: 'chaine' | 'libre'
  /** Titre de la chaîne : l'initiative de son premier lot (la même pour toutes les lignes d'une même chaîne). */
  readonly titre: string
  /** Initiatives de la ligne, dans l'ordre de leurs lots, sans doublon (« INI-012 → INI-009 »). */
  readonly initiatives: readonly string[]
  /** Lots de la ligne, du plus tôt au plus tard. */
  readonly lots: readonly string[]
  /** Nombre de lots de la chaîne entière (toutes lignes confondues) ; 1 pour une ligne libre. */
  readonly tailleChaine: number
}

const comparer = (a: string, b: string): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

const fin = (l: Pick<LotChaine, 'debut' | 'duree'>): number => indexDe(l.debut) + l.duree - 1

/** Composantes connexes (dépendances non orientées) : chaque lot dans une seule, ordre stable. */
const composantes = (lots: readonly LotChaine[], liens: readonly LienChaine[]): readonly (readonly LotChaine[])[] => {
  const parent = new Map(lots.map((l) => [l.cle, l.cle]))
  const racine = (x: string): string => {
    let r = x
    while (parent.get(r) !== r) r = parent.get(r) ?? r
    return r
  }
  for (const e of liens) {
    if (!parent.has(e.source) || !parent.has(e.cible)) continue
    const a = racine(e.source)
    const b = racine(e.cible)
    if (a !== b) parent.set(a < b ? b : a, a < b ? a : b)
  }
  const groupes = new Map<string, LotChaine[]>()
  for (const l of lots) groupes.set(racine(l.cle), [...(groupes.get(racine(l.cle)) ?? []), l])
  return [...groupes.values()]
}

const ordreTemps = (a: LotChaine, b: LotChaine): number => indexDe(a.debut) - indexDe(b.debut) || b.duree - a.duree || comparer(a.cle, b.cle)

/**
 * Range les lots d'un scénario en lignes. Les lots reliés par des dépendances forment une **chaîne** ; chaque chaîne est répartie en
 * lignes (couverture gloutonne par chemins : un lot continue la ligne d'un de ses prérequis tant que les périodes ne se recouvrent
 * pas, sinon ouvre une ligne). Les lots sans dépendance sont rangés côte à côte en fin de liste. Les chaînes se suivent par début le
 * plus tôt. Déterministe : l'ordre d'entrée ne change pas le résultat.
 */
export const chainesDeLots = (lots: readonly LotChaine[], liens: readonly LienChaine[]): readonly LigneChaine[] => {
  const cles = new Set(lots.map((l) => l.cle))
  const utiles = liens.filter((l) => cles.has(l.source) && cles.has(l.cible) && l.source !== l.cible)
  const prerequis = new Map<string, Set<string>>()
  for (const e of utiles) prerequis.set(e.source, (prerequis.get(e.source) ?? new Set()).add(e.cible))
  const relies = new Set(utiles.flatMap((e) => [e.source, e.cible]))

  const chaines = composantes(lots.filter((l) => relies.has(l.cle)), utiles)
    .map((c) => c.toSorted(ordreTemps))
    .toSorted((a, b) => ordreTemps(a[0] as LotChaine, b[0] as LotChaine))
  const lignes: LigneChaine[] = []
  for (const chaine of chaines) {
    const racine = chaine[0]
    if (racine === undefined) continue
    const rangees: LotChaine[][] = []
    for (const lot of chaine) {
      const candidates = rangees.filter((r) => {
        const dernier = r.at(-1)
        return dernier !== undefined && fin(dernier) < indexDe(lot.debut) && (prerequis.get(lot.cle)?.has(dernier.cle) ?? false)
      })
      const choisie = candidates.toSorted((a, b) => fin(b.at(-1) as LotChaine) - fin(a.at(-1) as LotChaine))[0]
      if (choisie === undefined) rangees.push([lot])
      else choisie.push(lot)
    }
    for (const r of rangees) {
      lignes.push({
        cle: r.map((l) => l.cle).sort(comparer)[0] ?? racine.cle, chaine: racine.cle, genre: 'chaine', titre: racine.titreInitiative,
        initiatives: [...new Set(r.map((l) => l.initiative))], lots: r.map((l) => l.cle), tailleChaine: chaine.length,
      })
    }
  }

  const libres = lots.filter((l) => !relies.has(l.cle))
  const rangLibre = rangerBlocs(libres.map((l) => ({ cle: l.cle, debut: l.debut, duree: l.duree })))
  const nbLibres = libres.length === 0 ? 0 : Math.max(...rangLibre.values()) + 1
  for (let i = 0; i < nbLibres; i++) {
    const lignesLibres = libres.filter((l) => rangLibre.get(l.cle) === i).toSorted(ordreTemps)
    lignes.push({
      cle: lignesLibres.map((l) => l.cle).sort(comparer)[0] ?? `libre-${String(i)}`, chaine: '', genre: 'libre', titre: '', initiatives: [...new Set(lignesLibres.map((l) => l.initiative))],
      lots: lignesLibres.map((l) => l.cle), tailleChaine: 1,
    })
  }
  return lignes
}

/** Chaînes critiques : celles d'au moins deux lots, avec leur nom et leur taille (lots de toutes leurs lignes, comptés une fois). */
export const chainesCritiques = (lignes: readonly LigneChaine[]): readonly { readonly chaine: string; readonly titre: string; readonly lots: number }[] => {
  const uniques = new Map<string, { chaine: string; titre: string; lots: number }>()
  for (const l of lignes) if (l.genre === 'chaine' && l.tailleChaine >= 2 && !uniques.has(l.chaine)) uniques.set(l.chaine, { chaine: l.chaine, titre: l.titre, lots: l.tailleChaine })
  return [...uniques.values()]
}

/**
 * Point de passage obligé : le lot que visent directement au moins deux autres lots ; le plus bloquant (le plus de lots en aval,
 * transitivement) l'emporte, puis l'ID. `null` quand aucun lot n'est visé par deux autres.
 */
export const pointDePassage = (liens: readonly LienChaine[]): { readonly lot: string; readonly aval: number } | null => {
  const directs = new Map<string, Set<string>>()
  for (const e of liens) if (e.source !== e.cible) directs.set(e.cible, (directs.get(e.cible) ?? new Set()).add(e.source))
  const aval = (lot: string): number => {
    const vus = new Set<string>()
    const pile = [lot]
    while (pile.length > 0) {
      const courant = pile.pop() as string
      for (const d of directs.get(courant) ?? []) if (!vus.has(d)) { vus.add(d); pile.push(d) }
    }
    vus.delete(lot)
    return vus.size
  }
  const candidats = [...directs.entries()].filter(([, d]) => d.size >= 2).map(([lot]) => ({ lot, aval: aval(lot) }))
  return candidats.toSorted((a, b) => b.aval - a.aval || comparer(a.lot, b.lot))[0] ?? null
}

export type EntreeInsightsDependances = {
  readonly lots: readonly LotChaine[]
  readonly liens: readonly LienChaine[]
  readonly lignes: readonly LigneChaine[]
  readonly fenetre: Fenetre
  readonly initiatives: number
  readonly dependancesNonTenues: number
  readonly adherencesAQualifier: number
  readonly chevauchements: readonly Chevauchement[]
}

/** Insights de la vue dépendances : lots rangés, chaînes critiques, point de passage, lots en parallèle, adhérences. */
export const insightsDependances = (e: EntreeInsightsDependances): { readonly bandeau: readonly Insight[]; readonly lecture: readonly Insight[] } => {
  const bandeau: Insight[] = [{ code: 'dependances_non_tenues', ton: e.dependancesNonTenues === 0 ? 'ok' : 'alerte', params: { n: e.dependancesNonTenues } }]
  if (e.adherencesAQualifier > 0) bandeau.push({ code: 'adherences_a_qualifier', ton: 'info', params: { n: e.adherencesAQualifier } })
  if (e.lots.length > 0) bandeau.push({ code: 'lots_ranges', ton: 'neutre', params: { lots: e.lots.length, lignes: e.lignes.length, initiatives: e.initiatives } })
  const derniere = e.lots.map(fin).sort((a, b) => b - a)[0]
  if (derniere !== undefined) bandeau.push({ code: 'fin_du_plan', ton: 'neutre', params: { trimestre: trimestreDe(derniere) } })

  const lecture: Insight[] = []
  const critiques = chainesCritiques(e.lignes)
  if (critiques.length > 0) lecture.push({ code: 'chaines_critiques', ton: 'neutre', params: { n: critiques.length, chaines: critiques.map((c) => c.titre), tailles: critiques.map((c) => String(c.lots)) } })
  const passage = pointDePassage(e.liens)
  if (passage !== null) lecture.push({ code: 'point_de_passage', ton: 'info', params: { lot: passage.lot, aval: passage.aval } })
  if (e.lots.length > 0) {
    const o = occupationParTrimestre(e.lots, e.fenetre)
    const n = Math.max(0, ...o.enParallele)
    if (n > 0) lecture.push({ code: 'lots_en_parallele', ton: 'neutre', params: { n, trimestres: e.fenetre.trimestres.filter((_, i) => o.enParallele[i] === n) } })
  }
  for (const c of e.chevauchements.slice(0, 3)) lecture.push({ code: 'adherence_chevauchement', ton: 'info', params: { n: 1, a: c.a, b: c.b, trimestre: c.trimestre, elements: c.elements } })
  return { bandeau, lecture }
}
