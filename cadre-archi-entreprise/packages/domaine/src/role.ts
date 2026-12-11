import { z } from 'zod'

/** Rôles de la spec (Navigation générale › Rôles), en codes neutres ; issus des groupes de l'IdP. `responsable_production` n'écrit que dans les mises en production (UX-E16) : hors de là, il a les droits du lecteur. */
export const ROLES = ['architecte', 'decideur', 'porteur', 'lecteur', 'responsable_production'] as const
export const Role = z.enum(ROLES)
export type Role = z.infer<typeof Role>
