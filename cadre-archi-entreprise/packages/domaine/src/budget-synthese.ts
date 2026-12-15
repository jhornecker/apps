import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { atterrissageExercice, atterrissagePortefeuille, enveloppeDe, montantProjete, montantRetenu, type CadrePeriode, type LignePeriode } from './budget-periode.ts'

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

/**
 * Signal orange « atterrissage au-dessus de l'enveloppe » : l'arbitré tient encore dans la référence (`dedans`) mais, à consommation identique, l'atterrissage
 * la dépasse. Retourne ce dépassement (valeur absolue), 0 sinon. Il informe sans bloquer ; une fois l'arbitré au-delà, le rouge parle seul.
 */
export const atterrissageAuDessus = (ecart: EcartMontantBudget, ecartAtterrissage: number | null): number =>
  ecart.etat === 'dedans' && ecartAtterrissage !== null && ecartAtterrissage > 0 ? ecartAtterrissage : 0

/** La ligne de pilotage (même forme que `EnteteBande` de la Roadmap, définie ici pour éviter un cycle : la Roadmap lit cette synthèse). */
export const EnteteBudget = z.strictObject({
  initiatives: z.number().int(), enveloppe: z.number().nullable(), engage: z.number(), projete: z.number(), atterrissage: z.number(), ecart: z.number().nullable(),
})
export type EnteteBudget = z.infer<typeof EnteteBudget>

const enteteDePortefeuille = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string, initiatives: number): EnteteBudget => {
  const a = atterrissagePortefeuille(cadre, lignes, p)
  const enveloppe = enveloppeDe(cadre, p)
  return {
    initiatives, enveloppe: enveloppe === null ? null : Math.round(enveloppe), engage: Math.round(montantRetenu(cadre, lignes, p)), projete: Math.round(montantProjete(cadre, lignes, p)),
    atterrissage: Math.round(a.total), ecart: a.ecart === null ? null : Math.round(a.ecart),
  }
}

export const ChiffresPortefeuille = z.strictObject({
  portefeuille: CodeParametre,
  /** Nulle sans enveloppe : le portefeuille puise alors dans la réserve. */
  enveloppe: z.number().nullable(),
  retenu: z.number(),
  projete: z.number(),
  /** Retenu + projeté : le chiffre que l'arbitrage, le Flash et les slides appellent « retenu » ou « arbitré ». */
  arbitre: z.number(),
  ecart: EcartMontantBudget,
  /** Signal orange : dépassement de l'enveloppe à l'atterrissage quand l'arbitré tient dedans (0 sinon). */
  atterrissageAuDessus: z.number(),
  /** LA ligne de pilotage du portefeuille (modèle de l'en-tête de la Roadmap) : initiatives · enveloppe · engagé · projeté · atterrissage · reste ou dépassement. */
  entete: EnteteBudget,
})
export type ChiffresPortefeuille = z.infer<typeof ChiffresPortefeuille>

export const ChiffresBudget = z.strictObject({
  /** Le disponible de l'exercice (enveloppe − frais de structure − run existant − reliquats engagés) ; nul sans enveloppe globale. */
  disponible: z.number().nullable(),
  /** Somme des enveloppes de portefeuille ; nulle si aucun n'en a. */
  enveloppes: z.number().nullable(),
  /** Réserve non affectée : disponible − somme des enveloppes de portefeuille (nulle si l'un ou l'autre manque). Enveloppes + réserve = disponible : UN seul total, celui du budget de l'exercice. */
  reserve: z.number().nullable(),
  retenu: z.number(),
  projete: z.number(),
  arbitre: z.number(),
  /** Arbitré face au disponible : la même lecture que le bandeau de l'arbitrage. */
  ecart: EcartMontantBudget,
  /** Signal orange de l'exercice entier : dépassement du disponible à l'atterrissage quand l'arbitré tient dedans (0 sinon). */
  atterrissageAuDessus: z.number(),
  portefeuilles: z.array(ChiffresPortefeuille),
  /** Portefeuilles avec enveloppe dont l'arbitré la dépasse. */
  portefeuillesEnDepassement: z.number().int(),
  /** Initiatives non retenues, sans budget comprises : LE compteur lu par la Roadmap (« masquées »), l'arbitrage et le bandeau. */
  nonRetenues: z.number().int(),
  /** La même ligne de pilotage pour l'exercice entier (enveloppe = disponible de l'exercice) : la clôture, les bandeaux et les récapitulatifs la lisent. */
  entete: EnteteBudget,
})
export type ChiffresBudget = z.infer<typeof ChiffresBudget>

/** Initiatives comptées au budget : retenues, projetées ou reliquats engagés (celles de l'engagé et du projeté). */
const nombreInitiatives = (lignes: readonly LignePeriode[]): number => lignes.filter((l) => l.retenue || l.projetee || l.reliquat).length

export const chiffresBudget = (cadre: CadrePeriode, lignes: readonly LignePeriode[]): ChiffresBudget => {
  const portefeuilles = cadre.exercice.portefeuilles.map((x): ChiffresPortefeuille => {
    const retenu = montantRetenu(cadre, lignes, x.portefeuille)
    const projete = montantProjete(cadre, lignes, x.portefeuille)
    const ecart = ecartMontantBudget(retenu + projete, x.enveloppe)
    const entete = enteteDePortefeuille(cadre, lignes, x.portefeuille, nombreInitiatives(lignes.filter((l) => l.portefeuille === x.portefeuille)))
    return { portefeuille: x.portefeuille, enveloppe: x.enveloppe, retenu, projete, arbitre: retenu + projete, ecart, atterrissageAuDessus: atterrissageAuDessus(ecart, entete.ecart), entete }
  })
  const att = atterrissageExercice(cadre, lignes)
  const avecEnveloppe = portefeuilles.flatMap((p) => (p.enveloppe === null ? [] : [p.enveloppe]))
  const retenu = montantRetenu(cadre, lignes)
  const projete = montantProjete(cadre, lignes)
  const ecartExercice = ecartMontantBudget(retenu + projete, cadre.disponible)
  return {
    disponible: cadre.disponible, enveloppes: avecEnveloppe.length === 0 ? null : somme(avecEnveloppe),
    reserve: cadre.reserve,
    retenu, projete, arbitre: retenu + projete, ecart: ecartExercice, atterrissageAuDessus: atterrissageAuDessus(ecartExercice, att.ecart === null ? null : Math.round(att.ecart)),
    portefeuilles, portefeuillesEnDepassement: portefeuilles.filter((p) => p.ecart.etat === 'depasse').length,
    nonRetenues: lignes.filter((l) => l.nonRetenue).length,
    entete: {
      initiatives: nombreInitiatives(lignes), enveloppe: cadre.disponible === null ? null : Math.round(cadre.disponible), engage: Math.round(retenu), projete: Math.round(projete),
      atterrissage: Math.round(att.total ?? retenu + projete), ecart: att.ecart === null ? null : Math.round(att.ecart),
    },
  }
}

/** La ligne de pilotage d'une portée (les portefeuilles d'une campagne de période) : somme de celles des portefeuilles, lues dans la synthèse, jamais recalculées ailleurs. */
export const enteteDePortee = (chiffres: ChiffresBudget, portefeuilles: readonly string[]): EnteteBudget => {
  const dans = chiffres.portefeuilles.filter((p) => portefeuilles.includes(p.portefeuille)).map((p) => p.entete)
  const somme = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0)
  const nonNuls = (v: readonly (number | null)[]): number[] => v.flatMap((x) => (x === null ? [] : [x]))
  const env = nonNuls(dans.map((e) => e.enveloppe)), ec = nonNuls(dans.map((e) => e.ecart))
  return {
    initiatives: somme(dans.map((e) => e.initiatives)), enveloppe: env.length === 0 ? null : somme(env), engage: somme(dans.map((e) => e.engage)),
    projete: somme(dans.map((e) => e.projete)), atterrissage: somme(dans.map((e) => e.atterrissage)), ecart: ec.length === 0 ? null : somme(ec),
  }
}
