import { z } from 'zod'
import { AppId } from '../id.ts'
import { champsCommuns, PersonneDesignee } from './commun.ts'
import { champsNotationApplication } from '../notation-champs.ts'
import { NotationConformite } from '../adequation.ts'

export const StatutApplication = z.enum(['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'])
export const NatureApplication = z.enum(['developpement', 'progiciel', 'saas'])
export const HebergementApplication = z.enum(['on_premise', 'cloud', 'saas', 'hds'])
export const ClassementTime = z.enum(['tolerate', 'invest', 'migrate', 'eliminate'])
export const Criticite = z.enum(['basse', 'moyenne', 'haute'])

const texteOuNull = z.string().trim().min(1).nullable().default(null)
const noteSurCinq = z.number().int().min(1).max(5).nullable().default(null)

export const Application = z.strictObject({
  id: AppId,
  type: z.literal('application'),
  statut: StatutApplication,
  domaine: texteOuNull,
  /** Personnes désignées : texte libre ou référence d'annuaire (TECH-E02-F09). */
  responsableMetier: PersonneDesignee.nullable().default(null),
  responsableIt: PersonneDesignee.nullable().default(null),
  nature: NatureApplication,
  editeur: texteOuNull,
  version: texteOuNull,
  stack: z.array(z.string().min(1)).default([]),
  hebergement: HebergementApplication,
  finSupport: z.number().int().min(2000).max(2100).nullable().default(null),
  /** Classement TIME : simple champ au MVP (la vue 2x2 arrive au lot 2). */
  time: ClassementTime.nullable().default(null),
  timeJustification: texteOuNull,
  criticite: Criticite,
  adequationFonctionnelle: noteSurCinq,
  santeTechnique: noteSurCinq,
  /** Notation (UX-E10-L1) : critères, nombre d'utilisateurs, notes retenues, date de revue ; omis du fichier tant que vides. */
  ...champsNotationApplication,
  /** UX-E19 : conformité à l'architecture portée par l'application (verdicts, familles, note globale, graphe) ; remplace `architecture` à l'étape 5. */
  conformite: NotationConformite.prefault({}),
  ...champsCommuns,
})
export type Application = z.infer<typeof Application>

export type StatutApplication = z.infer<typeof StatutApplication>
export type ClassementTime = z.infer<typeof ClassementTime>
