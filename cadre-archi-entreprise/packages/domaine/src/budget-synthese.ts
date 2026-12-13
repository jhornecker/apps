import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { atterrissageExercice, montantProjete, montantRetenu, type CadrePeriode, type LignePeriode } from './budget-periode.ts'
import { EnteteBande } from './budget-roadmap.ts'
import { enteteBande } from './budget-roadmap-campagne.ts'

// Synthèse budgétaire : LA lecture des chiffres du budget (disponible, enveloppe, retenu, projeté, arbitré, dépassement), calculée une fois par le serveur
// sur les mêmes lignes. Le bandeau, le Flash, les slides, le récapitulatif et le dossier de porte lisent ce résultat au lieu de recalculer. Euros non arrondis
// (l'application arrondit en sortie). Un signal, jamais une limite.

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)

export const EtatEcartMontant = z.enum(['sans_reference', 'dedans', 'depasse'])
export type EtatEcartMontant = z.infer<typeof EtatEcartMontant>

/** Écart d'un montant arbitré à sa référence : `depasse` strictement au-delà, `dedans` sinon ; `sans_reference` quand il n'y a rien à comparer. */
export const EcartMontantBudget = z.strictObject({ etat: EtatEcartMontant, depassement: z.number(), reste: z.number().nullable() })
export type EcartMontantBudget = z.infer<typeof EcartMontantBudget>

/** LA règle du dépassement : arbitré > référence. Les autres lectures (voyants, bandeau, récapitulatif) en dérivent. */
export const ecartMontantBudget = (arbitre: number, reference: number | null): EcartMontantBudget =>
  reference === null
    ? { etat: 'sans_reference', depassement: 0, reste: null }
    : arbitre > reference ? { etat: 'depasse', depassement: arbitre - reference, reste: 0 } : { etat: 'dedans', depassement: 0, reste: reference - arbitre }

export const ChiffresPortefeuille = z.strictObject({
  portefeuille: CodeParametre,
  /** Nulle sans enveloppe : le portefeuille puise alors dans la réserve. */
  enveloppe: z.number().nullable(),
  retenu: z.number(),
  projete: z.number(),
  /** Retenu + projeté : le chiffre que l'arbitrage, le Flash et les slides appellent « retenu » ou « arbitré ». */
  arbitre: z.number(),
  ecart: EcartMontantBudget,
  /** LA ligne de pilotage du portefeuille (modèle de l'en-tête de la Roadmap) : initiatives · enveloppe · engagé · projeté · atterrissage · reste ou dépassement. */
  entete: EnteteBande,
})
export type ChiffresPortefeuille = z.infer<typeof ChiffresPortefeuille>

export const ChiffresBudget = z.strictObject({
  /** Le disponible de l'exercice (enveloppe − frais de structure − run existant − reliquats engagés) ; nul sans enveloppe globale. */
  disponible: z.number().nullable(),
  /** Somme des enveloppes de portefeuille ; nulle si aucun n'en a. */
  enveloppes: z.number().nullable(),
  retenu: z.number(),
  projete: z.number(),
  arbitre: z.number(),
  /** Arbitré face au disponible : la même lecture que le bandeau de l'arbitrage. */
  ecart: EcartMontantBudget,
  portefeuilles: z.array(ChiffresPortefeuille),
  /** Portefeuilles avec enveloppe dont l'arbitré la dépasse. */
  portefeuillesEnDepassement: z.number().int(),
  /** Initiatives non retenues, sans budget comprises : LE compteur lu par la Roadmap (« masquées »), l'arbitrage et le bandeau. */
  nonRetenues: z.number().int(),
  /** La même ligne de pilotage pour l'exercice entier (enveloppe = disponible de l'exercice) : la clôture, les bandeaux et les récapitulatifs la lisent. */
  entete: EnteteBande,
})
export type ChiffresBudget = z.infer<typeof ChiffresBudget>

/** Initiatives comptées au budget : retenues, projetées ou reliquats engagés (celles de l'engagé et du projeté). */
const nombreInitiatives = (lignes: readonly LignePeriode[]): number => lignes.filter((l) => l.retenue || l.projetee || l.reliquat).length

export const chiffresBudget = (cadre: CadrePeriode, lignes: readonly LignePeriode[]): ChiffresBudget => {
  const portefeuilles = cadre.exercice.portefeuilles.map((x): ChiffresPortefeuille => {
    const retenu = montantRetenu(cadre, lignes, x.portefeuille)
    const projete = montantProjete(cadre, lignes, x.portefeuille)
    return {
      portefeuille: x.portefeuille, enveloppe: x.enveloppe, retenu, projete, arbitre: retenu + projete, ecart: ecartMontantBudget(retenu + projete, x.enveloppe),
      entete: enteteBande(cadre, lignes, x.portefeuille, nombreInitiatives(lignes.filter((l) => l.portefeuille === x.portefeuille))),
    }
  })
  const att = atterrissageExercice(cadre, lignes)
  const avecEnveloppe = portefeuilles.flatMap((p) => (p.enveloppe === null ? [] : [p.enveloppe]))
  const retenu = montantRetenu(cadre, lignes)
  const projete = montantProjete(cadre, lignes)
  return {
    disponible: cadre.disponible, enveloppes: avecEnveloppe.length === 0 ? null : somme(avecEnveloppe),
    retenu, projete, arbitre: retenu + projete, ecart: ecartMontantBudget(retenu + projete, cadre.disponible),
    portefeuilles, portefeuillesEnDepassement: portefeuilles.filter((p) => p.ecart.etat === 'depasse').length,
    nonRetenues: lignes.filter((l) => l.nonRetenue).length,
    entete: {
      initiatives: nombreInitiatives(lignes), enveloppe: cadre.disponible === null ? null : Math.round(cadre.disponible), engage: Math.round(retenu), projete: Math.round(projete),
      atterrissage: Math.round(att.total ?? retenu + projete), ecart: att.ecart === null ? null : Math.round(att.ecart),
    },
  }
}
