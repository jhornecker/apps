import { champSaisie, type ValeurSaisie, type ChampSaisie, type FamilleListe, type ObjetPropose, type PrealableSaisie, type SignalSaisie, type TypeObjet, type TypeSaisie } from '@cadre/domaine'
import { noteDeChoix, noteDeNormalisation, resoudreValeur } from '../correspondance.ts'
import { lireParametre, visibiliteModele } from '../modele/decrire-modele.ts'
import { candidatsCodes, candidatsParametre, normaliserValeur, type RefusValeur } from '../modification/normaliser.ts'
import type { ContexteOutilChat, SortieOutilChat } from '../outils-chat.ts'
import { questionCorrespondance } from '../question-correspondance.ts'
import { decrireType } from '../creation.ts'

/**
 * Normalisation des champs d'un objet à créer (UX-E13-L2, RG-CRE-06) : **les mêmes règles que la modification**. Un champ du catalogue passe par
 * `normaliserValeur` (synonymes, euros, trimestres) ; un champ à choix de la seule liste blanche de création passe par la même fonction sur ses
 * choix ; références, textes, nombres libres et listes sont gardés tels quels (le schéma de création les valide ensuite). Un champ invisible
 * (extension inactive) est `champ_inconnu`. Une valeur inconnue d'une liste n'est jamais devinée : le choix déjà retenu s'applique, sinon le code
 * pose la question (arrêt du tour).
 */

const GENRES_NORMALISES: ReadonlySet<ChampSaisie['genre']> = new Set(['code', 'code_parametre', 'trimestre', 'montant', 'note_valeur', 'note_taille', 'nombre', 'run', 'lots'])

export type CreationNormalisee = {
  readonly ok: true
  readonly champs: Record<string, ObjetPropose['champs'][string]>
  readonly infos: SignalSaisie[]
  /** Ce que le code a fait d'une valeur dite, par champ : dit sur la ligne de la carte. */
  readonly notes: ReadonlyMap<string, SignalSaisie>
  readonly prealables: PrealableSaisie[]
}
export type RefusCreation = { readonly ok: false; readonly sortie: SortieOutilChat }

const erreur = (e: { code: string } & Record<string, unknown>): RefusCreation => ({ ok: false, sortie: { contenu: JSON.stringify({ ok: false, erreur: e }), erreur: true } })

const refus = (cle: string, champ: string, r: RefusValeur): RefusCreation =>
  erreur(r.code === 'valeur_inconnue' ? { code: r.code, cle, champ, proches: r.proches } : r.code === 'precision_requise' ? { code: r.code, cle, champ, ambiguite: r.ambiguite, choix: r.choix } : { code: r.code, cle, champ })

/** Champ à choix de la liste blanche de création qui n'est pas au catalogue de saisie : décrit comme un champ `code` de ses choix. */
const champAChoix = (type: TypeObjet, nom: string): ChampSaisie | undefined => {
  const decrit = decrireType(type).find((c) => c.nom === nom)
  return decrit?.choix === undefined ? undefined : { champ: nom, commande: 'modifierObjet', genre: 'code', valeurs: decrit.choix, parametre: null, extension: null, ambiguites: [] }
}

type EtatCreation = {
  readonly champs: CreationNormalisee['champs']
  readonly infos: SignalSaisie[]
  readonly prealables: PrealableSaisie[]
  readonly notes: Map<string, SignalSaisie>
}
type Normalisation = ReturnType<typeof normaliserValeur>
type Reprise = { readonly type: 'refus'; readonly refus: RefusCreation } | { readonly type: 'ecartee' } | { readonly type: 'reprise'; readonly normalisee: Normalisation }

/** Valeur inconnue d'une liste : la question vient du code (RG-COR-02) ; le choix déjà retenu s'applique. */
const reprendreValeurInconnue = async (
  ctx: ContexteOutilChat, objet: ObjetPropose, nom: string, champ: ChampSaisie, dit: string, famille: FamilleListe, parametre: Awaited<ReturnType<typeof lireParametre>>, etat: EtatCreation,
): Promise<Reprise> => {
  const resolu = resoudreValeur(ctx.conversation, { type: objet.type, champ: nom, brut: dit })
  if (resolu === 'refusee') {
    etat.infos.push({ code: 'valeur_ecartee', parametres: { champ: nom, brut: dit.trim().slice(0, 200) } })
    return { type: 'ecartee' }
  }
  if (resolu === undefined) {
    const candidats = champ.genre === 'code_parametre' ? candidatsParametre(parametre) : candidatsCodes(champ.champ, champ.valeurs ?? [])
    const titre = typeof objet.champs['titre'] === 'string' ? objet.champs['titre'].slice(0, 500) : null
    return { type: 'refus', refus: { ok: false, sortie: await questionCorrespondance(ctx, { type: objet.type, champ: nom, brut: dit, famille, parametre: champ.parametre, objet: { type: objet.type, id: null, titre }, candidats }) } }
  }
  const creee = resolu.prealable === null ? [] : [{ code: resolu.prealable.code, libelle: resolu.prealable.libelle }]
  const normalisee = normaliserValeur(champ, resolu.code, { valeursParametre: [...parametre, ...creee] })
  if (normalisee.ok) {
    const prealable = resolu.prealable
    if (prealable !== null && !etat.prealables.some((x) => x.code === prealable.code)) etat.prealables.push(prealable)
    etat.notes.set(nom, noteDeChoix(dit, resolu))
  }
  return { type: 'reprise', normalisee }
}

/** Normalise un champ de l'objet ; retourne un refus qui arrête le tour, `undefined` sinon. */
const normaliserChamp = async (
  ctx: ContexteOutilChat, objet: ObjetPropose, nom: string, brut: ObjetPropose['champs'][string] | ValeurSaisie, visibilite: ReturnType<typeof visibiliteModele>, etat: EtatCreation,
): Promise<RefusCreation | undefined> => {
  const catalogue = champSaisie(objet.type as TypeSaisie, nom)
  if (catalogue !== undefined && !visibilite.champVisible(objet.type as TypeSaisie, catalogue)) return erreur({ code: 'champ_inconnu', cle: objet.cle, champ: nom })
  const champ = catalogue ?? champAChoix(objet.type, nom)
  if (champ === undefined || !GENRES_NORMALISES.has(champ.genre) || (typeof brut !== 'string' && typeof brut !== 'number' && champ.genre !== 'run' && champ.genre !== 'lots')) {
    etat.champs[nom] = brut as ObjetPropose['champs'][string]
    return undefined
  }
  const parametre = champ.parametre === null ? [] : await lireParametre({ ...ctx.deps, visibilite }, champ.parametre)
  let normalisee = normaliserValeur(champ, brut as ValeurSaisie, { valeursParametre: parametre })
  const dit = typeof brut === 'string' ? brut : String(brut)
  if (!normalisee.ok && normalisee.erreur.code === 'valeur_inconnue' && normalisee.erreur.famille !== null && dit.trim() !== '') {
    const reprise = await reprendreValeurInconnue(ctx, objet, nom, champ, dit, normalisee.erreur.famille, parametre, etat)
    if (reprise.type === 'refus') return reprise.refus
    if (reprise.type === 'ecartee') return undefined
    normalisee = reprise.normalisee
  }
  if (!normalisee.ok) return refus(objet.cle, nom, normalisee.erreur)
  const lue = noteDeNormalisation(normalisee.valeur.infos)
  if (lue.note !== null) etat.notes.set(nom, lue.note)
  // C9 (5e passe) : un run dit sans sa nature prend « autre » par défaut ; la carte le dit, pour que l'utilisateur le corrige au lieu de le découvrir après.
  else if (champ.genre === 'run' && typeof brut === 'object' && brut !== null && !Array.isArray(brut) && !('nature' in brut)) etat.notes.set(nom, { code: 'run_nature_par_defaut', parametres: {} })
  etat.infos.push(...lue.infos)
  etat.champs[nom] = normalisee.valeur.valeur as ObjetPropose['champs'][string]
  return undefined
}

/** `structures` : les champs structurés dits par l'utilisateur (run annuel, lots), gardés hors de l'objet (ils ne sont pas dans la liste blanche de création). */
export const normaliserCreation = async (ctx: ContexteOutilChat, objet: ObjetPropose, structures: Readonly<Record<string, ValeurSaisie>> = {}): Promise<CreationNormalisee | RefusCreation> => {
  const visibilite = visibiliteModele(ctx.deps, ctx.utilisateur)
  const etat: EtatCreation = { champs: {}, infos: [], prealables: [], notes: new Map<string, SignalSaisie>() }
  for (const [nom, brut] of [...Object.entries(objet.champs), ...Object.entries(structures)]) {
    const arret = await normaliserChamp(ctx, objet, nom, brut, visibilite, etat)
    if (arret !== undefined) return arret
  }
  if (etat.prealables.length > 0) etat.infos.push({ code: 'portefeuille_a_completer', parametres: {} })
  return { ok: true, champs: etat.champs, infos: etat.infos, notes: etat.notes, prealables: etat.prealables }
}
