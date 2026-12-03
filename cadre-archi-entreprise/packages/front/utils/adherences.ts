/** Forme de `GET /adherences/matrice` telle que le front la lit (le contrat complet est côté API). Aucun calcul métier ici : seulement de la présentation. */
export type SignalAdherenceApi = { code: string; poids: number; elements: readonly string[] }
export type AdherenceApi = {
  a: string; b: string; lotA: string | null; lotB: string | null; signaux: readonly SignalAdherenceApi[]; score: number
  etat: 'proposee' | 'a_requalifier' | 'qualifiee'; qualification: 'dependance' | 'conflit' | 'doublon' | 'voisinage' | null; nouveauxSignaux: readonly string[]
  parLots: readonly { a: string; b: string; score: number; signaux: readonly SignalAdherenceApi[] }[]
  aTitre: string; bTitre: string; aPortefeuille: string | null; bPortefeuille: string | null; entrePortefeuilles: boolean
  qualifiee: { qualifiePar: string; date: string; decision: string | null; score: number; signaux: readonly string[] } | null
  conflitOuvert: boolean; statutDecision: string | null
}
export type InitiativeMatriceApi = {
  id: string; titre: string; statut: string; portefeuille: string | null; origine: string | null; priorite: 'p1' | 'p2' | 'p3'; rang: number | null; periode: { debut: string; fin: string } | null; scoreCumule: number
  lots: readonly { id: string; titre: string; statut: string }[]
  /** Vue brouillon : l'initiative est annulée dans le brouillon de roadmap (grisée). */
  annulee?: boolean
}
export type DependanceMatriceApi = {
  source: string; sourceInitiative: string; cible: string; cibleResolue: string | null; cibleInitiative: string
  criticite: 'bloquante' | 'souhaitable'; nature: string; etat: string; nonTenue: boolean
}
export type MatriceAdherencesApi = {
  seuil: number; total: number; filtreObligatoire: boolean; limite: number; portefeuilles: readonly string[]; origines: readonly string[]
  initiatives: readonly InitiativeMatriceApi[]; adherences: readonly AdherenceApi[]; dependances: readonly DependanceMatriceApi[]
  bandeau: { nonQualifiees: number; dependancesNonTenues: number; conflitsOuverts: number; plusAdherentes: readonly { id: string; titre: string; score: number }[] }
}

export type Mode = 'initiatives' | 'lots'

/** Ligne ou colonne : une initiative, ou un lot (le lot implicite d'une initiative sans lot est l'initiative elle-même). */
export type Unite = { id: string; initiative: string; titre: string; lot: boolean; portefeuille: string | null }

export type Filtres = {
  seuil: number
  nonQualifieesSeulement: boolean
  /** Trimestres `AAAA-Tn` (ou vide) : une initiative sans période, ou qui ne recouvre pas l'intervalle, est masquée. */
  de: string
  a: string
}
/**
 * Intensité d'une adhérence proposée, pour teinter sa case : relative au seuil de proposition du serveur (jamais un score en dur).
 * 1 : juste au-dessus du seuil ; 2 : à partir d'une fois et demie le seuil ; 3 : à partir de deux fois et demie.
 */
export type NiveauScore = 1 | 2 | 3
export const niveauScore = (score: number, seuil: number): NiveauScore => {
  const base = Math.max(1, seuil)
  if (score >= base * 2.5) return 3
  return score >= base * 1.5 ? 2 : 1
}

export const FILTRES_VIDES: Filtres = { seuil: 0, nonQualifieesSeulement: false, de: '', a: '' }

const indexTrimestre = (t: string): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6)) - 1
const trimestreValide = (t: string): boolean => /^\d{4}-T[1-4]$/.test(t)

/** Une initiative passe le filtre de période quand elle se recouvre avec l'intervalle choisi ; sans filtre, toutes passent. */
export const dansLaPeriode = (periode: { debut: string; fin: string } | null, f: Pick<Filtres, 'de' | 'a'>): boolean => {
  const de = trimestreValide(f.de) ? indexTrimestre(f.de) : null
  const a = trimestreValide(f.a) ? indexTrimestre(f.a) : null
  if (de === null && a === null) return true
  if (periode === null) return false
  return (a === null || indexTrimestre(periode.debut) <= a) && (de === null || indexTrimestre(periode.fin) >= de)
}

/** Lignes et colonnes, dans le même ordre (celui du serveur : portefeuille puis ID) ; le mode « lots » déplie chaque initiative en ses lots. */
export const unites = (m: Pick<MatriceAdherencesApi, 'initiatives'>, mode: Mode, f: Pick<Filtres, 'de' | 'a'> = FILTRES_VIDES): readonly Unite[] =>
  m.initiatives
    .filter((i) => dansLaPeriode(i.periode, f))
    .flatMap((i): Unite[] =>
      mode === 'lots' && i.lots.length > 0
        ? i.lots.filter((l) => l.statut !== 'abandonne').map((l) => ({ id: l.id, initiative: i.id, titre: l.titre, lot: true, portefeuille: i.portefeuille }))
        : [{ id: i.id, initiative: i.id, titre: i.titre, lot: false, portefeuille: i.portefeuille }],
    )

/** Groupes de portefeuille consécutifs (les unités arrivent déjà triées par portefeuille). */
export const groupes = (liste: readonly Unite[]): readonly { portefeuille: string | null; unites: readonly Unite[] }[] => {
  const r: { portefeuille: string | null; unites: Unite[] }[] = []
  for (const u of liste) {
    const dernier = r.at(-1)
    if (dernier?.portefeuille === u.portefeuille) dernier.unites.push(u)
    else r.push({ portefeuille: u.portefeuille, unites: [u] })
  }
  return r
}

export type SymboleAdherence = 'proposee' | 'a_requalifier' | 'conflit_ouvert' | 'conflit' | 'doublon' | 'voisinage' | 'dependance'
export type Cellule = {
  /** Flèche : la ligne dépend de la colonne. */
  fleche: { criticite: 'bloquante' | 'souhaitable'; nonTenue: boolean; conflitPriorite: boolean } | null
  adherence: { symbole: SymboleAdherence; score: number; paire: AdherenceApi } | null
}

export const SYMBOLE_PAR_QUALIFICATION = { dependance: 'dependance', conflit: 'conflit', doublon: 'doublon', voisinage: 'voisinage' } as const

const symboleDe = (r: AdherenceApi): SymboleAdherence => {
  if (r.etat === 'proposee') return 'proposee'
  if (r.etat === 'a_requalifier') return 'a_requalifier'
  if (r.conflitOuvert) return 'conflit_ouvert'
  return SYMBOLE_PAR_QUALIFICATION[r.qualification ?? 'voisinage']
}

/** Affichage au niveau d'une paire d'unités : en mode lots, la paire de lots du score (ou la meilleure paire pour une qualification). */
const adherenceDe = (r: AdherenceApi, ligne: Unite, colonne: Unite, mode: Mode): { symbole: SymboleAdherence; score: number; paire: AdherenceApi } | null => {
  const sensInverse = ligne.initiative === r.b && colonne.initiative === r.a ? 'ba' : null
  const sens = ligne.initiative === r.a && colonne.initiative === r.b ? 'ab' : sensInverse
  if (sens === null) return null
  if (mode === 'initiatives') return { symbole: symboleDe(r), score: r.score, paire: r }
  const [x, y] = sens === 'ab' ? [ligne.id, colonne.id] : [colonne.id, ligne.id]
  const lot = r.parLots.find((p) => p.a === x && p.b === y)
  if (lot !== undefined) return { symbole: symboleDe(r), score: lot.score, paire: r }
  // Qualifiée : le symbole se pose sur la meilleure paire de lots (celle du score remonté).
  if (r.etat === 'qualifiee' && r.lotA === x && r.lotB === y) return { symbole: symboleDe(r), score: r.score, paire: r }
  return null
}

const RANG_PRIORITE = { p1: 1, p2: 2, p3: 3 } as const
const rangDe = (m: Pick<MatriceAdherencesApi, 'initiatives'>, id: string): number => RANG_PRIORITE[m.initiatives.find((i) => i.id === id)?.priorite ?? 'p3']

/** Conflit de priorité : le projet (ligne) est plus prioritaire que son prérequis (colonne). Calculé à l'affichage, rien n'est stocké. */
export const conflitDePriorite = (m: Pick<MatriceAdherencesApi, 'initiatives'>, source: string, cible: string): boolean => source !== cible && rangDe(m, cible) > rangDe(m, source)

/** Nombre de dépendances obligatoires dont le prérequis est moins prioritaire que le projet. */
export const nombreConflitsPriorite = (m: Pick<MatriceAdherencesApi, 'initiatives' | 'dependances'>): number =>
  m.dependances.filter((d) => d.criticite === 'bloquante' && conflitDePriorite(m, d.sourceInitiative, d.cibleInitiative)).length

const flecheDe = (m: MatriceAdherencesApi, ligne: Unite, colonne: Unite, mode: Mode): Cellule['fleche'] => {
  const trouvees = m.dependances.filter((d) => {
    if (mode === 'initiatives') return d.sourceInitiative === ligne.id && d.cibleInitiative === colonne.id
    // Source : le lot, ou l'initiative (lot implicite, ou dépendance agrégée qui vaut pour chacun de ses lots).
    return (d.source === ligne.id || d.source === ligne.initiative) && (d.cibleResolue === colonne.id || d.cible === colonne.id || (d.cibleResolue === colonne.initiative && !colonne.lot))
  })
  if (trouvees.length === 0) return null
  return { criticite: trouvees.some((d) => d.criticite === 'bloquante') ? 'bloquante' : 'souhaitable', nonTenue: trouvees.some((d) => d.nonTenue), conflitPriorite: conflitDePriorite(m, ligne.initiative, colonne.initiative) }
}

/** Contenu d'une cellule (ligne = source, colonne = cible), les filtres d'affichage appliqués. La diagonale est vide. */
export const cellule = (m: MatriceAdherencesApi, ligne: Unite, colonne: Unite, mode: Mode, f: Filtres): Cellule => {
  if (ligne.id === colonne.id || (mode === 'initiatives' && ligne.initiative === colonne.initiative)) return { fleche: null, adherence: null }
  let adherence: Cellule['adherence'] = null
  for (const r of m.adherences) {
    const x = adherenceDe(r, ligne, colonne, mode)
    if (x === null) continue
    const nonQualifiee = r.etat !== 'qualifiee'
    if (f.nonQualifieesSeulement && !nonQualifiee) continue
    if (nonQualifiee && x.score < f.seuil) continue
    adherence = x
    break
  }
  return { fleche: f.nonQualifieesSeulement ? null : flecheDe(m, ligne, colonne, mode), adherence }
}

export const celluleVide = (c: Cellule): boolean => c.fleche === null && c.adherence === null

/** Les deux initiatives d'une paire d'unités, pour « Proposer un arbitrage » et le panneau : l'adhérence qui les relie, si elle existe. */
export const adherenceEntre = (m: Pick<MatriceAdherencesApi, 'adherences'>, x: string, y: string): AdherenceApi | undefined =>
  m.adherences.find((r) => (r.a === x && r.b === y) || (r.a === y && r.b === x))

/** Un code de signal et ses éléments, en une ligne lisible (les libellés viennent de vue-i18n). */
export const elementsDuSignal = (s: SignalAdherenceApi): string => s.elements.join(', ')

/** Au-delà de la limite sans filtre de portefeuille, la matrice ne s'affiche pas : le serveur le dit, le front obéit. */
export const matriceAffichable = (m: Pick<MatriceAdherencesApi, 'filtreObligatoire' | 'initiatives'>): boolean => !m.filtreObligatoire && m.initiatives.length > 0
