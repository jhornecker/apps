import { z } from 'zod'
import { DateIso } from './temps.ts'

/**
 * Destinataires d'une alerte, par rôle (spec, Paramétrage › Notifications). `membre` : les membres de la revue concernée.
 * Le rôle `lecteur` n'est jamais destinataire.
 */
export const DESTINATAIRES = ['architecte', 'decideur', 'porteur', 'membre'] as const
export const DestinataireRole = z.enum(DESTINATAIRES)
export type DestinataireRole = z.infer<typeof DestinataireRole>

/** Les trois règles du MVP (spec : « ADR requis avant une revue, revue à J-X, dossier toujours incomplet »). */
export const REGLES_ALERTE = ['adr_avant_revue', 'revue_proche', 'dossier_incomplet'] as const
export const RegleAlerte = z.enum(REGLES_ALERTE)
export type RegleAlerte = z.infer<typeof RegleAlerte>

const regle = (delaiJours: number, destinataires: readonly DestinataireRole[]) =>
  z.strictObject({
    actif: z.boolean().default(true),
    /** Nombre de jours avant la revue à partir duquel l'alerte part (J-X). */
    delaiJours: z.number().int().min(1).max(90).default(delaiJours),
    destinataires: z.array(DestinataireRole).max(DESTINATAIRES.length).default([...destinataires]),
  })

/** Adresse d'un utilisateur de l'IdP : l'`id` est celui que portent les objets (porteur, décideur, membres). */
export const EntreeAnnuaire = z.strictObject({
  id: z.string().trim().min(1).max(128),
  email: z.email().max(254),
  /** Rôles de l'IdP ; `architecte` fait de la personne un destinataire du rôle architecte. */
  roles: z.array(z.enum(['architecte', 'decideur', 'porteur', 'lecteur'])).max(4).default([]),
})
export type EntreeAnnuaire = z.infer<typeof EntreeAnnuaire>

export const ReglagesNotifications = z.strictObject({
  adrAvantRevue: regle(7, ['decideur', 'porteur', 'architecte']).prefault({}),
  revueProche: regle(3, ['architecte', 'membre']).prefault({}),
  dossierIncomplet: regle(5, ['porteur', 'architecte'])
    .extend({ /** Une initiative dont la complétude (sur 10) est strictement sous le seuil est « incomplète ». */ seuil: z.number().int().min(1).max(10).default(7) })
    .prefault({}),
  resumeHebdo: z
    .strictObject({
      actif: z.boolean().default(false),
      /** Jour d'envoi : 1 = lundi … 7 = dimanche. */
      jour: z.number().int().min(1).max(7).default(1),
    })
    .prefault({}),
  /** Domaine pour les identifiants absents de l'annuaire (`a.durand` → `a.durand@<domaine>`) ; `null` : annuaire seul. */
  domaineMail: z.string().regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i).max(253).nullable().default(null),
  annuaire: z.array(EntreeAnnuaire).max(2000).default([]),
})
export type ReglagesNotifications = z.infer<typeof ReglagesNotifications>

/** Choix d'un utilisateur : couper ses alertes, ou ne recevoir que le résumé hebdomadaire. */
export const PreferencesNotifications = z.strictObject({
  alertes: z.boolean().default(true),
  mode: z.enum(['immediat', 'hebdomadaire']).default('immediat'),
})
export type PreferencesNotifications = z.infer<typeof PreferencesNotifications>

export const REGLAGES_PAR_DEFAUT: ReglagesNotifications = ReglagesNotifications.parse({})
export const PREFERENCES_PAR_DEFAUT: PreferencesNotifications = PreferencesNotifications.parse({})

/** Choix de tous les utilisateurs, par identifiant de l'IdP. */
export const PreferencesParUtilisateur = z.record(z.string().min(1).max(128), PreferencesNotifications)
/** Journal d'envoi : clé d'alerte → jour d'envoi. */
export const EnvoisJournalises = z.record(z.string().min(1).max(512), DateIso)
