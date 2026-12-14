import { z } from 'zod'
import { Decision } from './decision.ts'
import { Application } from './application.ts'
import { Capacite } from './capacite.ts'
import { Enjeu } from './enjeu.ts'
import { Gap } from './gap.ts'
import { Initiative } from './initiative.ts'
import { Nc } from './nc.ts'
import { Regle } from './regle.ts'
import { Instance } from './instance.ts'
import { Exercice } from './exercice.ts'
import { Technologie } from './technologie.ts'
import { Idee } from './idee.ts'
import { DonneeMaitre } from './donnee-maitre.ts'
import type { TypeObjet } from '../id.ts'

export * from './commun.ts'
export * from './regle.ts'
export * from './enjeu.ts'
export * from './capacite.ts'
export * from './gap.ts'
export * from './application.ts'
export * from './initiative.ts'
export * from './decision.ts'
export * from './instance.ts'
export * from './nc.ts'
export * from './exercice.ts'
export * from './technologie.ts'
export * from './graphe-architecture.ts'
export * from './idee.ts'
export * from './donnee-maitre.ts'

/** Un objet du référentiel, discriminé sur `type`. */
export const Objet = z.discriminatedUnion('type', [Regle, Enjeu, Capacite, Gap, Application, Initiative, Decision, Instance, Nc, Exercice, Technologie, Idee, DonneeMaitre])
export type Objet = z.infer<typeof Objet>

export const SCHEMA_PAR_TYPE = {
  regle: Regle,
  enjeu: Enjeu,
  capacite: Capacite,
  gap: Gap,
  application: Application,
  initiative: Initiative,
  decision: Decision,
  instance: Instance,
  nc: Nc,
  exercice: Exercice,
  technologie: Technologie,
  idee: Idee,
  donnee_maitre: DonneeMaitre,
} as const satisfies Record<TypeObjet, z.ZodType>

export type ObjetDuType<T extends TypeObjet> = Extract<Objet, { type: T }>

/** Schéma JSON d'un type (formulaires du front, paramétrage). Les valeurs par défaut sont lues en entrée. */
export const schemaJsonDuType = (type: TypeObjet) => z.toJSONSchema(SCHEMA_PAR_TYPE[type], { io: 'input' })
