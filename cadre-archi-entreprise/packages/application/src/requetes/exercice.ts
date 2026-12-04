import {
  ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, reliquatsEngages, runNouveauParPortefeuille, syntheseExercice,
  type Exercice, type ExerciceId, type Result, type SyntheseExercice,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { capaciteActive, exigerBudget } from '../extensions.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { calculerLignes, lireExerciceIndex } from './budget-initiative.ts'

export type DepsExerciceRequete = DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

export type ResumeExercice = { readonly id: ExerciceId; readonly titre: string; readonly annee: number; readonly debutMois: number; readonly statut: string }

/** Les exercices, du plus récent au plus ancien (le front prend le plus récent `ouvert` par défaut, V1-13). */
export const listerExercices =
  (deps: DepsRequete) =>
  async (): Promise<Result<readonly ResumeExercice[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerExercices')
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const exercices = await tousVisibles(deps, 'exercice')
    return ok(exercices.toSorted((a, b) => b.annee - a.annee).map((e) => ({ id: e.id, titre: e.titre, annee: e.annee, debutMois: e.debutMois, statut: e.statut })))
  }

const r = Math.round
const arrondi = (n: number | null): number | null => (n === null ? null : r(n))

/** Euros arrondis à l'euro ; ETP retirés (capacité `null`) si l'extension Capacité est inactive. */
const sortieSynthese = (s: SyntheseExercice, avecEtp: boolean): SyntheseExercice => ({
  ...s,
  detail: {
    enveloppe: arrondi(s.detail.enveloppe), fraisStructure: r(s.detail.fraisStructure), runExistant: r(s.detail.runExistant),
    reliquatsEngages: r(s.detail.reliquatsEngages), disponible: arrondi(s.detail.disponible),
  },
  sommeEnveloppes: r(s.sommeEnveloppes),
  reserve: arrondi(s.reserve),
  portefeuilles: s.portefeuilles.map((p) => ({
    ...p,
    enveloppe: arrondi(p.enveloppe), reference: arrondi(p.reference), runNouveau: r(p.runNouveau), referenceApresRun: arrondi(p.referenceApresRun), reliquatsEngages: r(p.reliquatsEngages),
    capaciteEtp: avecEtp ? p.capaciteEtp : null,
  })),
  transversesActives: s.transversesActives.map((t) => (avecEtp ? t : { ...t, capaciteEtp: null })),
  alertes: s.alertes.map((a) => {
    if (a.code === 'enveloppes_depassent_disponible') return { ...a, somme: r(a.somme), disponible: r(a.disponible) }
    if (a.code === 'disponible_negatif') return { ...a, disponible: r(a.disponible) }
    return a
  }),
})

/** Sans l'extension Capacité, les ETP de l'exercice ne sortent pas. */
const exerciceSansEtp = (e: Exercice): Exercice => ({
  ...e,
  portefeuilles: e.portefeuilles.map((p) => ({ ...p, capaciteEtp: null })),
  transverses: e.transverses.map((t) => ({ ...t, capaciteEtp: null })),
})

export type LectureExercice = { readonly exercice: Exercice; readonly empreinte: string; readonly synthese: SyntheseExercice }

/**
 * Un exercice et sa synthèse : disponible (enveloppe − structure − run existant global − reliquats engagés), réserve, lignes par portefeuille
 * (référence, run nouveau défalqué, TJ, capacité) et alertes. Les reliquats et le run nouveau viennent des montants des initiatives (F02).
 */
export const lireExercice =
  (deps: DepsExerciceRequete) =>
  async (entree: { id: ExerciceId }): Promise<Result<LectureExercice, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireExercice', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = await lireExerciceIndex(deps, entree.id)
    if (!lu.ok) return lu
    const exercice = lu.valeur
    const lignes = (await calculerLignes(deps, exercice)).map((l) => ({ ...l.montants, portefeuille: l.portefeuille }))
    const reliquats = reliquatsEngages(lignes)
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const synthese = syntheseExercice(exercice, {
      reliquatsEngages: reliquats.total,
      reliquatsParPortefeuille: reliquats.parPortefeuille,
      runNouveauParPortefeuille: runNouveauParPortefeuille(lignes),
      codesConnus: etat.parametrage.portefeuilles.map((p) => p.code),
    })
    const etp = capaciteActive(deps)
    return ok({ exercice: etp ? exercice : exerciceSansEtp(exercice), empreinte: empreinteObjet(exercice), synthese: sortieSynthese(synthese, etp) })
  }
