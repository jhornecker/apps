import { IniId, Priorite } from '@cadre/domaine'
import { z } from 'zod'

/**
 * Contrat de `GET /adherences/ordre` (vue « ordre de construction » de l'écran Adhérences), calculé par `lireOrdreConstruction` (règles détaillées :
 * `calculerOrdreConstruction` du domaine). Lecture :
 * - les dépendances donnent l'ordre (A avant B si B dépend de A), en niveaux successifs (`niveaux`, rang 1 d'abord) ;
 * - les dépendances bloquantes seules donnent l'ordre ; les adhérences n'en donnent pas : des initiatives adhérentes tombées au même niveau forment un groupe `ensemble` (motif `adherence`) ;
 * - un cycle de dépendances est un groupe `bloques` (motif `cycle_dependances`) : il reste à trancher, rien n'est ordonné dedans ;
 * - dans un niveau, éléments et membres sont triés par priorité, puis démarrage, puis ID (décision du porteur, 9 décembre 2026 ; le front ne trie pas) ;
 * - `conflits` : un prérequis qui démarre après l'initiative qui l'attend (`calculerConflitsDates`, écart en trimestres) ; un signal, jamais un blocage ;
 * - `sansLien` : initiatives actives sans dépendance bloquante ni adhérence qui regroupe, absentes de l'arbre (le front peut les replier ou les montrer).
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

export const ConflitDateApi = z.strictObject({
  /** Le prérequis, qui démarre trop tard. */
  amont: IniId,
  /** L'initiative qui l'attend. */
  aval: IniId,
  /** Trimestres de retard du prérequis (1 au moins). */
  ecart: z.number().int().min(1),
})
export type ConflitDateApi = z.infer<typeof ConflitDateApi>

export const OrdreConstruction = z.strictObject({
  niveaux: z.array(z.strictObject({ rang: z.number().int().min(1), elements: z.array(ElementNiveau).min(1) })),
  bloques: z.array(z.strictObject({ motif: z.literal('cycle_dependances'), initiatives: z.array(InitiativeOrdonnee).min(2) })),
  conflits: z.array(ConflitDateApi),
  /** Liens dont les deux extrémités sont placées, hors boucle, et que les dates tiennent. */
  liensTenus: z.number().int().min(0),
  pointBloquant: z.strictObject({ initiative: IniId, touchees: z.number().int().min(1) }).nullable(),
  sansLien: z.array(InitiativeOrdonnee),
})
export type OrdreConstruction = z.infer<typeof OrdreConstruction>
