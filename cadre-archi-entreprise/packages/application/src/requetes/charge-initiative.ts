import { buildDeInitiative, contexteMontants, joursProductifsTrimestre, JOURS_PRODUCTIFS_ETP_AN_DEFAUT, ratiosComposition, type ExerciceCalcul, type Initiative, type InitiativeACharger } from '@cadre/domaine'

// Charge des équipes : l'initiative vue par `chargeDesEquipes`, **une seule fois** pour la Roadmap capacitaire et pour l'aperçu des wizards (UX-E40, RG-PB-06 :
// le même chiffre dans le wizard et dans la Roadmap).

/** Jours productifs d'un trimestre : celui de l'exercice, sinon le défaut du schéma de l'exercice (RG-PB-06 bis). */
export const joursTrimestreDe = (exercice: ExerciceCalcul | undefined): number => joursProductifsTrimestre(exercice ?? { joursProductifsEtpAn: JOURS_PRODUCTIFS_ETP_AN_DEFAUT })

/**
 * `jh` : l'extension Capacité est active (`chargeJh` des lots compte, sinon 1 ETP). Avec un exercice (Budget actif), le budget d'un lot (ou le build d'une
 * initiative sans lot, C2) devient des jours internes : `budget ÷ durée × part interne ÷ TJ`.
 */
export const initiativeACharger = (i: Pick<Initiative, 'id' | 'statut' | 'demarrage' | 'dureeTrimestres' | 'equipe' | 'portefeuille' | 'lots' | 'sousEnveloppes'>, jh: boolean, exercice: ExerciceCalcul | undefined): InitiativeACharger => {
  const contexte = exercice === undefined ? null : contexteMontants(exercice, i.portefeuille, i.equipe)
  const budget = contexte === null ? null : buildDeInitiative(i)
  return {
    id: i.id, statut: i.statut, demarrage: i.demarrage, dureeTrimestres: i.dureeTrimestres, equipe: i.equipe,
    lots: i.lots.map((l) => ({ id: l.id, statut: l.statut, dureeTrimestres: l.dureeTrimestres, demarrage: l.demarrage, equipe: l.equipe, chargeJh: jh ? l.chargeJh : null, budget: contexte === null ? null : l.budget })),
    ...(contexte === null ? {} : { tjInterne: contexte.tj, ratioInterne: ratiosComposition(i, contexte.accompagnementExternePct).chargeInterneEuros, budget: i.lots.length === 0 ? (budget?.montant ?? null) : null }),
  }
}
