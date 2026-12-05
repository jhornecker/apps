import {
  arrondi2, cibleDeLigne, cibleHorsCampagne, contexteMontants, err, horsExercice, montantsInitiative, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, reliquatsEngages, runNouveauParPortefeuille, syntheseCampagne,
  syntheseExercice, type CibleDependanceCampagne, type Exercice, type Initiative, type LigneCampagne, type ParametragePortefeuilles, type Result, type SyntheseCampagne, type SyntheseExercice,
  type CapaciteTrimestreCampagne, type LigneEnveloppeCampagne,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { capaciteActive } from '../extensions.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { lireExerciceIndex } from './budget-initiative.ts'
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
  readonly exercice: Exercice
  readonly initiatives: ReadonlyMap<string, Initiative>
  readonly lignes: readonly LigneCampagne[]
  readonly synthese: SyntheseExercice
  readonly campagne: SyntheseCampagne
  readonly cibles: ReadonlyMap<string, CibleDependanceCampagne>
  readonly parametrage: ParametragePortefeuilles
}

/** L'exercice et toute sa campagne, calculés par le domaine (montants non arrondis). */
export const chargerCampagne = async (deps: DepsCampagne, id: string): Promise<Result<CampagneChargee, ErreurCommande>> => {
  const lu = await lireExerciceIndex(deps, id)
  if (!lu.ok) return err(lu.erreur)
  const exercice = lu.valeur
  const initiatives = await tousVisibles(deps, 'initiative')
  const toutes: LigneCampagne[] = initiatives.map((i) => ({
    initiative: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, priorite: i.priorite, rang: i.rang,
    dependances: dependancesDeLInitiative(i), lotsActifs: lotsActifs(i), montants: montantsInitiative(i, contexteMontants(exercice, i.portefeuille)),
  }))
  // RG-PAS-08 : une initiative terminée avant l'exercice, sans report ni run compté, sort de la grille, du bandeau et des vues Roadmap (elle reste dans `listerMontantsExercice`).
  const lignes = toutes.filter((l) => !horsExercice(l.montants, contexteMontants(exercice, l.portefeuille).trimestres))
  const brut = lignes.map((l) => ({ ...l.montants, portefeuille: l.portefeuille }))
  const reliquats = reliquatsEngages(brut)
  const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage
  const synthese = syntheseExercice(exercice, {
    reliquatsEngages: reliquats.total, reliquatsParPortefeuille: reliquats.parPortefeuille, runNouveauParPortefeuille: runNouveauParPortefeuille(brut),
    codesConnus: parametrage.portefeuilles.map((p) => p.code),
  })
  const cibles = new Map(toutes.map((l, k) => [l.initiative, l.montants.dansLaCampagne ? cibleDeLigne(l) : cibleHorsCampagne({ demarrage: initiatives[k]?.demarrage ?? null, dureeTrimestres: initiatives[k]?.dureeTrimestres ?? null })] as const))
  return ok({ exercice, initiatives: new Map(initiatives.map((i) => [i.id, i])), lignes, synthese, campagne: syntheseCampagne(exercice, synthese, lignes), cibles, parametrage })
}

// --- Arrondis de sortie : euros à l'euro, ETP à deux décimales ; ETP retirés (capacité `null`) sans l'extension Capacité ---

export const r = Math.round
export const arrondi = (n: number | null): number | null => (n === null ? null : r(n))

export const sortieCapacite = (c: readonly CapaciteTrimestreCampagne[] | null, avecEtp: boolean): CapaciteTrimestreCampagne[] | null =>
  !avecEtp || c === null ? null : c.map((x) => ({ ...x, etpDatees: arrondi2(x.etpDatees), etpTous: arrondi2(x.etpTous), capaciteEtp: x.capaciteEtp === null ? null : arrondi2(x.capaciteEtp) }))

export const sortieLigneEnveloppe = (l: LigneEnveloppeCampagne, avecEtp: boolean): LigneEnveloppeCampagne => ({
  ...l, enveloppe: arrondi(l.enveloppe), reference: arrondi(l.reference), total: r(l.total), ferme: r(l.ferme), provisoire: r(l.provisoire), report: r(l.report), ecart: arrondi(l.ecart),
  capacite: sortieCapacite(l.capacite, avecEtp),
})

/** La synthèse de la campagne arrondie ; les ETP ne sortent que si l'extension Capacité est active. */
export const sortieCampagne = (s: SyntheseCampagne, deps: Parameters<typeof capaciteActive>[0]): SyntheseCampagne => {
  const avecEtp = capaciteActive(deps)
  return {
    ...s,
    enveloppe: arrondi(s.enveloppe), fraisStructure: r(s.fraisStructure), runExistant: r(s.runExistant), reliquats: r(s.reliquats), disponible: arrondi(s.disponible),
    ferme: r(s.ferme), avecAPlacer: r(s.avecAPlacer), provisoire: r(s.provisoire), ecart: arrondi(s.ecart), ecartFerme: arrondi(s.ecartFerme), report: r(s.report),
    sommeEnveloppes: r(s.sommeEnveloppes), reserve: arrondi(s.reserve),
    portefeuilles: s.portefeuilles.map((l) => sortieLigneEnveloppe(l, avecEtp)),
    capacite: sortieCapacite(s.capacite, avecEtp),
  }
}
