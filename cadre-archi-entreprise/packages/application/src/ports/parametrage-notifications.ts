import type { DateIso, PreferencesNotifications, ReglagesNotifications } from '@cadre/domaine'

/** Réglages des alertes (`parametrage/` du référentiel) et choix de chaque utilisateur. Les valeurs absentes ont leur défaut. */
export interface ParametrageNotifications {
  lireReglages(): Promise<ReglagesNotifications>
  ecrireReglages(reglages: ReglagesNotifications): Promise<void>
  /** Choix de tous les utilisateurs qui en ont fait un (par identifiant de l'IdP). */
  lirePreferences(): Promise<Readonly<Record<string, PreferencesNotifications>>>
  ecrirePreference(utilisateur: string, preferences: PreferencesNotifications): Promise<void>
}

/** Mémoire des envois réussis : une alerte ne part qu'une fois par destinataire et par échéance. */
export interface JournalEnvois {
  /** Parmi `cles`, celles déjà envoyées. */
  dejaEnvoyees(cles: readonly string[]): Promise<ReadonlySet<string>>
  marquer(cles: readonly string[], jour: DateIso): Promise<void>
}
