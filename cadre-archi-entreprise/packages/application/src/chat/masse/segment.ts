import { champSaisie, err, ok, ObjetId, TypeMasse, TypeSaisie, type Result, type SegmentMasse } from '@cadre/domaine'
import { z } from 'zod'
import { COLONNES_LISTE, listerObjets } from '../../requetes/lister.ts'
import { pageCourante, statutsDuType } from '../contexte-page.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { lireParametre, visibiliteModele } from '../modele/decrire-modele.ts'
import { normaliserValeur } from '../modification/normaliser.ts'
import { chargerCible } from '../outils-modification.ts'
import type { ContexteOutilChat } from '../outils-chat.ts'

/**
 * Le segment d'une masse (UX-E13-L4, RG-SEG-01) : celui que l'utilisateur voit, ou celui qu'il décrit. Le modèle ne fait que le **nommer** ;
 * le code le résout (`resoudreSegment`).
 */
export const EntreeSegment = z.discriminatedUnion('genre', [
  /** La liste affichée : le `ContextePage` revalidé du dernier message qui en porte un (`pageCourante`). */
  z.strictObject({ genre: z.literal('page') }),
  /** Un type et des filtres dits par l'utilisateur (« les initiatives du portefeuille Dépôts ») : mêmes filtres que l'écran Liste. */
  z.strictObject({ genre: z.literal('filtre'), type: TypeMasse, statut: z.string().max(40).optional(), filtres: z.record(z.string().max(40), z.string().max(80)).optional() }),
  /** Des identifiants **dits par l'utilisateur dans sa phrase** (jamais une liste construite par le modèle à partir d'une lecture). */
  z.strictObject({ genre: z.literal('liste'), ids: z.array(ObjetId).min(2).max(50) }),
])
export type EntreeSegment = z.infer<typeof EntreeSegment>

/** Refus de résolution : `segment_sans_page`, `segment_incertain { ignores }`, `filtre_inconnu`, `type_hors_masse`, `segment_vide`, `segment_trop_grand { nombre, plafond }`, `objet_introuvable { id }`. */
export type RefusSegment = { readonly code: string } & Readonly<Record<string, unknown>>

type Resolu = { readonly segment: SegmentMasse; readonly ids: readonly ObjetId[] }

const refus = (r: RefusSegment): Result<Resolu, RefusSegment> => err(r)

/** Valeur d'un filtre telle que le code l'applique : une valeur de liste dite en clair (« Dépôts », « évolution ») est traduite ; une valeur inconnue n'est pas créée pour filtrer. */
const valeurDuFiltre = async (
  ctx: ContexteOutilChat, visibilite: ReturnType<typeof visibiliteModele>, type: TypeMasse, cle: string, brut: string,
): Promise<Result<string, RefusSegment>> => {
  const champ = TypeSaisie.safeParse(type).success ? champSaisie(type, cle) : undefined
  if (champ === undefined || (champ.genre !== 'code_parametre' && !(champ.genre === 'code' && champ.valeurs !== null))) return ok(brut)
  const parametre = champ.parametre === null ? [] : await lireParametre({ ...ctx.deps, visibilite }, champ.parametre)
  const n = normaliserValeur(champ, brut, { valeursParametre: parametre })
  if (!n.ok) return err({ code: 'filtre_inconnu', filtre: cle, ...(n.erreur.code === 'valeur_inconnue' ? { proches: n.erreur.proches } : {}) })
  return ok(String(n.valeur.valeur))
}

/** Statut et filtres tels que le code les applique : un filtre ou un statut inconnu est refusé (jamais ignoré), une valeur de liste est traduite en code. */
const filtresDuCode = async (
  ctx: ContexteOutilChat, type: TypeMasse, statut: string | undefined, filtres: Readonly<Record<string, string>>,
): Promise<Result<{ readonly statut: string | null; readonly filtres: Record<string, string> }, RefusSegment>> => {
  if (statut !== undefined && !statutsDuType(type).includes(statut)) return err({ code: 'filtre_inconnu', filtre: 'statut' })
  const colonnes: readonly string[] = COLONNES_LISTE[type]
  const visibilite = visibiliteModele(ctx.deps, ctx.utilisateur)
  const sortie: Record<string, string> = {}
  for (const [cle, brut] of Object.entries(filtres)) {
    if (!colonnes.includes(cle)) return err({ code: 'filtre_inconnu', filtre: cle })
    const valeur = await valeurDuFiltre(ctx, visibilite, type, cle, brut)
    if (!valeur.ok) return valeur
    sortie[cle] = valeur.valeur
  }
  return ok({ statut: statut ?? null, filtres: sortie })
}

/** Segment d'identifiants dits dans la phrase : chacun est relu par `chargerCible`, tous du même type de masse. */
const resoudreListe = async (ctx: ContexteOutilChat, ids: readonly ObjetId[]): Promise<Result<Resolu, RefusSegment>> => {
  const vus = new Set<string>()
  const retenus: ObjetId[] = []
  let type: TypeMasse | undefined
  for (const id of ids) {
    if (vus.has(id)) continue
    vus.add(id)
    const chargee = await chargerCible(ctx.deps, id)
    if (chargee === 'objet_introuvable') return refus({ code: 'objet_introuvable', id })
    const t = chargee === 'type_hors_saisie' ? undefined : TypeMasse.safeParse(chargee.cible.type)
    if (t === undefined || !t.success) return refus({ code: 'type_hors_masse' })
    if (type !== undefined && type !== t.data) return refus({ code: 'type_hors_masse' })
    type = t.data
    retenus.push(id)
  }
  if (type === undefined) return refus({ code: 'segment_vide' })
  return ok({ segment: { origine: 'liste', type, statut: null, filtres: {} }, ids: retenus })
}

type DescriptionSegment = { readonly type: TypeMasse; readonly origine: 'page' | 'filtre'; readonly statut: string | undefined; readonly filtres: Readonly<Record<string, string>> }

/** Segment de la liste affichée : le `ContextePage` revalidé du dernier message qui en porte un. */
const descriptionDePage = (ctx: ContexteOutilChat): Result<DescriptionSegment, RefusSegment> => {
  const page = pageCourante(ctx.conversation.messages)
  const t = page !== null && page.page === 'liste' ? TypeMasse.safeParse(page.type) : undefined
  if (page === null || page.page !== 'liste' || t === undefined || !t.success) return err({ code: 'segment_sans_page' })
  // Un filtre de l'écran que le serveur ne reconnaît pas ferait un segment plus large que celui que l'utilisateur voit : on refuse plutôt que d'élargir.
  if (page.ignores.length > 0) return err({ code: 'segment_incertain', ignores: [...page.ignores] })
  return ok({ type: t.data, origine: 'page', statut: page.statut ?? undefined, filtres: page.filtres })
}

/** Segment décrit par une page ou par des filtres : résolu par `listerObjets` (objets visibles seulement). */
const resoudreParFiltres = async (ctx: ContexteOutilChat, entree: Exclude<EntreeSegment, { genre: 'liste' }>): Promise<Result<Resolu, RefusSegment>> => {
  const description = entree.genre === 'page' ? descriptionDePage(ctx) : ok<DescriptionSegment>({ type: entree.type, origine: 'filtre', statut: entree.statut, filtres: entree.filtres ?? {} })
  if (!description.ok) return description
  const { type, origine, statut, filtres } = description.valeur
  const f = await filtresDuCode(ctx, type, statut, filtres)
  if (!f.ok) return f
  const lue = await listerObjets(ctx.deps)({ type, ...(f.valeur.statut === null ? {} : { statut: f.valeur.statut }), filtres: f.valeur.filtres })
  if (!lue.ok) return refus({ code: lue.erreur.code === 'validation' ? 'filtre_inconnu' : lue.erreur.code })
  return ok({ segment: { origine, type, statut: f.valeur.statut, filtres: f.valeur.filtres }, ids: lue.valeur.map((l) => l.id as ObjetId) })
}

/**
 * RG-SEG-01, 08, 11 : résout le segment **par le code**, avec l'identité de la requête (`listerObjets` : objets visibles seulement ; un filtre inconnu ou un
 * statut hors du type est **refusé**, jamais ignoré ; une page dont un filtre est ignoré est `segment_incertain` ; les identifiants de la phrase sont relus
 * un à un par `chargerCible`). Rend le segment et les identifiants **figés** (2 000 au plus).
 */
export const resoudreSegment = async (ctx: ContexteOutilChat, entree: EntreeSegment): Promise<Result<Resolu, RefusSegment>> => {
  const resolu = entree.genre === 'liste' ? await resoudreListe(ctx, entree.ids) : await resoudreParFiltres(ctx, entree)
  if (!resolu.ok) return resolu
  const { ids } = resolu.valeur
  if (ids.length === 0) return refus({ code: 'segment_vide' })
  if (ids.length > LIMITES_CHAT.lignesMasse) return refus({ code: 'segment_trop_grand', nombre: ids.length, plafond: LIMITES_CHAT.lignesMasse })
  return resolu
}
