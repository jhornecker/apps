import { z } from 'zod'
import { arrondirAuPas, repartirAuPlusFortReste } from './budget-arrondi.ts'
import { campagneDe, dureePeriode, debutPeriode, rangsPeriode } from './budget-campagnes.ts'
import { enveloppeDe, estTraite, montantProjete, montantRetenu, type CadrePeriode, type LignePeriode } from './budget-periode.ts'
import type { PeriodeCampagne } from './budget.ts'
import { partsEnveloppe } from './budget.ts'
import type { MontantsInitiative } from './budget-montants.ts'
import type { Exercice } from './objets/exercice.ts'

// Budget de l'exercice ventilé en CAPEX et OPEX (UX-E04-F21, RG-VEN-03 à 09 ; LLD `docs/lld/budget-ventile-capex-opex.md` § 2.2 à 2.5). Fonctions pures et
// déterministes. Le calcul se fait en euros **non arrondis**, puis les quatre cases du bandeau de l'annuelle sont arrondies au millier par le plus fort
// reste (RG-VEN-09) : le front n'additionne rien et ne soustrait rien.

const RANGS = [1, 2, 3, 4] as const
const PAS = 1000
const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)
/** Écarte `-0` (un reste nul ne porte pas de signe). */
const sansSigne = (n: number): number => (n === 0 ? 0 : n)

// --- Sortie ---

export const EtatReste = z.enum(['dedans', 'depasse'])
export type EtatReste = z.infer<typeof EtatReste>

/** Un montant de dépassement ou de reste : **toujours positif** (valeur absolue), le signe est porté par l'état (RG-VEN-06). */
export const LigneReste = z.strictObject({ etat: EtatReste, montant: z.number() })
export type LigneReste = z.infer<typeof LigneReste>

/** `capex` et `opex` sont nuls quand l'option `ventilation` de l'exercice est désactivée (RG-VEN-08). */
const Case = <T extends z.ZodType<number | null>>(total: T) => z.strictObject({ total, capex: z.number().nullable(), opex: z.number().nullable() })

export const VentilationAnnuelle = z.strictObject({
  /** Le disponible de l'exercice, par nature ; nul sans enveloppe globale. Peut être négatif par nature (alerte de lecture, jamais un blocage). */
  budget: Case(z.number().nullable()),
  /** Retenues et projetées de l'annuelle (le « projeté » d'avant s'appelle « retenu » à l'écran). */
  retenus: Case(z.number()),
  /** Budget − Retenus, par ligne ; nul sans budget. `etat` du total : `depasse` quand les retenus dépassent le budget. */
  reste: z.strictObject({ etat: EtatReste.nullable(), total: z.number().nullable(), capex: LigneReste.nullable(), opex: LigneReste.nullable() }),
  /** Initiatives non retenues **chiffrées** de l'annuelle ; les non chiffrées sont seulement comptées. */
  nonRetenues: Case(z.number()).extend({ nombre: z.number().int(), nonChiffrees: z.number().int() }),
})
export type VentilationAnnuelle = z.infer<typeof VentilationAnnuelle>

// --- Entrées ---

/** Ce que la ventilation lit de l'exercice. */
export type ExerciceVentile = Pick<Exercice, 'enveloppe' | 'enveloppeLignes' | 'ventilation' | 'fraisStructure' | 'runExistant'>

/** Reliquats engagés de l'exercice : leur total et leur part CAPEX (chacun selon sa propre ventilation, RG-VEN-03). */
export type ReliquatsParNature = { readonly total: number; readonly capex: number }

/** RG-VEN-03 : reliquats engagés (total et part CAPEX du build de l'exercice) ; même sélection que `reliquatsEngages`. */
export const reliquatsParNature = (lignes: readonly Pick<MontantsInitiative, 'reliquatEngage' | 'totalExercice' | 'compositionExercice'>[]): ReliquatsParNature => {
  const engages = lignes.filter((l) => l.reliquatEngage)
  return { total: somme(engages.map((l) => l.totalExercice)), capex: somme(engages.map((l) => l.compositionExercice.capex)) }
}

export type TroisMontants = { readonly total: number; readonly capex: number; readonly opex: number }

/**
 * RG-VEN-03 (Q1) : disponible par nature, euros non arrondis, nul sans enveloppe globale. Frais de structure et run existant sont des dépenses de
 * fonctionnement : retirés de l'OPEX. `capex + opex = total` (le disponible de F01) ; une nature peut être négative.
 */
export const disponibleParNature = (e: ExerciceVentile, reliquats: ReliquatsParNature): TroisMontants | null => {
  const parts = partsEnveloppe(e.enveloppe, e.enveloppeLignes)
  if (parts === null || e.enveloppe === null) return null
  const capex = parts.capex - reliquats.capex
  const opex = parts.opex - (e.fraisStructure ?? 0) - (e.runExistant ?? 0) - (reliquats.total - reliquats.capex)
  return { total: e.enveloppe - (e.fraisStructure ?? 0) - (e.runExistant ?? 0) - reliquats.total, capex, opex }
}

/** RG-VEN-03 : réserve par nature = disponible de la nature − Σ part de la nature des enveloppes de portefeuille (affichage seulement). */
export const reserveParNature = (e: Pick<Exercice, 'portefeuilles'>, disponible: TroisMontants | null): { readonly capex: number; readonly opex: number } | null => {
  if (disponible === null) return null
  const parts = e.portefeuilles.map((p) => partsEnveloppe(p.enveloppe, p.enveloppeLignes))
  return { capex: disponible.capex - somme(parts.map((p) => p?.capex ?? 0)), opex: disponible.opex - somme(parts.map((p) => p?.opex ?? 0)) }
}

/** Le montant d'une ligne de période compté en CAPEX : en entier, sauf une initiative close ou abandonnée, comptée sur les seuls trimestres traités de son portefeuille. */
const capexCompte = (cadre: CadrePeriode, l: LignePeriode): number =>
  l.finale ? somme(RANGS.filter((r) => estTraite(cadre, l.portefeuille, r)).map((r) => l.capexTrimestre[r - 1] ?? 0)) : l.capexExercice

// --- Arrondi d'affichage (RG-VEN-09) ---

/** Total arrondi au millier, CAPEX et OPEX répartis sur ce total par le plus fort reste. */
const arrondiCase = (total: number, capex: number, opex: number): TroisMontants => {
  const t = arrondirAuPas(total, PAS)
  const [c, o] = repartirAuPlusFortReste([capex, opex], PAS, t)
  return { total: sansSigne(t), capex: sansSigne(c ?? 0), opex: sansSigne(o ?? 0) }
}

/** L'état se décide sur l'écart exact (on raisonne exact) ; le montant affiché est la différence des valeurs arrondies, pour que les cases se lisent entre elles. */
const ligneReste = (budget: number, retenus: number, ecartExact: number = budget - retenus): LigneReste => ({ etat: ecartExact >= 0 ? 'dedans' : 'depasse', montant: Math.abs(budget - retenus) })

/**
 * RG-VEN-03 à 09 : les quatre cases du bandeau de l'annuelle, arrondies au millier. `lignes` : toutes les lignes de période (retenues et projetées en sont
 * extraites) ; `nonRetenues` : les lignes du groupe « ni retenues ni projetées » de l'annuelle (`perimetreAnnuelle(...).autres`, relu et non recopié) ;
 * `nonChiffrees` : le compte de `sansBudget`. Option `ventilation` désactivée : mêmes totaux, `capex` et `opex` nuls.
 */
export const ventilationAnnuelle = (
  cadre: CadrePeriode, exercice: ExerciceVentile, reliquats: ReliquatsParNature, lignes: readonly LignePeriode[], nonRetenues: readonly LignePeriode[], nonChiffrees: number,
): VentilationAnnuelle => {
  const ventile = exercice.ventilation
  const sortie = (t: TroisMontants): { total: number; capex: number | null; opex: number | null } => ({ total: t.total, capex: ventile ? t.capex : null, opex: ventile ? t.opex : null })

  // Retenus : retenues et projetées (total inchangé de la synthèse), part CAPEX selon RG-VEN-04.
  const compteesRetenus = lignes.filter((l) => l.retenue || l.projetee)
  const totalRetenus = montantRetenu(cadre, lignes) + montantProjete(cadre, lignes)
  const capexRetenus = somme(compteesRetenus.map((l) => capexCompte(cadre, l)))
  const retenus = arrondiCase(totalRetenus, capexRetenus, totalRetenus - capexRetenus)

  // Non retenues chiffrées : vivantes, donc comptées en entier.
  const totalNon = somme(nonRetenues.map((l) => l.montantExercice))
  const capexNon = somme(nonRetenues.map((l) => l.capexExercice))
  const non = arrondiCase(totalNon, capexNon, totalNon - capexNon)

  const dispo = cadre.disponible === null ? null : disponibleParNature(exercice, reliquats)
  const budget = dispo === null ? null : arrondiCase(dispo.total, dispo.capex, dispo.opex)

  // Reste : différence des valeurs arrondies, ligne par ligne (jamais un arrondi à part).
  const total = budget === null || dispo === null ? null : ligneReste(budget.total, retenus.total, dispo.total - totalRetenus)
  return {
    budget: budget === null ? { total: null, capex: null, opex: null } : sortie(budget),
    retenus: sortie(retenus),
    reste: {
      etat: total === null ? null : total.etat,
      total: total === null ? null : total.montant,
      capex: !ventile || budget === null || dispo === null ? null : ligneReste(budget.capex, retenus.capex, dispo.capex - capexRetenus),
      opex: !ventile || budget === null || dispo === null ? null : ligneReste(budget.opex, retenus.opex, dispo.opex - (totalRetenus - capexRetenus)),
    },
    nonRetenues: { ...sortie(non), nombre: nonRetenues.length, nonChiffrees },
  }
}

// --- Campagne de période (UX-E04-F21, V5 : bandeau seul) ---

export const VentilationPeriode = z.strictObject({
  /** Base de la période, par nature : Σ des portefeuilles qui ont une enveloppe, `(part de la nature − passé de la nature) × durée ÷ (5 − début)` (RG-PER-06). */
  base: Case(z.number().nullable()),
  /** Retenu (planifié) de la période, par nature, tous portefeuilles. */
  retenu: Case(z.number()),
  /** Base − retenu des portefeuilles qui ont une base, par ligne ; `etat` `depasse` quand le retenu dépasse la base ; montants en valeur absolue (RG-VEN-06). */
  ecart: z.strictObject({ etat: EtatReste.nullable(), total: z.number().nullable(), capex: LigneReste.nullable(), opex: LigneReste.nullable() }),
})
export type VentilationPeriode = z.infer<typeof VentilationPeriode>

/** Consommation des retenues d'un portefeuille sur des rangs, par nature : CAPEX = part capex du build du trimestre, OPEX = le reste de la consommation. */
const consommationParNature = (lignes: readonly LignePeriode[], p: string, rangs: readonly number[]): { readonly total: number; readonly capex: number } => {
  const retenues = lignes.filter((l) => l.retenue && l.portefeuille === p)
  return {
    total: somme(retenues.flatMap((l) => rangs.map((r) => l.consommation[r - 1] ?? 0))),
    capex: somme(retenues.flatMap((l) => rangs.map((r) => l.capexTrimestre[r - 1] ?? 0))),
  }
}

/**
 * V5 : base, retenu et écart d'une campagne de période, par nature, arrondis au millier (RG-VEN-09). `ventile` : option de l'exercice ; désactivée, mêmes
 * totaux et `capex` / `opex` nuls. Nul pour une campagne clôturée (le bilan figé ne garde pas la nature) ou inexistante.
 */
export const ventilationPeriode = (cadre: CadrePeriode, lignes: readonly LignePeriode[], periode: PeriodeCampagne, ventile: boolean, seulement: string | null = null): VentilationPeriode | null => {
  const c = campagneDe(cadre.exercice, periode)
  if (c === undefined || periode === 'annuelle' || c.etat === 'cloturee') return null
  const rangs = rangsPeriode(periode)
  const passes = [1, 2, 3, 4].filter((r) => r < debutPeriode(periode))
  const facteur = dureePeriode(periode) / (5 - debutPeriode(periode))
  let base = { total: 0, capex: 0, opex: 0 }
  let retenuAvecBase = { total: 0, capex: 0 }
  let retenuTous = { total: 0, capex: 0 }
  let avecBase = false
  for (const p of seulement === null ? c.portefeuilles : c.portefeuilles.filter((q) => q === seulement)) {
    const conso = consommationParNature(lignes, p, rangs)
    retenuTous = { total: retenuTous.total + conso.total, capex: retenuTous.capex + conso.capex }
    const enveloppe = enveloppeDe(cadre, p)
    if (enveloppe === null) continue
    const x = cadre.exercice.portefeuilles.find((q) => q.portefeuille === p)
    const parts = x === undefined ? null : partsEnveloppe(x.enveloppe, x.enveloppeLignes)
    const passe = consommationParNature(lignes, p, passes)
    avecBase = true
    const total = (enveloppe - passe.total) * facteur
    const capex = ((parts?.capex ?? enveloppe) - passe.capex) * facteur
    base = { total: base.total + total, capex: base.capex + capex, opex: base.opex + (total - capex) }
    retenuAvecBase = { total: retenuAvecBase.total + conso.total, capex: retenuAvecBase.capex + conso.capex }
  }
  const sortie = (t: TroisMontants): { total: number; capex: number | null; opex: number | null } => ({ total: t.total, capex: ventile ? t.capex : null, opex: ventile ? t.opex : null })
  const b = avecBase ? arrondiCase(base.total, base.capex, base.opex) : null
  const rTous = arrondiCase(retenuTous.total, retenuTous.capex, retenuTous.total - retenuTous.capex)
  const rBase = arrondiCase(retenuAvecBase.total, retenuAvecBase.capex, retenuAvecBase.total - retenuAvecBase.capex)
  const total = b === null ? null : ligneReste(b.total, rBase.total, base.total - retenuAvecBase.total)
  return {
    base: b === null ? { total: null, capex: null, opex: null } : sortie(b),
    retenu: sortie(rTous),
    ecart: {
      etat: total === null ? null : total.etat,
      total: total === null ? null : total.montant,
      capex: !ventile || b === null ? null : ligneReste(b.capex, rBase.capex, base.capex - retenuAvecBase.capex),
      opex: !ventile || b === null ? null : ligneReste(b.opex, rBase.opex, base.opex - (retenuAvecBase.total - retenuAvecBase.capex)),
    },
  }
}

/**
 * Bloc d'un portefeuille de la grille (annuelle) : enveloppe du portefeuille, retenues et projetées du portefeuille, écart, par nature, arrondis au millier,
 * dans la forme de `VentilationPeriode` (base / retenu / écart). Nul sans enveloppe ou sans portefeuille ; `capex` / `opex` nuls si l'option est désactivée.
 */
export const ventilationBlocAnnuelle = (cadre: CadrePeriode, lignes: readonly LignePeriode[], portefeuille: string, ventile: boolean): VentilationPeriode | null => {
  const enveloppe = enveloppeDe(cadre, portefeuille)
  if (enveloppe === null) return null
  const x = cadre.exercice.portefeuilles.find((q) => q.portefeuille === portefeuille)
  const parts = x === undefined ? null : partsEnveloppe(x.enveloppe, x.enveloppeLignes)
  const capexBase = parts?.capex ?? enveloppe
  const siennes = lignes.filter((l) => l.portefeuille === portefeuille)
  const comptees = siennes.filter((l) => l.retenue || l.projetee)
  const total = montantRetenu(cadre, siennes) + montantProjete(cadre, siennes)
  const capex = somme(comptees.map((l) => capexCompte(cadre, l)))
  const sortie = (t: TroisMontants): { total: number; capex: number | null; opex: number | null } => ({ total: t.total, capex: ventile ? t.capex : null, opex: ventile ? t.opex : null })
  const b = arrondiCase(enveloppe, capexBase, enveloppe - capexBase)
  const r = arrondiCase(total, capex, total - capex)
  const reste = ligneReste(b.total, r.total, enveloppe - total)
  return {
    base: sortie(b),
    retenu: sortie(r),
    ecart: {
      etat: reste.etat, total: reste.montant,
      capex: ventile ? ligneReste(b.capex, r.capex, capexBase - capex) : null,
      opex: ventile ? ligneReste(b.opex, r.opex, enveloppe - capexBase - (total - capex)) : null,
    },
  }
}
