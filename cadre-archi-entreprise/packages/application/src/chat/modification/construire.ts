import {
  champSaisie, Proposition, STATUTS_LOT,
  type ChangementNormalise, type Initiative, type LigneSaisie, type Objet, type PrealableSaisie, type RaisonEcartSource, type Result, type SignalSaisie, type SourceSaisie, type ValeurSaisie,
} from '@cadre/domaine'
import { empreinteObjet } from '../../commandes/empreinte.ts'
import { statutsAtteignablesPour } from '../../commandes/changer-statut.ts'
import { budgetActif } from '../../extensions.ts'
import { tousVisibles } from '../../requetes/commun.ts'
import { noteDeChoix, noteDeNormalisation, resoudreValeur } from '../correspondance.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { lireParametre, visibiliteModele } from '../modele/decrire-modele.ts'
import type { ContexteOutilChat, SortieOutilChat } from '../outils-chat.ts'
import { questionCorrespondance } from '../question-correspondance.ts'
import { alertesSaisie } from './alertes.ts'
import { obstacleSaisie } from './gardes.ts'
import { candidatsCodes, candidatsParametre, normaliserValeur, type Normalisee, type RefusValeur } from './normaliser.ts'
import { estInchange, lignesSaisie, planifierSaisie, type CibleChargee } from './planifier.ts'

/**
 * Cœur commun de `proposer_modification` (L1, L2) et de `remplir_depuis_source` (UX-E13-L3) : normalisation des valeurs, correspondance, gardes,
 * lignes « avant → après », alertes et proposition. Deux modes :
 * - **strict** (consigne de l'utilisateur) : la première valeur refusée refuse la proposition, avec son code, rendu au modèle ;
 * - **tolérant** (source) : une valeur refusée est **écartée** avec sa raison et la proposition garde les autres ; seule une valeur inconnue d'une liste
 *   arrête le tour (la question de correspondance, L2).
 */

/** Une cible chargée : l'objet visé (la ligne d'un lot) et l'objet du référentiel qui le porte (l'initiative, pour un lot). */
export type Chargee = { cible: CibleChargee; objet: Objet }

export const erreur = (e: { code: string } & Record<string, unknown>): SortieOutilChat => ({ contenu: JSON.stringify({ ok: false, erreur: e }), erreur: true })

const plusMinutes = (instant: string, minutes: number): string => new Date(Date.parse(instant) + minutes * 60_000).toISOString()

/** Un refus de normalisation, rendu au modèle : le code, le champ, et les codes proches ou la question à poser. */
export const refus = (champ: string, r: RefusValeur): SortieOutilChat =>
  erreur(r.code === 'valeur_inconnue' ? { code: r.code, champ, proches: r.proches } : r.code === 'precision_requise' ? { code: r.code, champ, ambiguite: r.ambiguite, choix: r.choix } : { code: r.code, champ })

export type Ecart = { readonly champ: string; readonly raison: RaisonEcartSource }
/** Une ambiguïté connue que le code ne tranche pas : l'utilisateur répond. */
export type APreciser = Extract<RefusValeur, { code: 'precision_requise' }> & { readonly champ: string }

export type EntreeConstruction = {
  readonly ctx: ContexteOutilChat
  readonly chargee: Chargee
  /** L'identifiant dit par le modèle (`INI-001`, `INI-001-L1`). */
  readonly id: string
  readonly changements: readonly { readonly champ: string; readonly valeur: ValeurSaisie }[]
  readonly mode?: 'ajouter' | 'remplacer' | undefined
  readonly tolerant: boolean
  /** Notes de ligne posées par l'appelant (« précisé par vous ») : elles l'emportent sur la note de lecture du champ. */
  readonly notesImposees?: ReadonlyMap<string, SignalSaisie> | undefined
}

export type Construite = {
  readonly utiles: readonly ChangementNormalise[]
  readonly lignes: readonly LigneSaisie[]
  readonly alertes: readonly SignalSaisie[]
  readonly infos: readonly SignalSaisie[]
  readonly prealables: readonly PrealableSaisie[]
  /** Mode tolérant : ce qui n'est pas retenu, avec sa raison (valeur illisible, à préciser, déjà à cette valeur, champ refusé à l'utilisateur). */
  readonly ecartees: readonly Ecart[]
  readonly aPreciser: readonly APreciser[]
}

export type Construction = { readonly sortie: SortieOutilChat } | { readonly construite: Construite }

/** Raison d'écart d'une valeur refusée par la normalisation (mode tolérant). */
const raisonDeRefus = (r: RefusValeur): RaisonEcartSource => (r.code === 'precision_requise' ? 'a_preciser' : 'valeur_illisible')

/**
 * Valeurs d'une liste de codes (natures) : chacune est rapprochée ou résolue par la correspondance retenue ; une valeur inconnue sans réponse ouvre
 * la question (liste fixe), une valeur que l'utilisateur a refusée est laissée de côté. Mode tolérant seulement.
 */
const elementsDeListe = async (
  e: EntreeConstruction, champ: NonNullable<ReturnType<typeof champSaisie>>, valeurs: readonly string[], options: Parameters<typeof normaliserValeur>[2], infos: SignalSaisie[],
): Promise<{ readonly codes: readonly string[] } | { readonly sortie: SortieOutilChat } | { readonly refus: RefusValeur }> => {
  const { conversation } = e.ctx
  const { cible } = e.chargee
  const codes: string[] = []
  for (const brut of valeurs) {
    const n = normaliserValeur(champ, [brut], options)
    if (n.ok) {
      if (Array.isArray(n.valeur.valeur)) codes.push(...n.valeur.valeur.map(String))
      continue
    }
    if (n.erreur.code !== 'valeur_inconnue') return { refus: n.erreur }
    const resolu = resoudreValeur(conversation, { type: cible.type, champ: champ.champ, brut })
    if (resolu === 'refusee') {
      infos.push({ code: 'valeur_ecartee', parametres: { champ: champ.champ, brut: brut.trim().slice(0, 200) } })
      continue
    }
    if (resolu === undefined) {
      const candidats = candidatsCodes(champ.champ, champ.valeurs ?? [])
      return { sortie: await questionCorrespondance(e.ctx, { type: cible.type, champ: champ.champ, brut, famille: 'fixe', parametre: null, objet: { type: cible.type, id: e.id, titre: (cible.lot?.titre ?? cible.objet.titre).slice(0, 500) }, candidats }) }
    }
    codes.push(resolu.code)
  }
  return { codes }
}

type Etat = {
  readonly vus: Set<string>
  readonly changements: ChangementNormalise[]
  readonly infos: SignalSaisie[]
  readonly prealablesDe: Map<string, PrealableSaisie>
  readonly prealables: PrealableSaisie[]
  readonly notes: Map<string, SignalSaisie>
  readonly ecartees: Ecart[]
  readonly aPreciser: APreciser[]
  ecartes: number
}

type OptionsNormalisation = Parameters<typeof normaliserValeur>[2]
type ChampCatalogue = NonNullable<ReturnType<typeof champSaisie>>
type Arret = { readonly sortie: SortieOutilChat }

const ecarter = (etat: Etat, champ: string, raison: RaisonEcartSource): void => {
  if (!etat.ecartees.some((x) => x.champ === champ)) etat.ecartees.push({ champ, raison })
}

const objetDeQuestion = (e: EntreeConstruction): { type: CibleChargee['type']; id: string; titre: string } => {
  const { cible } = e.chargee
  return { type: cible.type, id: e.id, titre: (cible.lot?.titre ?? cible.objet.titre).slice(0, 500) }
}

const optionsNormalisation = (e: EntreeConstruction, champ: ChampCatalogue, parametre: Parameters<typeof normaliserValeur>[2]['valeursParametre'], initiative: Initiative | null): OptionsNormalisation => {
  const { cible } = e.chargee
  return {
    valeursParametre: parametre,
    valeursStatut: champ.genre === 'statut' || champ.champ === 'statut' ? (cible.lot !== null ? [...STATUTS_LOT] : statutsAtteignablesPour(cible.objet, e.ctx.utilisateur)) : undefined,
    mode: e.mode,
    sousEnveloppesExistantes: initiative !== null && initiative.sousEnveloppes.length > 0,
  }
}

const estListeDeTextes = (v: ValeurSaisie): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

/** Valeur inconnue d'une liste : jamais devinée, jamais rendue au modèle comme une erreur (RG-COR-02). Le choix déjà retenu par l'utilisateur s'applique ; sinon le code pose la question et arrête le tour. */
const reprendreValeurInconnue = async (
  e: EntreeConstruction, etat: Etat, c: { champ: string }, champ: ChampCatalogue, dit: string, famille: NonNullable<Extract<RefusValeur, { code: 'valeur_inconnue' }>['famille']>,
  options: OptionsNormalisation, parametre: NonNullable<OptionsNormalisation['valeursParametre']>,
): Promise<Arret | { readonly ecarte: true } | { readonly normalisee: Result<Normalisee, RefusValeur> }> => {
  const { cible } = e.chargee
  const resolu = resoudreValeur(e.ctx.conversation, { type: cible.type, champ: c.champ, brut: dit })
  if (resolu === 'refusee') {
    etat.ecartes++
    etat.infos.push({ code: 'valeur_ecartee', parametres: { champ: c.champ, brut: dit.trim().slice(0, 200) } })
    return { ecarte: true }
  }
  if (resolu === undefined) {
    const candidats = champ.genre === 'code_parametre' ? candidatsParametre(parametre) : candidatsCodes(champ.genre === 'statut' ? 'statut' : champ.champ, champ.genre === 'statut' ? (options.valeursStatut ?? []) : (champ.valeurs ?? []))
    return { sortie: await questionCorrespondance(e.ctx, { type: cible.type, champ: c.champ, brut: dit, famille, parametre: champ.parametre, objet: objetDeQuestion(e), candidats }) }
  }
  const creee = resolu.prealable === null ? [] : [{ code: resolu.prealable.code, libelle: resolu.prealable.libelle }]
  const normalisee = normaliserValeur(champ, resolu.code, { ...options, valeursParametre: [...parametre, ...creee] })
  if (!normalisee.ok) return { normalisee }
  if (resolu.prealable !== null) {
    const { code } = resolu.prealable
    if (!etat.prealables.some((x) => x.code === code)) etat.prealables.push(resolu.prealable)
    etat.prealablesDe.set(c.champ, resolu.prealable)
  }
  etat.notes.set(c.champ, noteDeChoix(dit, resolu))
  return { normalisee }
}

const texteDit = (valeur: ValeurSaisie): string | null => (typeof valeur === 'string' ? valeur : typeof valeur === 'number' ? String(valeur) : null)

const estInconnueDeListe = (n: Result<Normalisee, RefusValeur>): n is { ok: false; erreur: Extract<RefusValeur, { code: 'valeur_inconnue' }> & { famille: NonNullable<Extract<RefusValeur, { code: 'valeur_inconnue' }>['famille']> } } =>
  !n.ok && n.erreur.code === 'valeur_inconnue' && n.erreur.famille !== null

/** Normalise la valeur d'un changement ; `ecarte` : la valeur est laissée de côté, le changement suivant continue. */
const normaliserChangement = async (
  e: EntreeConstruction, etat: Etat, c: { champ: string; valeur: ValeurSaisie }, champ: ChampCatalogue, options: OptionsNormalisation, parametre: NonNullable<OptionsNormalisation['valeursParametre']>,
): Promise<Arret | { readonly ecarte: true } | { readonly normalisee: Result<Normalisee, RefusValeur> }> => {
  let valeur: ValeurSaisie = c.valeur
  if (e.tolerant && champ.champ === 'natureValeur' && estListeDeTextes(valeur)) {
    const liste = await elementsDeListe(e, champ, valeur, options, etat.infos)
    if ('sortie' in liste) return liste
    if ('refus' in liste) {
      ecarter(etat, c.champ, raisonDeRefus(liste.refus))
      return { ecarte: true }
    }
    valeur = [...liste.codes]
  }
  const normalisee = normaliserValeur(champ, valeur, options)
  const dit = texteDit(valeur)
  if (estInconnueDeListe(normalisee) && dit !== null && dit.trim() !== '') return reprendreValeurInconnue(e, etat, c, champ, dit, normalisee.erreur.famille, options, parametre)
  return { normalisee }
}

/** Un changement de la consigne ; rend de quoi arrêter le tour, ou rien (le changement est retenu, écarté ou ignoré dans l'état). */
const traiterChangement = async (e: EntreeConstruction, etat: Etat, c: { champ: string; valeur: ValeurSaisie }, initiative: Initiative | null): Promise<Arret | null> => {
  const { deps, utilisateur } = e.ctx
  const visibilite = visibiliteModele(deps, utilisateur)
  const { cible } = e.chargee
  const champ = champSaisie(cible.type, c.champ)
  if (champ === undefined || !visibilite.champVisible(cible.type, champ)) {
    if (!e.tolerant) return { sortie: erreur({ code: 'champ_inconnu', champ: c.champ }) }
    ecarter(etat, c.champ, 'champ_hors_cible')
    return null
  }
  if (etat.vus.has(c.champ)) return e.tolerant ? null : { sortie: erreur({ code: 'champ_en_double', champ: c.champ }) }
  etat.vus.add(c.champ)
  const parametre = champ.parametre === null ? [] : await lireParametre({ ...deps, visibilite }, champ.parametre)
  const options = optionsNormalisation(e, champ, parametre, initiative)
  const r = await normaliserChangement(e, etat, c, champ, options, parametre)
  if ('sortie' in r) return r
  if ('ecarte' in r) return null
  const { normalisee } = r
  if (!normalisee.ok) {
    if (!e.tolerant) return { sortie: refus(c.champ, normalisee.erreur) }
    ecarter(etat, c.champ, raisonDeRefus(normalisee.erreur))
    if (normalisee.erreur.code === 'precision_requise') etat.aPreciser.push({ ...normalisee.erreur, champ: c.champ })
    return null
  }
  const lue = noteDeNormalisation(normalisee.valeur.infos)
  if (lue.note !== null) etat.notes.set(c.champ, lue.note)
  etat.infos.push(...lue.infos)
  etat.changements.push({ champ: c.champ, valeur: normalisee.valeur.valeur })
  return null
}

/** Rien ne change : pas de proposition (consigne) ; la valeur lue qui est déjà celle de la fiche est dite écartée (source). */
const sansInchanges = (e: EntreeConstruction, etat: Etat): ChangementNormalise[] => etat.changements.filter((c) => {
  const { cible } = e.chargee
  const champ = champSaisie(cible.type, c.champ)
  if (champ === undefined || !estInchange(champ, c, cible)) return true
  if (e.tolerant) ecarter(etat, c.champ, 'deja_a_cette_valeur')
  return false
})

/** Les droits par champ : en mode strict, le premier obstacle refuse la proposition ; en mode tolérant, le champ est écarté. */
const retenirPermis = async (e: EntreeConstruction, etat: Etat, utiles: readonly ChangementNormalise[]): Promise<Arret | { readonly retenus: ChangementNormalise[] }> => {
  const { deps, utilisateur } = e.ctx
  const { cible } = e.chargee
  const retenus: ChangementNormalise[] = []
  for (const c of utiles) {
    const champ = champSaisie(cible.type, c.champ)
    const obstacle = champ === undefined ? null : await obstacleSaisie(deps, utilisateur, cible, champ.commande, champ.champ, typeof c.valeur === 'string' ? c.valeur : null)
    if (obstacle === null) { retenus.push(c); continue }
    if (!e.tolerant) return { sortie: erreur({ code: obstacle, champ: c.champ }) }
    ecarter(etat, c.champ, 'champ_hors_cible')
  }
  return { retenus }
}

const prealablesRetenus = (e: EntreeConstruction, etat: Etat, retenus: readonly ChangementNormalise[]): PrealableSaisie[] => {
  if (!e.tolerant) return etat.prealables
  return [...new Map(retenus.flatMap((c) => { const p = etat.prealablesDe.get(c.champ); return p === undefined ? [] : [[p.code, p] as const] })).values()]
}

const tauxAccompagnement = async (e: EntreeConstruction, initiative: Initiative | null): Promise<number | null> => {
  if (initiative === null || !budgetActif(e.ctx.deps)) return null
  return [...(await tousVisibles(e.ctx.deps, 'exercice'))].sort((a, b) => b.annee - a.annee)[0]?.accompagnementExternePct ?? null
}

/**
 * Traduit, vérifie et prépare les changements d'une proposition : n'écrit RIEN. En mode strict, rend la sortie d'outil de la première erreur
 * (champ inconnu, valeur illisible, droits…) ; en mode tolérant, écarte la valeur refusée. Une valeur inconnue d'une liste ouvre la question de
 * correspondance et arrête le tour dans les deux modes.
 */
export const construireModification = async (e: EntreeConstruction): Promise<Construction> => {
  const { ctx, chargee, tolerant } = e
  const { deps } = ctx
  const { cible } = chargee
  const etat: Etat = { vus: new Set(), changements: [], infos: [], prealablesDe: new Map(), prealables: [], notes: new Map(), ecartees: [], aPreciser: [], ecartes: 0 }
  const initiative: Initiative | null = cible.objet.type === 'initiative' ? cible.objet : null
  for (const c of e.changements) {
    const arret = await traiterChangement(e, etat, c, initiative)
    if (arret !== null) return arret
  }
  // Toutes les valeurs ont été laissées telles quelles à la demande de l'utilisateur : rien à proposer.
  if (!tolerant && etat.changements.length === 0 && etat.ecartes > 0) return { sortie: erreur({ code: 'rien_a_modifier' }) }
  const utiles = sansInchanges(e, etat)
  if (!tolerant && utiles.length === 0) return { sortie: erreur({ code: 'deja_a_cette_valeur' }) }
  const permis = await retenirPermis(e, etat, utiles)
  if ('sortie' in permis) return permis
  const { retenus } = permis
  const gardes = prealablesRetenus(e, etat, retenus)
  const infos = [...etat.infos]
  if (gardes.length > 0) infos.push({ code: 'portefeuille_a_completer', parametres: {} })
  const taux = retenus.length > 0 ? await tauxAccompagnement(e, initiative) : null
  const lignes: readonly LigneSaisie[] = retenus.length === 0 ? [] : lignesSaisie(cible, retenus, taux, new Map([...etat.notes, ...(e.notesImposees ?? [])]))
  const { alertes, infos: infosCalcul } = retenus.length === 0 ? { alertes: [], infos: [] } : await alertesSaisie(deps, cible, retenus, ctx.donneesLues)
  return { construite: { utiles: retenus, lignes, alertes, infos: [...infos, ...infosCalcul], prealables: gardes, ecartees: etat.ecartees, aPreciser: etat.aPreciser } }
}

/** Ce qui s'ajoute à la proposition quand elle vient d'une source (UX-E13-L3). */
export type SourceDeProposition = SourceSaisie

/**
 * Range la proposition `PRO-n` : jeton, expiration, empreinte de l'objet, source. Les autres propositions en attente deviennent `remplacee` (par la
 * transformation rendue). Refuse sans rien ranger si la proposition n'est pas valide ou si le plan d'exécution est vide.
 */
export const composerProposition = (
  ctx: ContexteOutilChat, chargee: Chargee, id: string, c: Construite, source: SourceDeProposition | null,
): { readonly sortie: SortieOutilChat } | { readonly proposition: Proposition } => {
  const { deps, conversation } = ctx
  const aleatoire = deps.aleatoire
  if (aleatoire === undefined) return { sortie: erreur({ code: 'non_configure' }) }
  if (c.utiles.length > LIMITES_CHAT.changementsSaisie) return { sortie: erreur({ code: 'trop_de_changements', maximum: LIMITES_CHAT.changementsSaisie }) }
  const { cible } = chargee
  const maintenant = deps.horloge.maintenant()
  const n = conversation.propositions.reduce((m, p) => Math.max(m, Number(/(\d+)$/.exec(p.id)?.[1] ?? 0)), 0) + 1
  const titre = cible.lot?.titre ?? cible.objet.titre
  const candidate = {
    id: `PRO-${String(n)}`, jeton: aleatoire.jeton(24), creeLe: maintenant, expireLe: plusMinutes(maintenant, LIMITES_CHAT.propositionValiditeMin),
    statut: 'en_attente' as const, fondeeSurDonnees: ctx.donneesLues, objets: [], synthese: [], resultat: [], erreur: null, collecte: null, prealables: [...c.prealables],
    modification: {
      cible: id, type: cible.type, titre, empreinte: empreinteObjet(chargee.objet), changements: [...c.utiles], lignes: [...c.lignes],
      alertes: [...c.alertes], infos: c.infos.slice(0, 10), bilan: [], source,
    },
  }
  const valide = Proposition.safeParse(candidate)
  if (!valide.success) return { sortie: erreur({ code: 'proposition_invalide' }) }
  // Le plan n'est calculé qu'à la confirmation (sur l'objet relu) ; ici on s'assure qu'il existe pour chaque champ.
  if (planifierSaisie(cible, c.utiles).length === 0) return { sortie: erreur({ code: 'champ_inconnu' }) }
  return { proposition: valide.data }
}

/** La conversation avec la nouvelle proposition ; les propositions encore en attente deviennent `remplacee`. */
export const avecProposition = <C extends { propositions: readonly Proposition[] }>(conv: C, p: Proposition): C => ({
  ...conv, propositions: [...conv.propositions.map((x) => (x.statut === 'en_attente' ? { ...x, statut: 'remplacee' as const } : x)), p],
})
