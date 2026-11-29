import { z } from 'zod'
import { AdrId, RevId } from '../id.ts'
import { IssueDecision } from '../liens.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, Personne } from './commun.ts'

export const StatutAdr = z.enum(['brouillon', 'propose', 'accepte', 'refuse', 'remplace', 'deprecie'])

/** Plafond d'un motif ou d'un libellé de tâche, en caractères. */
export const MOTIF_MAX = 4000

/**
 * Trace d'un changement d'état ou d'une décision sur l'ADR : qui, quand, de quel statut à quel statut, dans quelle revue
 * (`null` : **hors séance**), avec le **motif**. Ajoutée à chaque transition, jamais modifiée ni retirée.
 */
export const EvenementAdr = z.strictObject({
  date: DateIso,
  auteur: Personne,
  /** `issue` : décision (en séance ou hors séance) ; `transition` : changement d'état sans décision (proposition, retour en brouillon, dépréciation, remplacement). */
  nature: z.enum(['issue', 'transition']),
  issue: IssueDecision.nullable().default(null),
  de: StatutAdr,
  vers: StatutAdr,
  revue: RevId.nullable().default(null),
  motif: z.string().trim().max(MOTIF_MAX).default(''),
})
export type EvenementAdr = z.infer<typeof EvenementAdr>

export const StatutTache = z.enum(['todo', 'abandonnee', 'done'])
export type StatutTache = z.infer<typeof StatutTache>

/**
 * Tâche d'instruction complémentaire : posée quand une décision est reportée ou qu'un complément est demandé, ou à tout moment
 * (hors séance). Identifiée dans l'ADR (`T-01`…) et rattachée à son origine : la revue et l'issue qui l'ont fait naître,
 * ou rien (`revue: null` : hors séance). Une tâche abandonnée dit pourquoi ; on ne supprime pas, on abandonne.
 */
export const TacheAdr = z.strictObject({
  id: z.string().regex(/^T-\d{2,}$/),
  libelle: z.string().trim().min(1).max(MOTIF_MAX),
  responsable: Personne,
  echeance: DateIso,
  statut: StatutTache.default('todo'),
  /** Revue à l'origine de la tâche (`null` : hors séance) et issue qui l'a demandée. */
  revue: RevId.nullable().default(null),
  issue: IssueDecision.nullable().default(null),
  creeLe: DateIso,
  creePar: Personne,
  clotureLe: DateIso.nullable().default(null),
  cloturePar: Personne.nullable().default(null),
  /** Motif d'abandon (obligatoire pour abandonner). */
  motif: z.string().trim().max(MOTIF_MAX).default(''),
})
export type TacheAdr = z.infer<typeof TacheAdr>

export const Adr = z.strictObject({
  id: AdrId,
  type: z.literal('adr'),
  statut: StatutAdr,
  decideur: z.string().trim().min(1),
  dateDecision: DateIso.nullable().default(null),
  /** `assistant` si le brouillon vient de l'IA ; la trace du modèle et du prompt est dans l'historique. */
  generePar: z.literal('assistant').nullable().default(null),
  validePar: Personne.nullable().default(null),
  /** Traçabilité : chaque issue et chaque transition, avec son motif, sa revue (ou hors séance) et son auteur. */
  trace: z.array(EvenementAdr).default([]),
  /** Tâches d'instruction complémentaire (todo, abandonnée, done). */
  taches: z.array(TacheAdr).default([]),
  ...champsCommuns,
})
export type Adr = z.infer<typeof Adr>
