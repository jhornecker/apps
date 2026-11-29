import { err, ok, PREFERENCES_PAR_DEFAUT, REGLAGES_PAR_DEFAUT, type DateIso, type PreferencesNotifications, type ReglagesNotifications, type Result } from '@cadre/domaine'
import type { ErreurNotification, Mail, Notification } from '../ports/notification.ts'
import type { JournalEnvois, ParametrageNotifications } from '../ports/parametrage-notifications.ts'

/** Notification de test : garde les mails ; peut échouer à la demande. */
export class NotificationMemoire implements Notification {
  readonly envoyes: Mail[] = []
  #echec: ErreurNotification | undefined
  /** Prochains envois en erreur (`undefined` : retour à la normale). */
  echouer(erreur: ErreurNotification | undefined): void {
    this.#echec = erreur
  }
  async envoyer(mail: Mail): Promise<Result<void, ErreurNotification>> {
    if (this.#echec !== undefined) return err(this.#echec)
    this.envoyes.push(mail)
    return ok(undefined)
  }
}

export class ParametrageNotificationsMemoire implements ParametrageNotifications {
  #reglages: ReglagesNotifications = REGLAGES_PAR_DEFAUT
  readonly #preferences = new Map<string, PreferencesNotifications>()
  async lireReglages(): Promise<ReglagesNotifications> {
    return this.#reglages
  }
  async ecrireReglages(reglages: ReglagesNotifications): Promise<void> {
    this.#reglages = reglages
  }
  async lirePreferences(): Promise<Readonly<Record<string, PreferencesNotifications>>> {
    return Object.fromEntries(this.#preferences)
  }
  async ecrirePreference(utilisateur: string, preferences: PreferencesNotifications): Promise<void> {
    this.#preferences.set(utilisateur, preferences)
  }
  /** Défaut de test : valeur lue pour un utilisateur sans choix. */
  static readonly defaut = PREFERENCES_PAR_DEFAUT
}

export class JournalEnvoisMemoire implements JournalEnvois {
  readonly envoyees = new Map<string, DateIso>()
  async dejaEnvoyees(cles: readonly string[]): Promise<ReadonlySet<string>> {
    return new Set(cles.filter((c) => this.envoyees.has(c)))
  }
  async marquer(cles: readonly string[], jour: DateIso): Promise<void> {
    for (const c of cles) this.envoyees.set(c, jour)
  }
}
