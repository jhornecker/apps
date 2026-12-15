import {
  capacitesDesEquipes, type CapaciteParTrimestre,
  cibleDeLigne, cibleHorsCampagne, contexteMontants, err, horsExercice, montantsInitiative, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, reliquatsEngages, runNouveauParPortefeuille, syntheseCampagne,
  syntheseExercice, type CibleDependanceCampagne, type ExerciceCalcul, type Initiative, type LigneCampagne, type ParametragePortefeuilles, type Result, type SyntheseCampagne, type SyntheseExercice,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { lireExerciceIndex } from './budget-initiative.ts'
import { exerciceCalculDepuis } from './tjm-exercice.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'

// Chargement commun de la campagne (UX-E04-F05 et F08) : les initiatives de l'index, leurs montants (F02), la synthèse de l'exercice (F01) et celle
// de la campagne (RG-CAD). Aucune règle ici : la requête ne fait qu'assembler les entrées des fonctions du domaine.

export type DepsCampagne = DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

const LOT = /^(INI-\d{3,})-L\d+$/
const INITIATIVE = /^INI-\d{3,}$/

/** Les initiatives dont dépend `i`, ramenées à des initiatives : liens de l'initiative et de ses lots (un lot renvoie à la sienne) ; les décisions sont ignorées. */
export const dependancesDeLInitiative = (i: Initiative): string[] => {
  const cibles = [...i.liens, ...i.lots.flatMap((l) => l.liens)].filter((l) => l.type === 'depend_de').map((l) => LOT.exec(l.cible)?.[1] ?? l.cible)
  return [...new Set(cibles.filter((c) => INITIATIVE.test(c) && c !== i.id))]
}

const lotsActifs = (i: Initiative): number => i.lots.filter((l) => l.statut !== 'livre' && l.statut !== 'abandonne').length

export type CampagneChargee = {
  readonly exercice: ExerciceCalcul
  readonly initiatives: ReadonlyMap<string, Initiative>
  readonly lignes: readonly LigneCampagne[]
  readonly synthese: SyntheseExercice
  readonly campagne: SyntheseCampagne
  readonly cibles: ReadonlyMap<string, CibleDependanceCampagne>
  readonly parametrage: ParametragePortefeuilles
  /** Capacité staffée par les équipes du Paramétrage, par trimestre (LLD exercice-budgetaire § 2.2) : plus de capacité saisie dans l'exercice. */
  readonly capacites: CapaciteParTrimestre
}

/** L'exercice et toute sa campagne, calculés par le domaine (montants non arrondis). */
export const chargerCampagne = async (deps: DepsCampagne, id: string): Promise<Result<CampagneChargee, ErreurCommande>> => {
  const lu = await lireExerciceIndex(deps, id)
  if (!lu.ok) return err(lu.erreur)
  const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage
  const exercice = exerciceCalculDepuis(lu.valeur, parametrage)
  const initiatives = await tousVisibles(deps, 'initiative')
  const toutes: LigneCampagne[] = initiatives.map((i) => {
    const ctx = contexteMontants(exercice, i.portefeuille, i.equipe)
    return {
      initiative: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, priorite: i.priorite,
      dependances: dependancesDeLInitiative(i), lotsActifs: lotsActifs(i), tjInterne: ctx.tj, montants: montantsInitiative(i, ctx),
    }
  })
  // RG-PAS-08 : une initiative terminée avant l'exercice, sans report ni run compté, sort de la grille, du bandeau et des vues Roadmap (elle reste dans `listerMontantsExercice`).
  const lignes = toutes.filter((l) => !horsExercice(l.montants, contexteMontants(exercice, l.portefeuille, null).trimestres))
  const brut = lignes.map((l) => ({ ...l.montants, portefeuille: l.portefeuille }))
  const reliquats = reliquatsEngages(brut)
  const capacites = capacitesDesEquipes(parametrage.equipes, parametrage.portefeuilles.map((p) => p.code))
  const synthese = syntheseExercice(exercice, {
    reliquatsEngages: reliquats.total, reliquatsParPortefeuille: reliquats.parPortefeuille, runNouveauParPortefeuille: runNouveauParPortefeuille(brut),
    codesConnus: parametrage.portefeuilles.map((p) => p.code), capacites,
  })
  const cibles = new Map(toutes.map((l, k) => [l.initiative, l.montants.dansLaCampagne ? cibleDeLigne(l) : cibleHorsCampagne({ demarrage: initiatives[k]?.demarrage ?? null, dureeTrimestres: initiatives[k]?.dureeTrimestres ?? null })] as const))
  return ok({ exercice, initiatives: new Map(initiatives.map((i) => [i.id, i])), lignes, synthese, campagne: syntheseCampagne(exercice, synthese, lignes, capacites), cibles, parametrage, capacites })
}

// --- Arrondis de sortie : euros à l'euro ---

export const r = Math.round
export const arrondi = (n: number | null): number | null => (n === null ? null : r(n))
