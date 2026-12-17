import { z } from 'zod'
import { InstanceId, RelIniId } from '../id.ts'
import { CodeParametre, TypeInstance } from '../codes.ts'
import { DateIso } from '../temps.ts'
import { champsCommuns, personneDesignee } from './commun.ts'

/**
 * Une séance d'une instance (ADR projet « ID, statuts et séances ») : `INS-NN` désigne une occurrence datée ; l'instance au sens de
 * la spec (le comité) est l'ensemble des séances de même `typeInstance` et de même portefeuille. `revue_architecture` n'existe
 * qu'avec l'extension Architecture.
 */
export { TypeInstance } from '../codes.ts'

export const StatutInstance = z.enum(['planifiee', 'ordre_du_jour_valide', 'tenue', 'close'])
/** Organe d'une revue d'architecture : l'ancien champ `instance` du MVP. */
export const OrganeInstance = z.enum(['design_authority', 'comite_architecture', 'revue_technique'])
export const StatutAction = z.enum(['a_faire', 'fait', 'abandonne'])

export const ActionRevue = z.strictObject({
  libelle: z.string().trim().min(1).max(4000),
  responsable: personneDesignee(200),
  echeance: DateIso,
  statut: StatutAction,
  /** Version (release) que l'action concerne : une réserve d'« acceptée sous réserve » (UX-E37). Omis du fichier tant que nul. */
  release: RelIniId.nullable().default(null),
})
export type ActionRevue = z.infer<typeof ActionRevue>

export const Instance = z.strictObject({
  id: InstanceId,
  type: z.literal('instance'),
  statut: StatutInstance,
  typeInstance: TypeInstance,
  organe: OrganeInstance.nullable().default(null),
  /** Portefeuille du comité (code paramétré, jamais refusé) ; nul : séance sans portefeuille. */
  portefeuille: CodeParametre.nullable().default(null),
  date: DateIso,
  dureeMin: z.number().int().min(1),
  /** Heure de début de la séance (HH:MM), facultative. */
  heure: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().default(null),
  /** Chaque membre est une personne désignée : texte libre ou référence d'annuaire (TECH-E02-F09). */
  membres: z.array(personneDesignee()).default([]),
  ordreDuJourValideLe: DateIso.nullable().default(null),
  packEnvoyeLe: DateIso.nullable().default(null),
  /** Jour où la séance a démarré (`demarrerSeance`, UX-E29) ; nul avant. */
  demarreeLe: DateIso.nullable().default(null),
  /** Qui anime la séance : peut y rendre une décision au nom du décideur (UX-E29, Q2). Nul : celui qui l'a planifiée. */
  animateur: personneDesignee(200).nullable().default(null),
  /** Présents et excusés, saisis au démarrage de la séance (parmi les membres ou en plus) ; vides avant. */
  presents: z.array(personneDesignee()).default([]),
  excuses: z.array(personneDesignee()).default([]),
  actions: z.array(ActionRevue).default([]),
  ...champsCommuns,
})
export type Instance = z.infer<typeof Instance>
