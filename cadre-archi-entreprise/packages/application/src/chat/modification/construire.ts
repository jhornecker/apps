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

/**
 * Traduit, vérifie et prépare les changements d'une proposition : n'écrit RIEN. En mode strict, rend la sortie d'outil de la première erreur
 * (champ inconnu, valeur illisible, droits…) ; en mode tolérant, écarte la valeur refusée. Une valeur inconnue d'une liste ouvre la question de
 * correspondance et arrête le tour dans les deux modes.
 */
export const construireModification = async (e: EntreeConstruction): Promise<Construction> => {
  const { ctx, chargee, tolerant } = e
  const { deps, utilisateur, conversation } = ctx
  const visibilite = visibiliteModele(deps, utilisateur)
  const { cible } = chargee
  const vus = new Set<string>()
  const changements: ChangementNormalise[] = []
  const infos: SignalSaisie[] = []
  const prealablesDe = new Map<string, PrealableSaisie>()
  const prealables: PrealableSaisie[] = []
  const notes = new Map<string, SignalSaisie>()
  const ecartees: Ecart[] = []
  const aPreciser: APreciser[] = []
  const ecarter = (champ: string, raison: RaisonEcartSource): void => {
    if (!ecartees.some((x) => x.champ === champ)) ecartees.push({ champ, raison })
  }
  let ecartes = 0
  const initiative: Initiative | null = cible.objet.type === 'initiative' ? cible.objet : null
  for (const c of e.changements) {
    const champ = champSaisie(cible.type, c.champ)
    if (champ === undefined || !visibilite.champVisible(cible.type, champ)) {
      if (!tolerant) return { sortie: erreur({ code: 'champ_inconnu', champ: c.champ }) }
      ecarter(c.champ, 'champ_hors_cible')
      continue
    }
    if (vus.has(c.champ)) {
      if (!tolerant) return { sortie: erreur({ code: 'champ_en_double', champ: c.champ }) }
      continue
    }
    vus.add(c.champ)
    const parametre = champ.parametre === null ? [] : await lireParametre({ ...deps, visibilite }, champ.parametre)
    const options = {
      valeursParametre: parametre,
      valeursStatut: champ.genre === 'statut' || champ.champ === 'statut' ? (cible.lot !== null ? [...STATUTS_LOT] : statutsAtteignablesPour(cible.objet, utilisateur)) : undefined,
      mode: e.mode,
      sousEnveloppesExistantes: initiative !== null && initiative.sousEnveloppes.length > 0,
    }
    let valeur: ValeurSaisie = c.valeur
    if (tolerant && champ.champ === 'natureValeur' && Array.isArray(valeur) && valeur.every((x) => typeof x === 'string')) {
      const liste = await elementsDeListe(e, champ, valeur as string[], options, infos)
      if ('sortie' in liste) return liste
      if ('refus' in liste) {
        ecarter(c.champ, raisonDeRefus(liste.refus))
        continue
      }
      valeur = [...liste.codes]
    }
    let normalisee: Result<Normalisee, RefusValeur> = normaliserValeur(champ, valeur, options)
    const dit = typeof valeur === 'string' ? valeur : typeof valeur === 'number' ? String(valeur) : null
    // Valeur inconnue d'une liste : jamais devinée, jamais rendue au modèle comme une erreur (RG-COR-02). Le choix déjà retenu par l'utilisateur
    // s'applique ; sinon le code pose la question et arrête le tour.
    if (!normalisee.ok && normalisee.erreur.code === 'valeur_inconnue' && normalisee.erreur.famille !== null && dit !== null && dit.trim() !== '') {
      const { famille } = normalisee.erreur
      const resolu = resoudreValeur(conversation, { type: cible.type, champ: c.champ, brut: dit })
      if (resolu === 'refusee') {
        ecartes++
        infos.push({ code: 'valeur_ecartee', parametres: { champ: c.champ, brut: dit.trim().slice(0, 200) } })
        continue
      }
      if (resolu === undefined) {
        const candidats = champ.genre === 'code_parametre' ? candidatsParametre(parametre) : candidatsCodes(champ.genre === 'statut' ? 'statut' : champ.champ, champ.genre === 'statut' ? (options.valeursStatut ?? []) : (champ.valeurs ?? []))
        return { sortie: await questionCorrespondance(ctx, { type: cible.type, champ: c.champ, brut: dit, famille, parametre: champ.parametre, objet: { type: cible.type, id: e.id, titre: (cible.lot?.titre ?? cible.objet.titre).slice(0, 500) }, candidats }) }
      }
      const creee = resolu.prealable === null ? [] : [{ code: resolu.prealable.code, libelle: resolu.prealable.libelle }]
      normalisee = normaliserValeur(champ, resolu.code, { ...options, valeursParametre: [...parametre, ...creee] })
      if (normalisee.ok && resolu.prealable !== null) {
        if (!prealables.some((x) => x.code === resolu.prealable?.code)) prealables.push(resolu.prealable)
        prealablesDe.set(c.champ, resolu.prealable)
      }
      if (normalisee.ok) notes.set(c.champ, noteDeChoix(dit, resolu))
    }
    if (!normalisee.ok) {
      if (!tolerant) return { sortie: refus(c.champ, normalisee.erreur) }
      ecarter(c.champ, raisonDeRefus(normalisee.erreur))
      if (normalisee.erreur.code === 'precision_requise') aPreciser.push({ ...normalisee.erreur, champ: c.champ })
      continue
    }
    const lue = noteDeNormalisation(normalisee.valeur.infos)
    if (lue.note !== null) notes.set(c.champ, lue.note)
    infos.push(...lue.infos)
    changements.push({ champ: c.champ, valeur: normalisee.valeur.valeur })
  }
  // Toutes les valeurs ont été laissées telles quelles à la demande de l'utilisateur : rien à proposer.
  if (!tolerant && changements.length === 0 && ecartes > 0) return { sortie: erreur({ code: 'rien_a_modifier' }) }
  // Rien ne change : pas de proposition (consigne) ; la valeur lue qui est déjà celle de la fiche est dite écartée (source).
  const utiles = changements.filter((c) => {
    const champ = champSaisie(cible.type, c.champ)
    if (champ === undefined || !estInchange(champ, c, cible)) return true
    if (tolerant) ecarter(c.champ, 'deja_a_cette_valeur')
    return false
  })
  if (!tolerant && utiles.length === 0) return { sortie: erreur({ code: 'deja_a_cette_valeur' }) }
  const retenus: ChangementNormalise[] = []
  for (const c of utiles) {
    const champ = champSaisie(cible.type, c.champ)
    if (champ === undefined) {
      retenus.push(c)
      continue
    }
    const vers = typeof c.valeur === 'string' ? c.valeur : null
    const obstacle = await obstacleSaisie(deps, utilisateur, cible, champ.commande, champ.champ, vers)
    if (obstacle === null) {
      retenus.push(c)
      continue
    }
    if (!tolerant) return { sortie: erreur({ code: obstacle, champ: c.champ }) }
    ecarter(c.champ, 'champ_hors_cible')
  }
  const gardes = tolerant ? [...new Map(retenus.flatMap((c) => { const p = prealablesDe.get(c.champ); return p === undefined ? [] : [[p.code, p] as const] })).values()] : prealables
  if (gardes.length > 0) infos.push({ code: 'portefeuille_a_completer', parametres: {} })
  const taux = initiative !== null && budgetActif(deps) && retenus.length > 0 ? ([...(await tousVisibles(deps, 'exercice'))].sort((a, b) => b.annee - a.annee)[0]?.accompagnementExternePct ?? null) : null
  const notesFinales = new Map([...notes, ...(e.notesImposees ?? [])])
  const lignes: readonly LigneSaisie[] = retenus.length === 0 ? [] : lignesSaisie(cible, retenus, taux, notesFinales)
  const { alertes, infos: infosCalcul } = retenus.length === 0 ? { alertes: [], infos: [] } : await alertesSaisie(deps, cible, retenus, ctx.donneesLues)
  return { construite: { utiles: retenus, lignes, alertes, infos: [...infos, ...infosCalcul], prealables: gardes, ecartees, aPreciser } }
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
