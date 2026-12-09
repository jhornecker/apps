import { IniId, Priorite } from '@cadre/domaine'
import { z } from 'zod'

/**
 * Contrat de `GET /adherences/ordre` (vue « ordre de construction » de l'écran Adhérences), calculé par `lireOrdreConstruction` (règles détaillées :
 * `calculerOrdreConstruction` du domaine). Lecture :
 * - les dépendances donnent l'ordre (A avant B si B dépend de A), en niveaux successifs (`niveaux`, rang 1 d'abord) ;
 * - les dépendances bloquantes seules donnent l'ordre ; les adhérences n'en donnent pas : des initiatives adhérentes tombées au même niveau forment un groupe `ensemble` (motif `adherence`) ;
 * - un cycle de dépendances est un groupe `bloques` (motif `cycle_dependances`) : il reste à trancher, rien n'est ordonné dedans ;
 * - dans un niveau, éléments et membres sont triés par priorité, puis démarrage, puis ID (décision du porteur, 9 décembre 2026 ; le front ne trie pas).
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
