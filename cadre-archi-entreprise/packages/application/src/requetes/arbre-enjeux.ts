import {
  alertesResultat, codesEnjeux, estActif, estResultatActif, type ResultatCle, critereFinDeSupport, type AlerteResultat, finDeSupportApplication, MAX_STRATEGIQUES_DEFAUT, ok, progressionResultat,
  type Application, type PersonneDesignee, type CodeCalcul, type Enjeu, type ModeMesure, type Result, type Technologie, type UniteResultat,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { LecteurParametrageEnjeux } from '../ports/parametrage-enjeux.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { nomsDes, nomsDesDesignees, type NomsAffiches } from './noms.ts'

// Enjeux en OKR (LLD docs/lld/enjeux-okr.md § 2.5, 2.6, 2.7) : l'arbre de l'écran. Codes d'affichage, progression, alertes et calculs « par Cadre »
// sont calculés ici, à la lecture, jamais stockés (RG-ENJ-07 à 09).

type Deps = DepsRequete & { parametrageEnjeux?: LecteurParametrageEnjeux | undefined }

export type AlerteEnjeu = 'non_rattache' | 'sans_resultat_cle' | 'resultat_sans_valeur' | 'sans_gap'

export type ResultatCleApi = {
  id: string
  code: string
  libelle: string
  mode: ModeMesure
  unite: UniteResultat
  depart: number | null
  /** Mode `calcule` : valeur calculée à la lecture (nulle si le référentiel ne permet pas de la calculer). */
  actuel: number | null
  cible: number | null
  echeance: string | null
  calcul: CodeCalcul | null
  /** Pourcentage entier de 0 à 100, ou nul : « à mesurer » (RG-ENJ-07). */
  progression: number | null
  misAJourLe: string | null
  /** UX-E42-F06 : l'état du résultat clé. Un déprécié n'entre ni dans les alertes ni dans le plafond de 5. */
  statut: ResultatCle['statut']
  /** Données de l'état déprécié (quand, qui, pourquoi) ; nulles pour un résultat clé actif. */
  depreciation: DepreciationApi | null
  /** M1 : alertes non bloquantes (cible égale au départ, valeur négative). */
  alertes: AlerteResultat[]
}
/** UX-E42 : quand, par qui (identifiant), pourquoi ; `cascade` : enjeu dont la dépréciation l'a emporté ; `avant` (enjeu) : statut que « Rétablir » rend. */
export type DepreciationApi = { le: string; par: string; motif: string; cascade: string | null; avant?: 'propose' | 'valide' | undefined }
export type EnjeuOperationnelApi = {
  code: string
  id: string
  titre: string
  porteur: PersonneDesignee | null
  horizon: number | null
  statut: string
  nbGaps: number
  /** Résultats clés actifs seulement (RG-DEP-05). */
  resultatsCles: ResultatCleApi[]
  /** UX-E42 : résultats clés dépréciés, repliés dans la fenêtre de l'enjeu. */
  resultatsClesDeprecies: ResultatCleApi[]
  alertes: AlerteEnjeu[]
}
export type EnjeuStrategiqueApi = { code: string; id: string; titre: string; porteur: PersonneDesignee | null; horizon: number | null; statut: string; operationnels: EnjeuOperationnelApi[] }
export type EnjeuNonRattacheApi = Omit<EnjeuOperationnelApi, 'code'>
/** UX-E42 : un enjeu déprécié, montré sous « Afficher les dépréciés (n) » avec son geste Rétablir. */
export type EnjeuDeprecieApi = { id: string; titre: string; niveau: Enjeu['niveau']; strategique: string | null; depreciation: DepreciationApi }
export type ArbreEnjeuxApi = {
  maxStrategiques: number
  strategiques: EnjeuStrategiqueApi[]
  nonRattaches: EnjeuNonRattacheApi[]
  /** UX-E42 : enjeux dépréciés, hors de la carte, par ID. */
  deprecies: EnjeuDeprecieApi[]
  /** UX-E42 : le plafond des stratégiques actifs est atteint (bandeau « Dépréciez un enjeu stratégique pour en créer un autre »). */
  plafondAtteint: boolean
  /** Noms d'annuaire des porteurs désignés par l'annuaire (LLD annuaire-partout § 4). */
  noms: NomsAffiches
}

type Referentiel = { applications: readonly Application[]; technologies: readonly Technologie[]; aujourdhui: string }

const part = (numerateur: number, denominateur: number): number | null => (denominateur === 0 ? null : Math.round((numerateur / denominateur) * 100))

/** Catalogue fermé des calculs (Q3) : valeur en pourcentage entier, ou nulle sans base. Lecture seule. */
const calculer = (calcul: CodeCalcul, ref: Referentiel): number | null => {
  const actuelles = ref.applications.filter((a) => a.statut === 'actuelle')
  switch (calcul.code) {
    case 'part_applications_etiquette':
      return part(actuelles.filter((a) => a.tags.includes(calcul.etiquette)).length, actuelles.length)
    case 'part_applications_hors_support': {
      const base = calcul.critiques ? actuelles.filter((a) => a.criticite === 'haute') : actuelles
      const hors = base.filter((a) => critereFinDeSupport(finDeSupportApplication(a, ref.technologies), ref.aujourdhui) === 'hors_support')
      return part(hors.length, base.length)
    }
    case 'part_applications_conformes': {
      let evaluees = 0
      let conformes = 0
      for (const app of actuelles) {
        // UX-E19 : le verdict de l'application (seul « conforme » compte conforme ; N/A écarté) ; à défaut, l'ancienne évaluation validée.
        const niveau = app.conformite.verdicts.find((v) => v.regle === calcul.regle)?.niveau
        if (niveau !== undefined) {
          if (niveau === 'non_applicable') continue
          evaluees += 1
          if (niveau === 'conforme') conformes += 1
          continue
        }
      }
      return part(conformes, evaluees)
    }
  }
}

const depreciationApi = (d: ResultatCle['depreciation'] | Enjeu['depreciation']): DepreciationApi | null =>
  d ? { le: d.le, par: d.par, motif: d.motif, cascade: d.cascade, ...('avant' in d ? { avant: d.avant } : {}) } : null

const resultat = (e: Enjeu, ref: Referentiel, deprecies = false): ResultatCleApi[] =>
  e.resultatsCles.filter((r) => estResultatActif(r) !== deprecies).map((r) => {
    const actuel = r.mode === 'calcule' && r.calcul !== null ? calculer(r.calcul, ref) : r.actuel
    return {
      id: r.id, code: r.id, libelle: r.libelle, mode: r.mode, unite: r.mode === 'calcule' ? 'pourcentage' : r.unite, depart: r.depart, actuel, cible: r.cible,
      echeance: r.echeance ?? (e.horizon === null ? null : `${e.horizon}-12-31`), calcul: r.calcul, progression: progressionResultat(r, actuel), misAJourLe: r.misAJourLe, statut: r.statut, depreciation: depreciationApi(r.depreciation), alertes: alertesResultat({ depart: r.depart, actuel, cible: r.cible, unite: r.unite }),
    }
  })

const alertes = (e: Enjeu, krs: readonly ResultatCleApi[], nbGaps: number, rattache: boolean): AlerteEnjeu[] => [
  ...(rattache ? [] : (['non_rattache'] as const)),
  ...(krs.length === 0 ? (['sans_resultat_cle'] as const) : []),
  ...(krs.some((r) => r.cible === null || r.actuel === null) ? (['resultat_sans_valeur'] as const) : []),
  ...(e.statut === 'valide' && nbGaps === 0 ? (['sans_gap'] as const) : []),
]

/** Arbre des enjeux : stratégiques (codes `S1`…) > opérationnels (`O1.1`…) > résultats clés, enjeux non rattachés à part. Tout rôle reconnu. */
export const lireArbreEnjeux =
  (deps: Deps) =>
  async (): Promise<Result<ArbreEnjeuxApi, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireArbreEnjeux')
    if (!acces.ok) return acces
    const [enjeux, gaps, applications, technologies] = await Promise.all([
      tous(deps.index, 'enjeu'), tous(deps.index, 'gap'), tous(deps.index, 'application'), tous(deps.index, 'technologie'),
    ])
    const ref: Referentiel = { applications, technologies, aujourdhui: deps.horloge.aujourdhui() }
    const nbGaps = new Map<string, number>()
    for (const g of gaps) {
      if (g.statut === 'abandonne') continue
      for (const l of g.liens) if (l.type === 'sert') nbGaps.set(l.cible, (nbGaps.get(l.cible) ?? 0) + 1)
    }
    const parId = (a: Enjeu, b: Enjeu): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    const actifs = enjeux.filter(estActif)
    const strategiques = actifs.filter((e) => e.niveau === 'strategique').toSorted(parId)
    const ids = new Set<string>(strategiques.map((s) => s.id))
    const parent = (e: Enjeu): string | null => e.liens.find((l) => l.type === 'repond_a' && ids.has(l.cible as string))?.cible ?? null
    const operationnels = actifs.filter((e) => e.niveau === 'operationnel').toSorted(parId)
    const lecture = (e: Enjeu, rattache: boolean): Omit<EnjeuOperationnelApi, 'code'> => {
      const krs = resultat(e, ref)
      const n = nbGaps.get(e.id) ?? 0
      return { id: e.id, titre: e.titre, porteur: e.porteur, horizon: e.horizon, statut: e.statut, nbGaps: n, resultatsCles: krs, resultatsClesDeprecies: resultat(e, ref, true), alertes: alertes(e, krs, n, rattache) }
    }
    const codes = codesEnjeux(actifs)
    const codeDe = (e: Enjeu): string => codes.get(e.id) ?? ''
    const max = (await deps.parametrageEnjeux?.lire())?.parametrage.maxStrategiques ?? MAX_STRATEGIQUES_DEFAUT
    // Porteurs, et auteurs des dépréciations (enjeux et résultats clés) : un nom, jamais un identifiant, à l'écran.
    const auteurs = enjeux.flatMap((e) => [e.depreciation?.par, ...e.resultatsCles.map((r) => r.depreciation?.par)])
    const noms = { ...await nomsDes(deps, auteurs), ...await nomsDesDesignees(deps, actifs.map((e) => e.porteur)) }
    return ok({
      maxStrategiques: max,
      strategiques: strategiques.map((s) => ({
        code: codeDe(s), id: s.id, titre: s.titre, porteur: s.porteur, horizon: s.horizon, statut: s.statut,
        operationnels: operationnels.filter((o) => parent(o) === s.id).map((o) => ({ code: codeDe(o), ...lecture(o, true) })),
      })),
      nonRattaches: operationnels.filter((o) => parent(o) === null).map((o) => lecture(o, false)),
      deprecies: enjeux.filter((e) => !estActif(e)).toSorted(parId).flatMap((e) => {
        const d = depreciationApi(e.depreciation)
        return d === null ? [] : [{ id: e.id, titre: e.titre, niveau: e.niveau, strategique: e.liens.find((l) => l.type === 'repond_a')?.cible ?? null, depreciation: d }]
      }),
      plafondAtteint: strategiques.length >= max,
      noms,
    })
  }
