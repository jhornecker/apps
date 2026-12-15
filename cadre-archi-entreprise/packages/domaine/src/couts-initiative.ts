import { coutTotalDemande } from './budget-montants.ts'
import type { Initiative } from './objets/initiative.ts'

// Un seul coût de build et de run (UX-E20-F07, Q2 : le budget fait foi, LLD fiche-initiative-serveur § 2.4). `valeur.cout` est retiré du schéma ;
// ses lecteurs lisent ces deux montants, calculés depuis les sous-enveloppes et le run de l'extension Budget (toujours présents dans le modèle).

export type CoutsInitiative = {
  /** Vrai dès qu'une sous-enveloppe ou un run est saisi. */
  readonly chiffre: boolean
  /** Coût total demandé (Σ sous-enveloppes + accompagnement) en euros ; nul si l'initiative n'a aucune sous-enveloppe. */
  readonly build: number | null
  /** Coût de run annuel en euros (signé) ; nul sans run. */
  readonly runAnnuel: number | null
}

/** `taux` : taux d'accompagnement de l'exercice (0 quand il n'y a pas d'exercice : seuls les montants saisis comptent). */
export const coutsInitiative = (i: Pick<Initiative, 'sousEnveloppes' | 'run'>, taux: number = 0): CoutsInitiative => {
  const build = i.sousEnveloppes.length === 0 ? null : coutTotalDemande(i, taux)
  const runAnnuel = i.run === null ? null : i.run.annuel
  return { chiffre: build !== null || runAnnuel !== null, build, runAnnuel }
}
