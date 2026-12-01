import { z } from 'zod'
import { AccompagnementPct, ChargeJh, Confiance, MoisAnnee, TailleMacro } from './capacite.ts'
import { CodeParametre } from './codes.ts'
import { Trimestre } from './consolidation.ts'
import { DecisionId, IniId, LotIniId } from './id.ts'

// Export et import xlsx de la campagne budgétaire (L5-E01-F05) : règles pures de lecture des lignes et de calcul des écarts. Les cellules
// sont des **valeurs** (jamais une formule évaluée) ; toute ligne est validée par zod, une ligne invalide est un écart rejeté, jamais une exception.

export const FEUILLES_CAPACITE = { tailles: 'tailles', caf: 'caf', squads: 'squads', placements: 'placements' } as const
export type FeuilleCapacite = keyof typeof FEUILLES_CAPACITE
/** Feuilles que l'import lit ; `caf` est en sortie seule (aucune version parallèle d'un calcul). */
export const FEUILLES_IMPORTABLES = ['tailles', 'squads', 'placements'] as const

export const COLONNES_TAILLES = ['id', 'titre', 'taille', 'charge_jh', 'confiance', 'accompagnement_pct', 'charge_retenue_jh'] as const
export const COLONNES_CAF = ['scenario', 'trimestre', 'besoin_dev', 'capacite_nominale', 'capacite_etendue', 'occupation', 'verdict', 'renfort', 'excedent'] as const
export const COLONNES_SQUADS = ['scenario', 'code', 'debut', 'fin', 'prete_par', 'decision'] as const
export const COLONNES_PLACEMENTS = ['scenario', 'lot', 'debut', 'duree'] as const

/** Plafond de lignes lues par feuille (en plus de la limite du lecteur de classeur). */
export const LIGNES_MAX_PAR_FEUILLE = 5000

const vide = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'string' && v.trim() === '')
/** Cellule facultative : vide donne `null`. */
const facultatif = <T extends z.ZodType>(s: T) => z.preprocess((v) => {
  if (vide(v)) return null
  if (typeof v === 'string') return v.trim()
  return v
}, s.nullable())
/** Nombre entier lu d'une cellule numérique ou d'un texte numérique ; sinon invalide. */
const entier = z.preprocess((v) => (typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v.trim()) : v), z.number())

const SchemaTaille = z.object({
  id: z.union([IniId, LotIniId]),
  taille: facultatif(TailleMacro),
  charge_jh: facultatif(ChargeJh.or(entier.pipe(ChargeJh))),
  confiance: facultatif(Confiance),
  accompagnement_pct: facultatif(AccompagnementPct.or(entier.pipe(AccompagnementPct))),
})
export type LigneTaille = z.infer<typeof SchemaTaille>

const SchemaSquad = z.object({
  scenario: z.string().regex(/^SCN-/),
  code: z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,19}$/),
  debut: MoisAnnee,
  fin: MoisAnnee,
  prete_par: facultatif(CodeParametre),
  decision: facultatif(DecisionId),
})
export type LigneSquad = z.infer<typeof SchemaSquad>

const SchemaPlacement = z.object({
  scenario: z.string().regex(/^SCN-/),
  lot: z.union([LotIniId, IniId]),
  debut: Trimestre,
  duree: entier.pipe(z.number().int().min(1).max(40)),
})
export type LignePlacement = z.infer<typeof SchemaPlacement>

export type ErreurLigneCapacite = { readonly feuille: string; readonly ligne: number; readonly code: 'valeur_invalide' | 'objet_introuvable' | 'non_modifiable' | 'en_double' | 'feuille_trop_longue'; readonly champ: string | null }
export type ValeurEchange = string | number | null
export type Ecart = {
  readonly feuille: 'tailles' | 'squads' | 'placements'
  /** Identifie l'objet touché : `INI-001`, `SCN-001/D3`, `SCN-001/INI-001-L1`. */
  readonly cle: string
  readonly champ: string
  readonly avant: ValeurEchange
  readonly apres: ValeurEchange
  readonly ligne: number
}
/** Identité stable d'un écart : sert à retenir ou écarter un écart entre l'aperçu et l'application. */
export const idEcart = (e: Pick<Ecart, 'feuille' | 'cle' | 'champ'>): string => `${e.feuille}|${e.cle}|${e.champ}`

export type LigneBrute = { readonly ligne: number; readonly valeurs: Readonly<Record<string, unknown>> }
export type Analyse<V> = { readonly ecarts: readonly Ecart[]; readonly erreurs: readonly ErreurLigneCapacite[]; readonly lignes: number; /** Lignes valides (celles dont un écart peut s'appliquer), pour l'application. */ readonly valides: readonly (V & { readonly ligne: number })[] }

const premier = (e: z.ZodError): string | null => {
  const c = e.issues[0]?.path[0]
  return typeof c === 'string' ? c : null
}

// --- tailles ---

export type EtatTaille = { readonly taille: string | null; readonly chargeJh: number | null; readonly confiance: string | null; readonly accompagnementPct: number | null; readonly modifiable: boolean; readonly estLot: boolean }

/** Écarts entre les lignes de la feuille `tailles` et l'état du référentiel. Un identifiant inconnu ou non modifiable est rejeté (jamais écrit). */
export const analyserTailles = (lignes: readonly LigneBrute[], etat: ReadonlyMap<string, EtatTaille>): Analyse<LigneTaille> => {
  const ecarts: Ecart[] = []
  const erreurs: ErreurLigneCapacite[] = []
  const valides: (LigneTaille & { ligne: number })[] = []
  const vus = new Set<string>()
  for (const l of lignes) {
    const lu = SchemaTaille.safeParse(l.valeurs)
    if (!lu.success) {
      erreurs.push({ feuille: 'tailles', ligne: l.ligne, code: 'valeur_invalide', champ: premier(lu.error) })
      continue
    }
    const v = lu.data
    if (vus.has(v.id)) {
      erreurs.push({ feuille: 'tailles', ligne: l.ligne, code: 'en_double', champ: 'id' })
      continue
    }
    vus.add(v.id)
    const courant = etat.get(v.id)
    if (courant === undefined) {
      erreurs.push({ feuille: 'tailles', ligne: l.ligne, code: 'objet_introuvable', champ: 'id' })
      continue
    }
    const proposes: readonly (readonly [string, ValeurEchange, ValeurEchange])[] = [
      ['taille', courant.taille, v.taille], ['charge_jh', courant.chargeJh, v.charge_jh], ['confiance', courant.confiance, v.confiance],
      ...(courant.estLot ? [] : ([['accompagnement_pct', courant.accompagnementPct, v.accompagnement_pct]] as const)),
    ]
    const differents = proposes.filter(([, avant, apres]) => avant !== apres)
    if (differents.length > 0 && !courant.modifiable) {
      erreurs.push({ feuille: 'tailles', ligne: l.ligne, code: 'non_modifiable', champ: null })
      continue
    }
    for (const [champ, avant, apres] of differents) ecarts.push({ feuille: 'tailles', cle: v.id, champ, avant, apres, ligne: l.ligne })
    if (differents.length > 0) valides.push({ ...v, ligne: l.ligne })
  }
  return { ecarts, erreurs, lignes: lignes.length, valides }
}

// --- squads ---

export type EtatScenario = { readonly modifiable: boolean; readonly squads: ReadonlyMap<string, { readonly debut: string; readonly fin: string; readonly pretePar: string | null; readonly decision: string | null }>; readonly placements: ReadonlyMap<string, { readonly debut: string; readonly duree: number }> }

/** Écarts de la feuille `squads` : ajout ou modification d'un engagement (la suppression se fait par l'écran, jamais par l'import). */
export const analyserSquads = (lignes: readonly LigneBrute[], scenarios: ReadonlyMap<string, EtatScenario>): Analyse<LigneSquad> => {
  const ecarts: Ecart[] = []
  const erreurs: ErreurLigneCapacite[] = []
  const valides: (LigneSquad & { ligne: number })[] = []
  const vus = new Set<string>()
  for (const l of lignes) {
    const lu = SchemaSquad.safeParse(l.valeurs)
    if (!lu.success) {
      erreurs.push({ feuille: 'squads', ligne: l.ligne, code: 'valeur_invalide', champ: premier(lu.error) })
      continue
    }
    const v = lu.data
    const cle = `${v.scenario}/${v.code}`
    if (vus.has(cle)) {
      erreurs.push({ feuille: 'squads', ligne: l.ligne, code: 'en_double', champ: 'code' })
      continue
    }
    vus.add(cle)
    const s = scenarios.get(v.scenario)
    if (s === undefined) {
      erreurs.push({ feuille: 'squads', ligne: l.ligne, code: 'objet_introuvable', champ: 'scenario' })
      continue
    }
    const avant = s.squads.get(v.code)
    const proposes: readonly (readonly [string, ValeurEchange, ValeurEchange])[] = [
      ['debut', avant?.debut ?? null, v.debut], ['fin', avant?.fin ?? null, v.fin], ['prete_par', avant?.pretePar ?? null, v.prete_par], ['decision', avant?.decision ?? null, v.decision],
    ]
    const differents = proposes.filter(([, a, b]) => a !== b)
    if (differents.length > 0 && !s.modifiable) {
      erreurs.push({ feuille: 'squads', ligne: l.ligne, code: 'non_modifiable', champ: null })
      continue
    }
    for (const [champ, a, b] of differents) ecarts.push({ feuille: 'squads', cle, champ, avant: a, apres: b, ligne: l.ligne })
    if (differents.length > 0) valides.push({ ...v, ligne: l.ligne })
  }
  return { ecarts, erreurs, lignes: lignes.length, valides }
}

// --- placements ---

/** Écarts de la feuille `placements` : début et durée d'un lot dans un scénario modifiable (jamais de retrait par l'import). */
export const analyserPlacements = (lignes: readonly LigneBrute[], scenarios: ReadonlyMap<string, EtatScenario>): Analyse<LignePlacement> => {
  const ecarts: Ecart[] = []
  const erreurs: ErreurLigneCapacite[] = []
  const valides: (LignePlacement & { ligne: number })[] = []
  const vus = new Set<string>()
  for (const l of lignes) {
    const lu = SchemaPlacement.safeParse(l.valeurs)
    if (!lu.success) {
      erreurs.push({ feuille: 'placements', ligne: l.ligne, code: 'valeur_invalide', champ: premier(lu.error) })
      continue
    }
    const v = lu.data
    const cle = `${v.scenario}/${v.lot}`
    if (vus.has(cle)) {
      erreurs.push({ feuille: 'placements', ligne: l.ligne, code: 'en_double', champ: 'lot' })
      continue
    }
    vus.add(cle)
    const s = scenarios.get(v.scenario)
    if (s === undefined) {
      erreurs.push({ feuille: 'placements', ligne: l.ligne, code: 'objet_introuvable', champ: 'scenario' })
      continue
    }
    const avant = s.placements.get(v.lot)
    const differents = ([['debut', avant?.debut ?? null, v.debut], ['duree', avant?.duree ?? null, v.duree]] as const).filter(([, a, b]) => a !== b)
    if (differents.length > 0 && !s.modifiable) {
      erreurs.push({ feuille: 'placements', ligne: l.ligne, code: 'non_modifiable', champ: null })
      continue
    }
    for (const [champ, a, b] of differents) ecarts.push({ feuille: 'placements', cle, champ, avant: a, apres: b, ligne: l.ligne })
    if (differents.length > 0) valides.push({ ...v, ligne: l.ligne })
  }
  return { ecarts, erreurs, lignes: lignes.length, valides }
}

/** Neutralise une cellule texte qui commencerait comme une formule (`=`, `+`, `-`, `@`, tabulation) : l'export ne porte jamais de formule. */
export const textePourTableur = (texte: string): string => (/^[=+\-@\t\r]/.test(texte) ? `'${texte}` : texte)

