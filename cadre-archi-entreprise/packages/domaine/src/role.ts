import { z } from 'zod'

/** Rôles de la spec (Navigation générale › Rôles), en codes neutres ; issus des groupes de l'IdP. */
export const ROLES = ['architecte', 'decideur', 'porteur', 'lecteur'] as const
export const Role = z.enum(ROLES)
export type Role = z.infer<typeof Role>
