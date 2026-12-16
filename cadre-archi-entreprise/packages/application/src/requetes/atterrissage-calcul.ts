import { coutTotalDemande, montantsInitiative, phasage, situationAtterrissage, trimestresDepuis, type ContexteMontants, type Initiative, type SituationAtterrissage, type Trimestre } from '@cadre/domaine'

// Calcul commun de l'atterrissage (UX-E36) : la rallonge accordée relève l'enveloppe, mais le phasage linéaire porte sur l'enveloppe **hors rallonges**
// (LLD § 2.4 point 3) : un trimestre déjà en dépassement reste figé et la rallonge n'est jamais ré-étalée, sinon le dépassement serait compté deux fois.
// Écart connu : les vues de l'exercice (grille, Roadmap) lisent toujours le phasage de l'enveloppe relevée.
// Le module marche sans exercice budgétaire (porteur, 15 décembre) : sans contexte d'exercice, le budget est le coût alloué (à défaut la somme des
// sous-enveloppes, sans accompagnement) et le phasage est linéaire depuis le début, sans étalement ni reste à faire.

const rallongesDe = (i: Pick<Initiative, 'sousEnveloppes'>): number => i.sousEnveloppes.filter((s) => s.rallonge !== undefined).reduce((t, s) => t + s.montant, 0)

const sansRallonges = (i: Initiative, rallonges: number): Initiative =>
  ({ ...i, sousEnveloppes: i.sousEnveloppes.filter((s) => s.rallonge === undefined), coutTotalAlloue: i.coutTotalAlloue === null ? null : i.coutTotalAlloue - rallonges })

/** Budget de l'initiative hors exercice : coût alloué, sinon coût demandé (sous-enveloppes, accompagnement exclu). */
const budgetSansExercice = (i: Initiative): number => i.coutTotalAlloue ?? coutTotalDemande(i, 0)

/** Les quatre trimestres de l'année qui commence à `debut` (le phasage sans exercice les attend en quadruplet). */
const quatreTrimestres = (debut: Trimestre): readonly [Trimestre, Trimestre, Trimestre, Trimestre] => {
  const [a = debut, b = debut, c = debut, d = debut] = trimestresDepuis(debut, 4)
  return [a, b, c, d]
}

const phasageSansExercice = (i: Initiative, total: number): { trimestre: Trimestre; build: number }[] => {
  const debut = i.demarrage ?? i.dateSouhaitee
  if (debut === null || total <= 0) return []
  return phasage(total, debut, i.dureeTrimestres ?? 1, null, quatreTrimestres(debut))
}

export const situationDe = (i: Initiative, ctx: ContexteMontants | null, courant?: Trimestre): SituationAtterrissage => {
  const rallonges = rallongesDe(i)
  if (ctx === null) {
    const budget = budgetSansExercice(i)
    return situationAtterrissage(budget, phasageSansExercice(i, rallonges === 0 ? budget : budgetSansExercice(sansRallonges(i, rallonges))), i.consomme, i.modulation, courant)
  }
  const m = montantsInitiative(i, ctx)
  const base = rallonges === 0 ? m : montantsInitiative(sansRallonges(i, rallonges), ctx)
  return situationAtterrissage(m.coutTotalAlloue, base.phasage, i.consomme, i.modulation, courant)
}
