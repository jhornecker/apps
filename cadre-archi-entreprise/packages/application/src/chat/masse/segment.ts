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
    const champ = TypeSaisie.safeParse(type).success ? champSaisie(type, cle) : undefined
    // Une valeur de liste dite en clair (« Dépôts », « évolution ») est traduite par le code ; une valeur inconnue n'est pas créée pour filtrer.
    if (champ === undefined || (champ.genre !== 'code_parametre' && !(champ.genre === 'code' && champ.valeurs !== null))) {
      sortie[cle] = brut
      continue
    }
    const parametre = champ.parametre === null ? [] : await lireParametre({ ...ctx.deps, visibilite }, champ.parametre)
    const n = normaliserValeur(champ, brut, { valeursParametre: parametre })
    if (!n.ok) return err({ code: 'filtre_inconnu', filtre: cle, ...(n.erreur.code === 'valeur_inconnue' ? { proches: n.erreur.proches } : {}) })
    sortie[cle] = String(n.valeur.valeur)
  }
  return ok({ statut: statut ?? null, filtres: sortie })
}

/**
 * RG-SEG-01, 08, 11 : résout le segment **par le code**, avec l'identité de la requête (`listerObjets` : objets visibles seulement ; un filtre inconnu ou un
 * statut hors du type est **refusé**, jamais ignoré ; une page dont un filtre est ignoré est `segment_incertain` ; les identifiants de la phrase sont relus
 * un à un par `chargerCible`). Rend le segment et les identifiants **figés** (2 000 au plus).
 */
export const resoudreSegment = async (ctx: ContexteOutilChat, entree: EntreeSegment): Promise<Result<Resolu, RefusSegment>> => {
  let segment: SegmentMasse
  let ids: ObjetId[]
  if (entree.genre === 'liste') {
    const vus = new Set<string>()
    let type: TypeMasse | undefined
    ids = []
    for (const id of entree.ids) {
      if (vus.has(id)) continue
      vus.add(id)
      const chargee = await chargerCible(ctx.deps, id)
      if (chargee === 'objet_introuvable') return refus({ code: 'objet_introuvable', id })
      const t = chargee === 'type_hors_saisie' ? undefined : TypeMasse.safeParse(chargee.cible.type)
      if (t === undefined || !t.success) return refus({ code: 'type_hors_masse' })
      if (type !== undefined && type !== t.data) return refus({ code: 'type_hors_masse' })
      type = t.data
      ids.push(id)
    }
    if (type === undefined) return refus({ code: 'segment_vide' })
    segment = { origine: 'liste', type, statut: null, filtres: {} }
  } else {
    let type: TypeMasse
    let origine: 'page' | 'filtre'
    let statut: string | undefined
    let filtres: Readonly<Record<string, string>>
    if (entree.genre === 'page') {
      const page = pageCourante(ctx.conversation.messages)
      const t = page !== null && page.page === 'liste' ? TypeMasse.safeParse(page.type) : undefined
      if (page === null || page.page !== 'liste' || t === undefined || !t.success) return refus({ code: 'segment_sans_page' })
      // Un filtre de l'écran que le serveur ne reconnaît pas ferait un segment plus large que celui que l'utilisateur voit : on refuse plutôt que d'élargir.
      if (page.ignores.length > 0) return refus({ code: 'segment_incertain', ignores: [...page.ignores] })
      type = t.data
      origine = 'page'
      statut = page.statut ?? undefined
      filtres = page.filtres
    } else {
      type = entree.type
      origine = 'filtre'
      statut = entree.statut
      filtres = entree.filtres ?? {}
    }
    const f = await filtresDuCode(ctx, type, statut, filtres)
    if (!f.ok) return f
    const lue = await listerObjets(ctx.deps)({ type, ...(f.valeur.statut === null ? {} : { statut: f.valeur.statut }), filtres: f.valeur.filtres })
    if (!lue.ok) return refus({ code: lue.erreur.code === 'validation' ? 'filtre_inconnu' : lue.erreur.code })
    ids = lue.valeur.map((l) => l.id as ObjetId)
    segment = { origine, type, statut: f.valeur.statut, filtres: f.valeur.filtres }
  }
  if (ids.length === 0) return refus({ code: 'segment_vide' })
  if (ids.length > LIMITES_CHAT.lignesMasse) return refus({ code: 'segment_trop_grand', nombre: ids.length, plafond: LIMITES_CHAT.lignesMasse })
  return ok({ segment, ids })
}
