import {
  RepereSaisie, LIMITES_LOT_ECRITURE, OperationsLotEcriture, err, lotEcritureExpire, lotEcritureModifiable, ok, transitionLotPermise, typeDepuisId, volumeLotPermis,
  type LigneSimulation, type LotEcriture, type MoyenValidation, type OperationLotEcriture, type Objet, type ResultatLigne, type Result, type TypeObjet,
} from '@cadre/domaine'
import { ACTION_CREATION, creerObjet, lireVisible, verifierChampsCreation, type CasCreation } from '../chat/creation.ts'
import type { TraceSaisie } from '../chat/modification/trace.ts'
import { champsModifiablesPour, type modifierObjet } from '../commandes/modifier-objet.ts'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { validation, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import type { mettreAJourApplication } from '../commandes/referentiel.ts'
import type { DepotLots } from '../ports/depot-lots.ts'
import { autoriser } from '../securite/autoriser.ts'
import { permis } from '../requetes/notation-parc.ts'

/**
 * Lots d'écriture, V1 (LLD mcp-ecriture, epic UX-E14) : création et modification d'applications et d'initiatives, par id seulement.
 * Chaque opération passe par la **même commande** que l'application (droits, schéma, règles de cohérence, historique) ; ce module ne
 * touche jamais le dépôt d'objets autrement. Le reste des opérations du LLD (références externes, équipes, consommé, annulation) est refusé en simulation.
 */

/** Use cases de l'application, composés pour une identité et un dépôt donnés. */
export type CasLot = CasCreation & { modifierObjet: ReturnType<typeof modifierObjet>; mettreAJourApplication: ReturnType<typeof mettreAJourApplication> }
export type DepsLots = DepsEcriture & { lots: DepotLots; casTraces: (trace: TraceSaisie) => CasLot }

const TYPES_V1: readonly TypeObjet[] = ['application', 'initiative']
type Erreur = ErreurCommande

const refus = (rang: number, effet: LigneSimulation['effet'], code: string, extra: Partial<LigneSimulation> = {}): LigneSimulation =>
  ({ rang, effet, type: null, cible: null, champs: [], valeurs: [], statut: 'refuse', code, detail: null, empreinte: null, ...extra })

const introuvable = (id: string): Erreur => ({ code: 'objet_introuvable', id })

const texte = (v: unknown): string | null => (v === undefined || v === null ? null : (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 200))

const simulerCreation = (deps: DepsLots, rang: number, op: Extract<OperationLotEcriture, { op: 'creer' }>): LigneSimulation => {
  const effet = 'creation'
  const noms = Object.keys(op.champs)
  if (!TYPES_V1.includes(op.type)) return refus(rang, effet, 'type_hors_v1', { type: op.type })
  const action = ACTION_CREATION[op.type]
  if (action === null) return refus(rang, effet, 'type_non_creable', { type: op.type })
  if (!permis(utilisateurDe(deps), action)) return refus(rang, effet, 'non_autorise', { type: op.type })
  const faux = verifierChampsCreation(op.type, op.champs)
  if (faux !== undefined) return refus(rang, effet, 'valeur_invalide', { type: op.type, detail: faux.chemin })
  return { rang, effet, type: op.type, cible: null, champs: noms, valeurs: noms.map((champ) => ({ champ, avant: null, apres: texte(op.champs[champ]) })), statut: 'ok', code: null, detail: null, empreinte: null }
}

const simulerModification = async (deps: DepsLots, rang: number, op: Extract<OperationLotEcriture, { op: 'modifier' }>): Promise<LigneSimulation> => {
  const noms = Object.keys(op.champs)
  const effet = 'modification'
  if (!('id' in op.cible)) return refus(rang, effet, 'cible_hors_v1')
  const id = op.cible.id
  const type = typeDepuisId(id)
  if (type === null || !TYPES_V1.includes(type)) return refus(rang, effet, 'type_hors_v1')
  // Objet absent ou invisible : même réponse, jamais de fuite d'existence.
  const objet = await lireVisible(deps, id)
  if (objet === undefined || objet.type !== type) return refus(rang, effet, 'objet_introuvable', { type })
  if (noms.length === 0) return refus(rang, effet, 'aucun_champ', { type, cible: id })
  const autorises = new Set(champsModifiablesPour(objet, utilisateurDe(deps)))
  const interdit = noms.find((n) => !autorises.has(n))
  if (interdit !== undefined) return refus(rang, effet, 'champ_non_modifiable', { type, cible: id, detail: interdit })
  return { rang, effet, type, cible: id, champs: noms, valeurs: noms.map((champ) => ({ champ, avant: texte((objet as Record<string, unknown>)[champ]), apres: texte(op.champs[champ]) })), statut: 'ok', code: null, detail: null, empreinte: empreinteObjet(objet) }
}

/** Simule une opération : lit, contrôle, n'écrit rien. */
const simuler = async (deps: DepsLots, rang: number, op: OperationLotEcriture): Promise<LigneSimulation> => {
  if (op.op !== 'creer' && op.op !== 'modifier') return refus(rang, 'modification', 'operation_hors_v1')
  if (op.references !== undefined) return refus(rang, op.op === 'creer' ? 'creation' : 'modification', 'references_hors_v1')
  return op.op === 'creer' ? simulerCreation(deps, rang, op) : simulerModification(deps, rang, op)
}

const utilisateurDe = (deps: DepsLots) => {
  const u = deps.identite.utilisateur()
  if (u === undefined) throw new Error('identité absente')
  return u
}

const ouvert = (l: LotEcriture, maintenant: string): boolean => ['valide', 'en_cours', 'interrompu'].includes(l.statut) || ((l.statut === 'simule' || l.statut === 'en_attente_validation') && !lotEcritureExpire(l.statut, l.creeLe, maintenant))

/** Prépare un lot (ou complète un lot simulé) : simule chaque opération, sans rien écrire dans les objets. */
export const creerLot = (deps: DepsLots) => async (entree: { lot?: string | undefined; operations: unknown; client?: string | null | undefined; canal?: 'mcp' | 'chat' | undefined }): Promise<Result<LotEcriture, Erreur>> => {
  const acces = autoriser(deps, 'creerLot')
  if (!acces.ok) return acces
  const u = acces.valeur
  const lues = OperationsLotEcriture.safeParse(entree.operations)
  if (!lues.success) return err(validation(String(lues.error.issues[0]?.path.join('.') ?? 'operations'), 'operations_invalides'))
  const maintenant = deps.horloge.maintenant()
  let lot: LotEcriture | undefined
  if (entree.lot === undefined) {
    const existants = await deps.lots.lister(u.id)
    if (existants.filter((l) => ouvert(l, maintenant)).length >= LIMITES_LOT_ECRITURE.ouvertsParUtilisateur) return err(validation('lot', 'trop_de_lots_ouverts'))
    lot = { id: await deps.lots.prochainId(), proprietaire: u.id, canal: entree.canal ?? 'mcp', client: entree.client ?? null, statut: 'simule', creeLe: maintenant, modifieLe: maintenant, valideLe: null, moyenValidation: null, appliqueLe: null, operations: [], simulation: [], resultats: [] }
  } else {
    lot = await deps.lots.lire(u.id, entree.lot)
    if (lot === undefined) return err(introuvable(entree.lot))
    if (lotEcritureExpire(lot.statut, lot.creeLe, maintenant)) return err(validation('lot', 'lot_expire'))
    if (!lotEcritureModifiable(lot.statut)) return err(validation('lot', 'lot_non_modifiable'))
  }
  if (!volumeLotPermis(lot.operations.length, lues.data.length)) return err(validation('operations', 'lot_trop_gros'))
  const debut = lot.operations.length
  const lignes: LigneSimulation[] = []
  for (const [i, op] of lues.data.entries()) lignes.push(await simuler(deps, debut + i, op))
  const complet: LotEcriture = { ...lot, operations: [...lot.operations, ...lues.data], simulation: [...lot.simulation, ...lignes], modifieLe: maintenant }
  await deps.lots.ecrire(complet)
  return ok(complet)
}

const charge = async (deps: DepsLots, action: 'lireLot' | 'validerLot' | 'appliquerLot' | 'demanderValidationLot' | 'refuserLot', id: string): Promise<Result<{ lot: LotEcriture; utilisateur: string }, Erreur>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const lot = await deps.lots.lire(acces.valeur.id, id)
  return lot === undefined ? err(introuvable(id)) : ok({ lot, utilisateur: acces.valeur.id })
}

/** Passe un lot expiré à `expire` (écrit) et rend le lot à jour. */
const verifierExpiration = async (deps: DepsLots, lot: LotEcriture): Promise<LotEcriture> => {
  const maintenant = deps.horloge.maintenant()
  if (!lotEcritureExpire(lot.statut, lot.creeLe, maintenant)) return lot
  const expire = { ...lot, statut: 'expire' as const, modifieLe: maintenant }
  await deps.lots.ecrire(expire)
  return expire
}

export const lireLot = (deps: DepsLots) => async (id: string): Promise<Result<LotEcriture, Erreur>> => {
  const c = await charge(deps, 'lireLot', id)
  return c.ok ? ok(await verifierExpiration(deps, c.valeur.lot)) : c
}

export const listerLotsEcriture = (deps: DepsLots) => async (): Promise<Result<readonly LotEcriture[], Erreur>> => {
  const acces = autoriser(deps, 'listerLotsEcriture')
  if (!acces.ok) return acces
  const lots = await deps.lots.lister(acces.valeur.id)
  const maj: LotEcriture[] = []
  for (const l of lots) maj.push(await verifierExpiration(deps, l))
  return ok(maj.sort((a, b) => b.creeLe.localeCompare(a.creeLe)))
}

const passer = async (deps: DepsLots, lot: LotEcriture, vers: LotEcriture['statut'], plus: Partial<LotEcriture> = {}): Promise<Result<LotEcriture, Erreur>> => {
  if (!transitionLotPermise(lot.statut, vers)) return err(validation('statut', 'transition_interdite'))
  const suivant = { ...lot, ...plus, statut: vers, modifieLe: deps.horloge.maintenant() }
  await deps.lots.ecrire(suivant)
  return ok(suivant)
}

/** L'agent a fini de préparer ; le lot attend un humain (agent de nuit, validation dans Cadre). */
export const demanderValidation = (deps: DepsLots) => async (id: string): Promise<Result<LotEcriture, Erreur>> => {
  const c = await charge(deps, 'demanderValidationLot', id)
  if (!c.ok) return c
  const lot = await verifierExpiration(deps, c.valeur.lot)
  return lot.statut === 'simule' ? passer(deps, lot, 'en_attente_validation') : err(validation('statut', 'transition_interdite'))
}

/** Un humain valide le lot, par le moyen qu'il a utilisé : le code fige alors les opérations. Un lot sans ligne applicable ne se valide pas. */
export const validerLot = (deps: DepsLots) => async (entree: { id: string; moyen: MoyenValidation; /** Ce que l'humain a vu : refus (`lot_modifie`) si le lot a changé depuis. */ vu?: { modifieLe: string; operations: number } | undefined }): Promise<Result<LotEcriture, Erreur>> => {
  const c = await charge(deps, 'validerLot', entree.id)
  if (!c.ok) return c
  const lot = await verifierExpiration(deps, c.valeur.lot)
  if (lot.statut === 'expire') return err(validation('lot', 'lot_expire'))
  if (entree.vu !== undefined && (entree.vu.modifieLe !== lot.modifieLe || entree.vu.operations !== lot.operations.length)) return err(validation('lot', 'lot_modifie'))
  if (!lot.simulation.some((l) => l.statut === 'ok')) return err(validation('lot', 'rien_a_appliquer'))
  // Validation immédiate (client MCP) : le lot passe par « en attente » puis « validé », comme un lot de nuit validé plus tard.
  const attente = lot.statut === 'simule' ? await passer(deps, lot, 'en_attente_validation') : ok(lot)
  if (!attente.ok) return attente
  return passer(deps, attente.valeur, 'valide', { valideLe: deps.horloge.maintenant(), moyenValidation: entree.moyen })
}

export const refuserLot = (deps: DepsLots) => async (id: string): Promise<Result<LotEcriture, Erreur>> => {
  const c = await charge(deps, 'refuserLot', id)
  if (!c.ok) return c
  const lot = await verifierExpiration(deps, c.valeur.lot)
  return lot.statut === 'en_attente_validation' || lot.statut === 'simule' ? passer(deps, lot, 'refuse') : err(validation('statut', 'transition_interdite'))
}

const enCours = new Set<string>()

/**
 * Applique un lot validé, ligne par ligne, par les commandes de l'application sous le canal `mcp` (repère `LOT-n`). Une ligne en conflit
 * (objet modifié depuis la simulation) ou refusée par la commande est sautée et dite ; les autres sont écrites. Reprenable : les lignes déjà appliquées ne sont pas rejouées.
 */
export const appliquerLot = (deps: DepsLots) => async (id: string): Promise<Result<LotEcriture, Erreur>> => {
  const c = await charge(deps, 'appliquerLot', id)
  if (!c.ok) return c
  let lot = c.valeur.lot
  if (!lotAppliquable(lot)) return err(validation('statut', 'lot_non_valide'))
  const maintenant = deps.horloge.maintenant()
  const dejaAppliques = (await deps.lots.lister(c.valeur.utilisateur)).filter((l) => l.appliqueLe !== null && Date.parse(maintenant) - Date.parse(l.appliqueLe) < 3_600_000)
  if (dejaAppliques.length >= LIMITES_LOT_ECRITURE.appliquesParHeure) return err(validation('lot', 'trop_de_lots_appliques'))
  if (enCours.has(lot.id)) return err(validation('lot', 'deja_en_cours'))
  enCours.add(lot.id)
  try {
    // Relecture sous verrou : un appel concurrent a pu appliquer le lot depuis la première lecture.
    const frais = await deps.lots.lire(c.valeur.utilisateur, lot.id)
    if (frais === undefined || !lotAppliquable(frais)) return err(validation('statut', 'lot_non_valide'))
    lot = frais
    const demarre = await passer(deps, lot, 'en_cours')
    if (!demarre.ok) return demarre
    lot = demarre.valeur
    const cas = deps.casTraces({ saisie: RepereSaisie.parse(lot.id), canal: lot.canal === 'chat' ? 'assistant' : 'mcp', action: 'appliquerLot' })
    const faits = new Map<number, ResultatLigne>(lot.resultats.map((r) => [r.rang, r]))
    try {
      await appliquerLignes(deps, lot, cas, faits)
    } catch {
      // Panne en cours de route : le lot est « interrompu » avec ce qui est déjà écrit, et se reprend sans rejouer les lignes faites.
      await passer(deps, lot, 'interrompu', { resultats: [...faits.values()].sort((a, b) => a.rang - b.rang) })
      return err(validation('lot', 'lot_interrompu'))
    }
    const resultats = [...faits.values()].sort((a, b) => a.rang - b.rang)
    return await passer(deps, lot, statutFinal(lot, resultats), { resultats, appliqueLe: deps.horloge.maintenant() })
  } finally {
    enCours.delete(lot.id)
  }
}

const lotAppliquable = (lot: LotEcriture): boolean => lot.statut === 'valide' || lot.statut === 'interrompu'

const appliquerLignes = async (deps: DepsLots, lot: LotEcriture, cas: CasLot, faits: Map<number, ResultatLigne>): Promise<void> => {
  for (const ligne of lot.simulation) {
    if (ligne.statut !== 'ok' || faits.get(ligne.rang)?.statut === 'applique') continue
    const op = lot.operations[ligne.rang]
    if (op === undefined) continue
    faits.set(ligne.rang, await appliquerLigne(deps, cas, ligne, op))
    // Point de reprise à chaque paquet.
    if ((faits.size % LIMITES_LOT_ECRITURE.paquet) === 0) await deps.lots.ecrire({ ...lot, resultats: [...faits.values()], modifieLe: deps.horloge.maintenant() })
  }
}

const statutFinal = (lot: LotEcriture, resultats: readonly ResultatLigne[]): 'applique' | 'applique_partiel' => {
  const tout = resultats.every((r) => r.statut === 'applique') && resultats.length === lot.simulation.filter((l) => l.statut === 'ok').length
  return tout && !lot.simulation.some((l) => l.statut === 'refuse') ? 'applique' : 'applique_partiel'
}

const appliquerLigne = async (deps: DepsLots, cas: CasLot, ligne: LigneSimulation, op: OperationLotEcriture): Promise<ResultatLigne> => {
  const rang = ligne.rang
  const echec = (statut: 'refuse' | 'conflit' | 'erreur', code: string, id: string | null = null): ResultatLigne => ({ rang, statut, id, code })
  const code = (e: Erreur): string => ('detail' in e && typeof e.detail === 'string' ? e.detail : e.code)
  if (op.op === 'creer') {
    const r = await creerObjet(cas, op.type, op.champs)
    return r.ok ? { rang, statut: 'applique', id: r.valeur.id, code: null } : echec('refuse', code(r.erreur))
  }
  if (op.op !== 'modifier' || !('id' in op.cible)) return echec('erreur', 'operation_hors_v1')
  const id = op.cible.id
  const actuel = await lireVisible(deps, id)
  if (actuel === undefined) return echec('refuse', 'objet_introuvable', id)
  if (ligne.empreinte !== null && ligne.empreinte !== empreinteObjet(actuel as Objet)) return echec('conflit', 'conflit_modification', id)
  const r = actuel.type === 'application'
    ? await cas.mettreAJourApplication({ ...op.champs, id: actuel.id })
    : await cas.modifierObjet({ id: actuel.id, champs: op.champs, empreinte: ligne.empreinte ?? undefined })
  return r.ok ? { rang, statut: 'applique', id, code: null } : echec('refuse', code(r.erreur), id)
}
