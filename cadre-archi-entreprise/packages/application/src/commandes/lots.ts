import {
  calendrierDepuisLots, ChargeJh, MontantEuros, DureeTrimestres, EquipeLot, err, idLotSuivant, LienLot, LotIniId, ok, statutInitialLot, suppressionLotPermise, Trimestre, typeDepuisId, verifierTransitionLot,
  type IniId, type Initiative, type LotInitiative, type NoteModification, type ObjetId, type Result, type SousEnveloppe, type StatutLot,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, ecrireObjet, enEcriture, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { verifierEquipeDeclaree } from './equipes.ts'
import { etendueSousBorne, verifierDureeLot } from '../requetes/planning.ts'
import { exigerCapacite } from '../extensions.ts'

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']

export const initiativeDuLot = (id: LotIniId): IniId => id.slice(0, id.lastIndexOf('-L')) as IniId

/**
 * Garde commune des commandes de lots : rôle de la matrice, puis rôle sur l'initiative (architecte, ou porteur de ses initiatives en
 * état modifiable), initiative non finale ; le tout exclusif (verrou d'écriture), `transformer` rend l'initiative modifiée.
 */
const modifierLots = async (
  deps: DepsEcriture,
  action: Action,
  id: IniId,
  transformer: (initiative: Initiative) => Promise<Result<Initiative, ErreurCommande>> | Result<Initiative, ErreurCommande>,
): Promise<Result<Initiative, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const utilisateur = acces.valeur
  const garde = (i: Initiative): Result<null, ErreurCommande> => {
    if (roleSurObjet(i, utilisateur)) return ok(null)
    deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', objet: id })
    return err({ code: 'non_autorise', usecase: action })
  }
  return enEcriture(() => modifierLotsSousVerrou(deps, utilisateur, id, transformer, { garde }))
}

/**
 * Modifie les lots d'une initiative **sous le verrou d'écriture déjà tenu** par l'appelant (l'import, la collecte) : initiative non finale,
 * taille jamais sous la somme des lots, cibles des liens vérifiées. `garde` (le rôle sur l'initiative) passe
 * avant tout ; `note` trace l'écriture (action de l'import).
 */
export const modifierLotsSousVerrou = async (
  deps: DepsEcriture,
  utilisateur: Utilisateur,
  id: IniId,
  transformer: (initiative: Initiative) => Promise<Result<Initiative, ErreurCommande>> | Result<Initiative, ErreurCommande>,
  options: { garde?: (initiative: Initiative) => Result<null, ErreurCommande>; note?: NoteModification | undefined } = {},
): Promise<Result<Initiative, ErreurCommande>> => {
  const lue = await charger(deps.depot, id, 'initiative')
  if (!lue.ok) return lue
  const garde = options.garde?.(lue.valeur) ?? ok(null)
  if (!garde.ok) return garde
  const final = refuserSiFinal(lue.valeur, FINALS)
  if (!final.ok) return final
  const modifiee = await transformer(lue.valeur)
  if (!modifiee.ok) return modifiee
  // RG-LOT-02/03 : la période est l'étendue des lots (un lot avant le démarrage l'avance, dans la même écriture), sous la borne.
  const lotsChanges = JSON.stringify(lue.valeur.lots) !== JSON.stringify(modifiee.valeur.lots)
  // Le premier lot d'une initiative sans lot reprend sa durée (le lot implicite devient L1, RG-LOT-01) quand il n'en porte pas.
  const [premier] = modifiee.valeur.lots
  const reprend = lue.valeur.lots.length === 0 && modifiee.valeur.lots.length === 1 && premier?.dureeTrimestres === null && lue.valeur.dureeTrimestres !== null
  const apresLots: Initiative = reprend && premier !== undefined ? { ...modifiee.valeur, lots: [{ ...premier, dureeTrimestres: lue.valeur.dureeTrimestres }] } : modifiee.valeur
  const etendu = await etendueSousBorne(deps, lue.valeur, apresLots, lotsChanges ? calendrierDepuisLots(apresLots) : null)
  if (!etendu.ok) return etendu
  const candidat = etendu.valeur
  const prepare = await preparer(deps, candidat, utilisateur.id)
  if (!prepare.ok) return prepare
  const verifies = await verifierCibles(deps, lue.valeur, prepare.valeur as Initiative)
  if (!verifies.ok) return verifies
  const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id, options.note)
  if (!ecrit.ok) return ecrit
  return ok(ecrit.valeur as Initiative)
}

/**
 * Les cibles des liens **nouveaux ou modifiés** existent (application, initiative, lot) : une cible inconnue est refusée à l'écriture.
 * Un lien ancien dont la cible a disparu depuis n'empêche rien (il sera signalé orphelin, L4-E02) : rien ne bloque une saisie.
 */
const verifierCibles = async (deps: DepsEcriture, avant: Initiative, initiative: Initiative): Promise<Result<null, ErreurCommande>> => {
  for (const lot of initiative.lots) {
    const anciens = new Set((avant.lots.find((l) => l.id === lot.id)?.liens ?? []).map((l) => JSON.stringify(l)))
    for (const lien of lot.liens) {
      if (anciens.has(JSON.stringify(lien))) continue
      const cible: string = lien.cible
      const existe = LotIniId.safeParse(cible).success
        ? initiative.lots.some((l) => l.id === cible) || (await deps.index.lireLot(LotIniId.parse(cible))) !== undefined
        : typeDepuisId(cible) !== null && (await deps.depot.lire(cible as ObjetId)).ok
      if (!existe) return err({ code: 'objet_introuvable', id: cible })
    }
  }
  return ok(null)
}

/** Budget d'un lot saisi en un montant (RG-BUD-01) : une ligne `capex, interne` rattachée au lot, qui remplace ses lignes d'avant ; nul ou zéro : le lot n'a plus de ligne. */
export const avecBudgetDeLot = (sous: readonly SousEnveloppe[], lot: LotIniId, montant: number | null): SousEnveloppe[] => [
  ...sous.filter((s) => s.lot !== lot),
  ...(montant === null || montant === 0 ? [] : [{ libelle: null, montant, nature: 'capex' as const, source: 'interne' as const, lot }]),
]

const lotEntree = LienLot.array().max(50)

export type DatesEntree = { readonly demarrage?: string | null | undefined; readonly equipe?: string | null | undefined; readonly chargeJh?: number | null | undefined }
export type DatesLues = { demarrage?: Trimestre | null; equipe?: string | null; chargeJh?: number | null }

/** Une chaîne vide ou blanche vaut « aucune valeur » (`null`) avant validation. */
const videSiBlanc = (v: string | null | undefined): string | null | undefined => (typeof v === 'string' && v.trim() === '' ? null : v)

/** UX-E12-F02 : `demarrage` (trimestre) et `equipe` (60 caractères au plus) d'une saisie de lot ; un champ absent reste absent. */
export const lireDates = (entree: DatesEntree): Result<DatesLues, ErreurCommande> => {
  const lues: DatesLues = {}
  if (entree.demarrage !== undefined) {
    const d = Trimestre.nullable().safeParse(videSiBlanc(entree.demarrage))
    if (!d.success) return err(validation('demarrage', 'valeur_invalide'))
    lues.demarrage = d.data
  }
  if (entree.equipe !== undefined) {
    const e = EquipeLot.nullable().safeParse(videSiBlanc(entree.equipe))
    if (!e.success) return err(validation('equipe', 'valeur_invalide'))
    lues.equipe = e.data
  }
  if (entree.chargeJh !== undefined) {
    const c = ChargeJh.nullable().safeParse(entree.chargeJh)
    if (!c.success) return err(validation('chargeJh', 'valeur_invalide'))
    lues.chargeJh = c.data
  }
  return ok(lues)
}

/**
 * L'équipe d'un lot est une équipe **déclarée et active** (`equipe_inconnue` sinon : un texte libre n'est plus écrit) ; les jours estimés
 * (`chargeJh`) sont ceux de l'extension Capacité.
 */
export const verifierSaisieLot = async (deps: DepsEcriture, dates: DatesLues): Promise<Result<null, ErreurCommande>> => {
  if (dates.equipe !== undefined && dates.equipe !== null) {
    const declaree = await verifierEquipeDeclaree(deps, dates.equipe)
    if (!declaree.ok) return declaree
  }
  if (dates.chargeJh !== undefined && dates.chargeJh !== null) {
    const actif = exigerCapacite(deps)
    if (!actif.ok) return actif
  }
  return ok(null)
}

/** Saisie d'un lot nouveau : le statut n'est fourni que par l'import (reprise d'un projet en cours) ; sinon il vient de l'initiative. */
export type SaisieLot = { titre: string; livrables?: string | null | undefined; liens?: readonly LienLot[] | undefined; statut?: StatutLot | undefined }

/**
 * Ajoute un lot à une initiative **sous le verrou d'écriture déjà tenu** par l'appelant (l'import, qui valide plusieurs objets d'un
 * coup) : mêmes règles que `ajouterLot` (ID outillé, cibles de liens vérifiées, initiative non finale), sans contrôle de rôle
 * propre (l'appelant l'a fait). Rend l'initiative écrite et l'ID attribué.
 */
export const ajouterLotSousVerrou = async (
  deps: DepsEcriture, utilisateur: Utilisateur, id: IniId, saisie: SaisieLot, note?: NoteModification,
): Promise<Result<{ initiative: Initiative; lot: LotIniId }, ErreurCommande>> => {
  let attribue: LotIniId | undefined
  const ecrit = await modifierLotsSousVerrou(deps, utilisateur, id, (i) => {
    const lot: LotInitiative = {
      id: idLotSuivant(i), titre: saisie.titre, statut: saisie.statut ?? statutInitialLot(i), livrables: saisie.livrables ?? null, dureeTrimestres: null, liens: [...(saisie.liens ?? [])], taille: null, chargeJh: null, confiance: null, livreLe: null, demarrage: null, equipe: null, budget: null,
    }
    attribue = lot.id
    return ok({ ...i, lots: [...i.lots, lot], compteurLots: i.compteurLots + 1 })
  }, { note })
  if (!ecrit.ok || attribue === undefined) return ecrit.ok ? err(validation('lot', 'lot_inconnu')) : ecrit
  return ok({ initiative: ecrit.valeur, lot: attribue })
}

export type EntreeAjouterLot = { initiative: IniId; titre: string; livrables?: string | null | undefined; dureeTrimestres?: number | null | undefined; liens?: readonly unknown[] | undefined; demarrage?: string | null | undefined; equipe?: string | null | undefined; chargeJh?: number | null | undefined; budget?: number | null | undefined }

/**
 * Ajoute un lot : l'ID `<initiative>-L<n>` vient du compteur de l'initiative (jamais réutilisé). Le premier lot transforme le lot
 * implicite en L1 et en reprend l'état d'exécution (RG-LOT-01, RG-LOT-02).
 */
export const ajouterLot =
  (deps: DepsEcriture) =>
  async (entree: EntreeAjouterLot): Promise<Result<Initiative, ErreurCommande>> => {
    const liens = lotEntree.safeParse(entree.liens ?? [])
    if (!liens.success) return err(validation('liens', 'invalide'))
    const duree = DureeTrimestres.nullable().safeParse(entree.dureeTrimestres ?? null)
    if (!duree.success) return err(validation('dureeTrimestres', 'valeur_invalide'))
    const borne = await verifierDureeLot(deps, duree.data)
    if (!borne.ok) return borne
    const budget = MontantEuros.nullable().safeParse(entree.budget ?? null)
    if (!budget.success) return err(validation('budget', 'valeur_invalide'))
    const dates = lireDates(entree)
    if (!dates.ok) return dates
    const verifiee = await verifierSaisieLot(deps, dates.valeur)
    if (!verifiee.ok) return verifiee
    return modifierLots(deps, 'ajouterLot', entree.initiative, (i) => {
      // Le premier lot reprend la taille de l'initiative (elle ne change donc pas tant que l'on n'en ajoute pas d'autre).
      const dureeLot = duree.data ?? (i.lots.length === 0 ? i.dureeTrimestres : null)
      const lot = { id: idLotSuivant(i), titre: entree.titre, statut: statutInitialLot(i), livrables: entree.livrables ?? null, dureeTrimestres: dureeLot, liens: liens.data, demarrage: dates.valeur.demarrage ?? null, equipe: dates.valeur.equipe ?? null, chargeJh: dates.valeur.chargeJh ?? null, budget: null }
      return ok({ ...i, lots: [...i.lots, lot], compteurLots: i.compteurLots + 1, sousEnveloppes: avecBudgetDeLot(i.sousEnveloppes, lot.id, budget.data) } as Initiative)
    })
  }

export type EntreeModifierLot = { lot: LotIniId; titre?: string | undefined; livrables?: string | null | undefined; dureeTrimestres?: number | null | undefined; liens?: readonly unknown[] | undefined; demarrage?: string | null | undefined; equipe?: string | null | undefined; chargeJh?: number | null | undefined; budget?: number | null | undefined }

/** Modifie titre, livrables, taille, liens, démarrage et équipe d'un lot (un champ absent reste inchangé ; `null` ou blanc efface démarrage et équipe). Le statut passe par `changerStatutLot`. */
export const modifierLot =
  (deps: DepsEcriture) =>
  async (entree: EntreeModifierLot): Promise<Result<Initiative, ErreurCommande>> => {
    if (!LotIniId.safeParse(entree.lot).success) return err(validation('lot', 'id_invalide'))
    if (entree.titre === undefined && entree.livrables === undefined && entree.dureeTrimestres === undefined && entree.liens === undefined && entree.demarrage === undefined && entree.equipe === undefined && entree.chargeJh === undefined && entree.budget === undefined) return err(validation('', 'aucun_champ'))
    const budget = MontantEuros.nullable().safeParse(entree.budget ?? null)
    if (!budget.success) return err(validation('budget', 'valeur_invalide'))
    const duree = DureeTrimestres.nullable().safeParse(entree.dureeTrimestres ?? null)
    if (!duree.success) return err(validation('dureeTrimestres', 'valeur_invalide'))
    const borne = await verifierDureeLot(deps, entree.dureeTrimestres === undefined ? null : duree.data)
    if (!borne.ok) return borne
    const dates = lireDates(entree)
    if (!dates.ok) return dates
    const verifiee = await verifierSaisieLot(deps, dates.valeur)
    if (!verifiee.ok) return verifiee
    let liens: LienLot[] | undefined
    if (entree.liens !== undefined) {
      const l = lotEntree.safeParse(entree.liens)
      if (!l.success) return err(validation('liens', 'invalide'))
      liens = l.data
    }
    return modifierLots(deps, 'modifierLot', initiativeDuLot(entree.lot), (i) => {
      const lot = i.lots.find((l) => l.id === entree.lot)
      if (lot === undefined) return err({ code: 'objet_introuvable', id: entree.lot })
      const modifie: LotInitiative = {
        ...lot,
        ...(entree.titre === undefined ? {} : { titre: entree.titre }),
        ...(entree.livrables === undefined ? {} : { livrables: entree.livrables }),
        ...(entree.dureeTrimestres === undefined ? {} : { dureeTrimestres: duree.data }),
        ...(liens === undefined ? {} : { liens }),
        ...(entree.budget === undefined ? {} : { budget: null }),
        ...dates.valeur,
      }
      return ok({ ...i, lots: i.lots.map((l) => (l.id === lot.id ? modifie : l)), ...(entree.budget === undefined ? {} : { sousEnveloppes: avecBudgetDeLot(i.sousEnveloppes, lot.id, budget.data) }) })
    })
  }

export type EntreeChangerStatutLot = { lot: LotIniId; vers: StatutLot }

/** Fait avancer le lot dans son cycle de vie ; une transition hors cycle est refusée. L'alerte RG-LOT-03 est calculée à la lecture. */
export const changerStatutLot =
  (deps: DepsEcriture) =>
  async (entree: EntreeChangerStatutLot): Promise<Result<Initiative, ErreurCommande>> => {
    if (!LotIniId.safeParse(entree.lot).success) return err(validation('lot', 'id_invalide'))
    return modifierLots(deps, 'changerStatutLot', initiativeDuLot(entree.lot), (i) => {
      const lot = i.lots.find((l) => l.id === entree.lot)
      if (lot === undefined) return err({ code: 'objet_introuvable', id: entree.lot })
      const transition = verifierTransitionLot(lot, entree.vers)
      if (!transition.ok) return transition
      return ok({ ...i, lots: i.lots.map((l) => (l.id === lot.id ? { ...l, statut: transition.valeur } : l)) })
    })
  }

export type EntreeSupprimerLot = { lot: LotIniId }

/** Supprime un lot `a_planifier` ou `abandonne` ; le compteur est conservé : son ID n'est jamais réutilisé. */
export const supprimerLot =
  (deps: DepsEcriture) =>
  async (entree: EntreeSupprimerLot): Promise<Result<Initiative, ErreurCommande>> => {
    if (!LotIniId.safeParse(entree.lot).success) return err(validation('lot', 'id_invalide'))
    return modifierLots(deps, 'supprimerLot', initiativeDuLot(entree.lot), (i) => {
      const lot = i.lots.find((l) => l.id === entree.lot)
      if (lot === undefined) return err({ code: 'objet_introuvable', id: entree.lot })
      if (!suppressionLotPermise(lot)) return err({ code: 'etat_incompatible', id: lot.id, statut: lot.statut })
      // UX-E16 (LLD mises en production § 2.2) : un lot cité par une release ne se supprime pas.
      if (i.releases.some((r) => r.lot === lot.id)) return err(validation('lot', 'lot_cite_par_release'))
      return ok({ ...i, lots: i.lots.filter((l) => l.id !== lot.id) })
    })
  }
