import {
  AccompagnementPct, ChargeJh, CodeParametre, Confiance, DevParTrimestre, err, IniId, LotIniId, ok, placementsModifiables, SquadScenario, TailleMacro,
  type Initiative, type Result, type Scenario, type ScnId,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerCapacite } from '../extensions.ts'
import type { Action } from '../securite/permissions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { charger, ecrireObjet, enEcriture, enregistrer, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'

// Extension Capacité (L5-E01-F01 et F02) : saisie des tailles, charges, confiance et % d'accompagnement, engagements de squads d'un
// scénario. Rien ne bloque une saisie sur le fond : les écarts sont des alertes de lecture. Seuls le format et le rôle sont contrôlés.

const FINALS = ['cloturee', 'abandonnee']

const Charge = {
  taille: TailleMacro.nullable().optional(),
  chargeJh: ChargeJh.nullable().optional(),
  confiance: Confiance.nullable().optional(),
  /** Développeurs par trimestre (UX-E03-F06) : pilote la charge et le coût quand il est renseigné. */
  devParTrimestre: DevParTrimestre.nullable().optional(),
} as const
const EntreeInitiative = z.strictObject({ id: IniId, ...Charge, accompagnementPct: AccompagnementPct.nullable().optional() })
const EntreeLot = z.strictObject({ lot: LotIniId, ...Charge })
export type EntreeChargeInitiative = z.input<typeof EntreeInitiative>
export type EntreeChargeLot = z.input<typeof EntreeLot>

/** Garde commune : extension active, rôle de la matrice, rôle sur l'initiative (architecte, ou porteur de la sienne), initiative non finale. */
const modifierInitiative = (
  deps: DepsEcriture, action: Action, id: IniId, transformer: (i: Initiative) => Result<Initiative, ErreurCommande>,
): Promise<Result<Initiative, ErreurCommande>> | Result<never, ErreurCommande> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const active = exigerCapacite(deps)
  if (!active.ok) return active
  const utilisateur = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'initiative')
    if (!lue.ok) return lue
    if (!roleSurObjet(lue.valeur, utilisateur)) {
      deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', objet: id })
      return err({ code: 'non_autorise', usecase: action })
    }
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    const modifiee = transformer(lue.valeur)
    if (!modifiee.ok) return modifiee
    const prepare = await preparer(deps, modifiee.valeur, utilisateur.id)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id)
    return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
  })
}

const posees = <T extends Record<string, unknown>>(entree: T): { [K in keyof T]?: Exclude<T[K], undefined> } =>
  Object.fromEntries(Object.entries(entree).filter(([, v]) => v !== undefined)) as { [K in keyof T]?: Exclude<T[K], undefined> }

/**
 * Renseigne taille, charge directe, confiance et % d'accompagnement d'une initiative. Un champ absent ne change pas ; `null` l'efface.
 * Une charge directe l'emporte sur la taille ; aucune cohérence n'est imposée (rien ne bloque une saisie).
 */
export const definirChargeInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeChargeInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeInitiative.safeParse(entree)
    const id = lu.success ? lu.data.id : (entree.id as IniId)
    return modifierInitiative(deps, 'definirChargeInitiative', id, (i) => {
      if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
      const { taille, chargeJh, confiance, accompagnementPct, devParTrimestre } = lu.data
      return ok({ ...i, ...posees({ taille, chargeJh, confiance, accompagnementPct, devParTrimestre }) })
    })
  }

/** Renseigne taille, charge directe et confiance d'un lot (RG-CAP-06 : un lot sans taille est non chiffré, jamais refusé). */
export const definirChargeLot =
  (deps: DepsEcriture) =>
  async (entree: EntreeChargeLot): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeLot.safeParse(entree)
    const lot = lu.success ? lu.data.lot : String(entree.lot)
    const ini = IniId.safeParse(lot.slice(0, Math.max(0, lot.lastIndexOf('-L'))))
    return modifierInitiative(deps, 'definirChargeLot', (ini.success ? ini.data : lot) as IniId, (i) => {
      if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
      const { lot: cle, ...champs } = lu.data
      return i.lots.some((l) => l.id === cle) ? ok({ ...i, lots: i.lots.map((l) => (l.id === cle ? { ...l, ...posees(champs) } : l)) }) : err({ code: 'objet_introuvable', id: cle })
    })
  }

// --- Squads d'un scénario ---

const modifierSquads = (
  deps: DepsEcriture, action: 'ajouterSquadScenario' | 'retirerSquadScenario', id: string, transformer: (s: Scenario) => Result<Scenario['squads'], ErreurCommande>,
): Promise<Result<Scenario, ErreurCommande>> | Result<never, ErreurCommande> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const active = exigerCapacite(deps)
  if (!active.ok) return active
  return enEcriture(async () => {
    const lu = await charger(deps.depot, id, 'scenario')
    if (!lu.ok) return lu
    // Comme les placements : l'élu et l'archive ne se modifient pas (RG-SCN-02), on duplique.
    if (!placementsModifiables(lu.valeur.statut)) return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
    const squads = transformer(lu.valeur)
    if (!squads.ok) return squads
    const ecrit = await enregistrer(deps, { ...lu.valeur, squads: squads.valeur }, acces.valeur.id)
    return ecrit.ok ? ok(ecrit.valeur as Scenario) : ecrit
  })
}

export type EntreeAjouterSquad = { id: ScnId; squad: z.input<typeof SquadScenario> }

/**
 * Ajoute (ou remplace, à code égal) un engagement de squad dans un scénario. Rien n'est refusé sur le fond : engagement plus court
 * que le minimum (coûté sur 12 mois quand même), emprunt sans décision d'arbitrage, portefeuille prêteur inconnu sont des alertes de
 * lecture. Un scénario non élu : la squad est « proposée » ; elle devient un engagement quand le scénario est élu (RG-CAP-04).
 */
export const ajouterSquadScenario =
  (deps: DepsEcriture) =>
  async (entree: EntreeAjouterSquad): Promise<Result<Scenario, ErreurCommande>> => {
    const lu = SquadScenario.safeParse(entree.squad)
    const garde = modifierSquads(deps, 'ajouterSquadScenario', entree.id, (s) => {
      if (!lu.success) return err(validation(`squad.${lu.error.issues[0]?.path.join('.') ?? ''}`, 'valeur_invalide'))
      const sans = s.squads.filter((q) => q.code !== lu.data.code)
      return ok([...sans, lu.data].toSorted((a, b) => {
        if (a.debut < b.debut) return -1
        if (a.debut > b.debut) return 1
        if (a.code < b.code) return -1
        if (a.code > b.code) return 1
        return 0
      }))
    })
    return garde
  }

export type EntreeRetirerSquad = { id: ScnId; code: string }

/** Retire un engagement de squad (par code) d'un scénario. Un code absent n'est pas une erreur : rien ne change. */
export const retirerSquadScenario =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetirerSquad): Promise<Result<Scenario, ErreurCommande>> =>
    modifierSquads(deps, 'retirerSquadScenario', entree.id, (s) => ok(s.squads.filter((q) => q.code !== entree.code)))

// --- Surcharge transverse d'une initiative (F06, RG-TRV-04) ---

const EntreeSurcharge = z.strictObject({
  id: IniId,
  equipe: CodeParametre,
  pourcentage: z.number().min(0).max(1000).nullable().optional(),
  jours: z.number().min(0).max(100_000).nullable().optional(),
  justification: z.string().trim().max(300).optional(),
})
export type EntreeSurchargeTransverse = z.input<typeof EntreeSurcharge>

/**
 * Surcharge, pour une initiative, la valeur d'une équipe transverse : pourcentage de la charge (mode pourcentage) ou jours de construction
 * (mode forfait). La justification courte est attendue : sans elle, la surcharge est enregistrée et une alerte est levée à la lecture
 * (rien ne bloque une saisie). Une nouvelle valeur remplace la précédente de la même équipe.
 */
export const definirSurchargeTransverse =
  (deps: DepsEcriture) =>
  async (entree: EntreeSurchargeTransverse): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeSurcharge.safeParse(entree)
    return modifierInitiative(deps, 'definirSurchargeTransverse', (lu.success ? lu.data.id : entree.id) as IniId, (i) => {
      if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
      const s = { equipe: lu.data.equipe, pourcentage: lu.data.pourcentage ?? null, jours: lu.data.jours ?? null, justification: lu.data.justification ?? '' }
      return ok({ ...i, chargeTransverse: [...i.chargeTransverse.filter((x) => x.equipe !== s.equipe), s] })
    })
  }

/** Retire la surcharge d'une équipe : l'initiative retrouve les valeurs de sa complexité. Une équipe sans surcharge n'est pas une erreur. */
export const retirerSurchargeTransverse =
  (deps: DepsEcriture) =>
  async (entree: { id: string; equipe: string }): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = z.strictObject({ id: IniId, equipe: CodeParametre }).safeParse(entree)
    return modifierInitiative(deps, 'retirerSurchargeTransverse', (lu.success ? lu.data.id : entree.id) as IniId, (i) =>
      lu.success ? ok({ ...i, chargeTransverse: i.chargeTransverse.filter((x) => x.equipe !== lu.data.equipe) }) : err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide')))
  }
