import { err, ObjetId, TypeMasse, type Result, type SegmentMasse } from '@cadre/domaine'
import { z } from 'zod'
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

/**
 * RG-SEG-01, 08, 11 : résout le segment **par le code**, avec l'identité de la requête (`listerObjets` : objets visibles seulement ; un filtre inconnu ou un
 * statut hors du type est **refusé**, jamais ignoré ; une page dont un filtre est ignoré est `segment_incertain` ; les identifiants de la phrase sont relus
 * un à un par `chargerCible`). Rend le segment et les identifiants **figés** (2 000 au plus). **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const resoudreSegment = async (
  ctx: ContexteOutilChat, entree: EntreeSegment,
): Promise<Result<{ readonly segment: SegmentMasse; readonly ids: readonly ObjetId[] }, RefusSegment>> => {
  void ctx
  void entree
  return err({ code: 'non_implemente' })
}
