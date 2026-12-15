import { montantsInitiative, situationAtterrissage, type ContexteMontants, type Initiative, type SituationAtterrissage } from '@cadre/domaine'

// Calcul commun de l'atterrissage (UX-E36) : la rallonge accordée relève l'enveloppe, mais le phasage linéaire porte sur l'enveloppe **hors rallonges**
// (LLD § 2.4 point 3) : un trimestre déjà en dépassement reste figé et la rallonge n'est jamais ré-étalée, sinon le dépassement serait compté deux fois.
// Écart connu : les vues de l'exercice (grille, Roadmap) lisent toujours le phasage de l'enveloppe relevée.

export const situationDe = (i: Initiative, ctx: ContexteMontants): SituationAtterrissage => {
  const m = montantsInitiative(i, ctx)
  const rallonges = i.sousEnveloppes.filter((s) => s.rallonge !== undefined).reduce((t, s) => t + s.montant, 0)
  const base = rallonges === 0
    ? m
    : montantsInitiative({ ...i, sousEnveloppes: i.sousEnveloppes.filter((s) => s.rallonge === undefined), coutTotalAlloue: i.coutTotalAlloue === null ? null : i.coutTotalAlloue - rallonges }, ctx)
  return situationAtterrissage(m.coutTotalAlloue, base.phasage, i.consomme, i.modulation)
}
