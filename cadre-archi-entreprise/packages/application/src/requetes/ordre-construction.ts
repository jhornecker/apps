import { IniId, Priorite } from '@cadre/domaine'
import { z } from 'zod'

/**
 * Futur contrat de `GET /adherences/ordre` (vue « ordre de construction » de l'écran Adhérences). Le calcul serveur n'existe pas encore : seul ce schéma
 * de sortie est posé, et la maquette sert un exemple statique conforme. Lecture attendue :
 * - les dépendances donnent l'ordre (A avant B si B dépend de A), en niveaux successifs (`niveaux`, rang 1 d'abord) ;
 * - les adhérences ne donnent pas d'ordre : des initiatives adhérentes sont au même niveau, dans un groupe `ensemble` (motif `adherence`) ;
 * - un cycle de dépendances est un groupe `bloques` (motif `cycle_dependances`) : il reste à trancher, rien n'est ordonné dedans ;
 * - dans un niveau, éléments et membres sont triés par priorité puis démarrage (le serveur rend l'ordre, le front ne trie pas).
 */
export const InitiativeOrdonnee = z.strictObject({
  id: IniId,
  titre: z.string(),
  priorite: Priorite,
  /** Premier démarrage de ses lots (`AAAA-Tn`), `null` si non placée. */
  demarrage: z.string().nullable(),
  /** Initiatives dont elle dépend (prérequis) parmi celles de la vue. */
  attend: z.array(IniId),
})
export type InitiativeOrdonnee = z.infer<typeof InitiativeOrdonnee>

export const ElementNiveau = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('initiative'), initiative: InitiativeOrdonnee }),
  z.strictObject({ type: z.literal('ensemble'), motif: z.literal('adherence'), initiatives: z.array(InitiativeOrdonnee).min(2) }),
])
export type ElementNiveau = z.infer<typeof ElementNiveau>

export const OrdreConstruction = z.strictObject({
  niveaux: z.array(z.strictObject({ rang: z.number().int().min(1), elements: z.array(ElementNiveau).min(1) })),
  bloques: z.array(z.strictObject({ motif: z.literal('cycle_dependances'), initiatives: z.array(InitiativeOrdonnee).min(2) })),
})
export type OrdreConstruction = z.infer<typeof OrdreConstruction>
