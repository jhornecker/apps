import { arrondi2, type EquipeTransverse, type SurchargeTransverse } from './capacite.ts'
import { indexDe, trimestreDe, type Placement, type Trimestre } from './consolidation.ts'

// Équipes transverses (L5-E01-F06, RG-TRV-03 et 04) : le besoin d'une équipe est calculé par trimestre à partir de la complexité
// **validée** (pourcentage de la charge, ou forfait en jours réparti uniformément sur sa période). Aucune règle d'engagement minimum :
// on montre la tension, on ne dimensionne pas. Fonctions pures et déterministes.

const comparer = (a: string, b: string): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

export const NIVEAUX_OCCUPATION = ['vert', 'orange', 'rouge'] as const
export type NiveauOccupation = (typeof NIVEAUX_OCCUPATION)[number]

/** Vert jusqu'à 85 %, orange au-delà de 85 %, rouge au-delà de 100 % (spec : « Affichage »). */
export const SEUIL_ORANGE = 0.85
export const SEUIL_ROUGE = 1
export const niveauOccupation = (besoin: number, capacite: number): NiveauOccupation => {
  if (capacite <= 0) return besoin > 0 ? 'rouge' : 'vert'
  const o = besoin / capacite
  if (o > SEUIL_ROUGE + 1e-9) return 'rouge'
  if (o > SEUIL_ORANGE + 1e-9) return 'orange'
  return 'vert'
}

export type InitiativeTransverse = {
  readonly id: string
  readonly titre: string
  /** Complexité **validée** par un humain ; `null` : non prise en compte (RG-TRV-04). */
  readonly complexite: string | null
  readonly surcharges: readonly SurchargeTransverse[]
  /** Lots chiffrés placés dans le scénario affiché : charge en jours-homme et placement. */
  readonly lots: readonly { readonly chargeJh: number; readonly placement: Placement }[]
  /** Période d'avant-projet : de la porte A à la porte B ; `null` quand elle n'est pas connue. */
  readonly avantProjet: { readonly debut: Trimestre; readonly fin: Trimestre } | null
}

export type EntreeTransverse = {
  readonly trimestres: readonly Trimestre[]
  readonly equipes: readonly EquipeTransverse[]
  readonly initiatives: readonly InitiativeTransverse[]
}

export type ContributionTransverse = { readonly initiative: string; readonly jours: number; readonly demarre: boolean }
export type TrimestreTransverse = {
  readonly trimestre: Trimestre
  readonly besoin: number
  readonly capacite: number
  /** `null` : capacité nulle. */
  readonly occupation: number | null
  readonly niveau: NiveauOccupation
  readonly contributions: readonly ContributionTransverse[]
}
export type LigneEquipeTransverse = { readonly code: string; readonly libelle: string | null; readonly capaciteJTrimestre: number; readonly mode: EquipeTransverse['mode']; readonly trimestres: readonly TrimestreTransverse[] }

export const CODES_ALERTE_TRANSVERSE = ['complexite_non_validee', 'periode_avant_projet_inconnue', 'surcharge_sans_justification', 'complexite_inconnue'] as const
export type CodeAlerteTransverse = (typeof CODES_ALERTE_TRANSVERSE)[number]
export type AlerteTransverse = { readonly code: CodeAlerteTransverse; readonly initiative: string; readonly equipe: string | null }

export type InsightTransverse = {
  readonly equipe: string
  readonly trimestre: Trimestre
  readonly pourcentage: number
  readonly niveau: Exclude<NiveauOccupation, 'vert'>
  /** Initiatives en cause, plus gourmandes d'abord (cinq au plus). */
  readonly initiatives: readonly string[]
  /** Initiatives dont la période démarre ce trimestre. */
  readonly demarrent: number
}

export type VueTransverse = { readonly equipes: readonly LigneEquipeTransverse[]; readonly alertes: readonly AlerteTransverse[]; readonly insights: readonly InsightTransverse[] }

/** Étale `jours` uniformément sur les trimestres `[debut, fin]` ; ajoute dans `cible` (indices absolus de trimestre). */
const etaler = (cible: Map<number, number>, debut: number, fin: number, jours: number): void => {
  const n = Math.max(1, fin - debut + 1)
  for (let q = debut; q <= debut + n - 1; q++) cible.set(q, (cible.get(q) ?? 0) + jours / n)
}

/** Besoin de chaque équipe, par trimestre, avec les contributions des initiatives. */
export const calculerTransverse = (e: EntreeTransverse): VueTransverse => {
  const alertes: AlerteTransverse[] = []
  const trimestres = e.trimestres
  const equipes: LigneEquipeTransverse[] = []
  for (const eq of e.equipes.toSorted((a, b) => comparer(a.code, b.code))) {
    const parIni = new Map<string, Map<number, number>>()
    const debuts = new Map<string, Set<number>>()
    for (const ini of e.initiatives.toSorted((a, b) => comparer(a.id, b.id))) {
      if (ini.complexite === null) continue
      const surcharge = ini.surcharges.find((s) => s.equipe === eq.code) ?? null
      const jours = new Map<number, number>()
      const posees: number[] = ini.lots.map((l) => indexDe(l.placement.debut))
      const fins = ini.lots.map((l) => indexDe(l.placement.debut) + l.placement.duree - 1)
      const debutConstruction = posees.length === 0 ? null : Math.min(...posees)
      const finConstruction = fins.length === 0 ? null : Math.max(...fins)
      if (eq.mode === 'pourcentage') {
        const pct = surcharge?.pourcentage ?? eq.valeurs[ini.complexite]
        if (pct !== undefined) {
          for (const l of ini.lots) etaler(jours, indexDe(l.placement.debut), indexDe(l.placement.debut) + l.placement.duree - 1, (l.chargeJh * pct) / 100)
        }
      } else {
        const ap = eq.avantProjet[ini.complexite]
        if (ap !== undefined && ap > 0) {
          if (ini.avantProjet === null) alertes.push({ code: 'periode_avant_projet_inconnue', initiative: ini.id, equipe: eq.code })
          else etaler(jours, indexDe(ini.avantProjet.debut), indexDe(ini.avantProjet.fin), ap)
        }
        const construction = surcharge?.jours ?? eq.construction[ini.complexite]
        if (construction !== undefined && construction > 0 && debutConstruction !== null && finConstruction !== null) etaler(jours, debutConstruction, finConstruction, construction)
      }
      if (jours.size > 0) {
        parIni.set(ini.id, jours)
        debuts.set(ini.id, new Set([Math.min(...jours.keys())]))
      }
    }
    equipes.push({
      code: eq.code, libelle: eq.libelle, capaciteJTrimestre: eq.capaciteJTrimestre, mode: eq.mode,
      trimestres: trimestres.map((t): TrimestreTransverse => {
        const i = indexDe(t)
        const contributions = [...parIni.entries()]
          .map(([id, m]) => ({ initiative: id, jours: m.get(i) ?? 0, demarre: debuts.get(id)?.has(i) ?? false }))
          .filter((c) => c.jours > 1e-9)
          .toSorted((a, b) => b.jours - a.jours || comparer(a.initiative, b.initiative))
          .map((c) => ({ ...c, jours: arrondi2(c.jours) }))
        const besoin = [...parIni.values()].reduce((s, m) => s + (m.get(i) ?? 0), 0)
        return { trimestre: t, besoin: arrondi2(besoin), capacite: eq.capaciteJTrimestre, occupation: eq.capaciteJTrimestre <= 0 ? null : arrondi2(besoin / eq.capaciteJTrimestre), niveau: niveauOccupation(besoin, eq.capaciteJTrimestre), contributions }
      }),
    })
  }
  for (const ini of e.initiatives) {
    if (ini.complexite === null) alertes.push({ code: 'complexite_non_validee', initiative: ini.id, equipe: null })
    for (const s of ini.surcharges) if (s.justification.trim() === '') alertes.push({ code: 'surcharge_sans_justification', initiative: ini.id, equipe: s.equipe })
  }
  const insights: InsightTransverse[] = equipes.flatMap((eq) =>
    eq.trimestres.flatMap((t): InsightTransverse[] =>
      t.niveau === 'vert' ? [] : [{
        equipe: eq.code, trimestre: t.trimestre, pourcentage: Math.round((t.occupation ?? 0) * 100), niveau: t.niveau,
        initiatives: t.contributions.slice(0, 5).map((c) => c.initiative), demarrent: t.contributions.filter((c) => c.demarre).length,
      }]),
  )
  return {
    equipes,
    alertes: alertes.toSorted((a, b) => comparer(`${a.code}|${a.initiative}|${a.equipe ?? ''}`, `${b.code}|${b.initiative}|${b.equipe ?? ''}`)),
    insights: insights.toSorted((a, b) => indexDe(a.trimestre) - indexDe(b.trimestre) || comparer(a.equipe, b.equipe)),
  }
}

/** Trimestres consécutifs. */
export const trimestresDepuis = (debut: Trimestre, nombre: number): readonly Trimestre[] => Array.from({ length: nombre }, (_, i) => trimestreDe(indexDe(debut) + i))

