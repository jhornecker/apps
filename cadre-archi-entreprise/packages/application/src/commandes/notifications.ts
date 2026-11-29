import {
  err,
  ok,
  PREFERENCES_PAR_DEFAUT,
  PreferencesNotifications,
  ReglagesNotifications,
  type DateIso,
  type PreferencesNotifications as Preferences,
  type ReglagesNotifications as Reglages,
  type Result,
} from '@cadre/domaine'
import { evaluerAlertes, type Alerte } from '../notifications/alertes.ts'
import { mailAlertes, mailResume, type LigneMail } from '../notifications/gabarits.ts'
import type { Notification } from '../ports/notification.ts'
import type { JournalEnvois, ParametrageNotifications } from '../ports/parametrage-notifications.ts'
import type { DepsRequete } from '../requetes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'

/** Ce que les use cases de notification ajoutent aux dépendances d'une requête. */
export type DepsNotifications = DepsRequete & {
  notification: Notification
  parametrage: ParametrageNotifications
  envois: JournalEnvois
  /** `lienBase` : URL publique de Cadre (sans `/` final) ; `langue` : gabarits de mail. */
  courrier: { readonly lienBase: string; readonly langue: string }
}

export type BilanEnvoi = {
  /** Alertes en cours d'après les règles (avant filtrage des destinataires). */
  readonly alertes: number
  /** Mails d'alertes envoyés. */
  readonly alertesEnvoyees: number
  /** Résumés hebdomadaires envoyés. */
  readonly resumesEnvoyes: number
  /** Destinataires dont aucune adresse n'est connue (identifiants IdP) : rien n'est parti pour eux. */
  readonly sansAdresse: readonly string[]
  /** Destinataires qui ont coupé leurs alertes. */
  readonly coupes: number
  readonly echecs: number
  /** Vrai si l'envoi s'est arrêté sur un service indisponible : les mails restants partiront au prochain passage. */
  readonly interrompu: boolean
}

const MOTIF_ID = /^[A-Za-z0-9._-]{1,64}$/

/** Adresse d'un identifiant de l'IdP : annuaire d'abord, sinon `id@domaine`. */
const adresseDe = (reglages: Reglages, id: string): string | undefined => {
  const entree = reglages.annuaire.find((e) => e.id === id)
  if (entree !== undefined) return entree.email
  return reglages.domaineMail !== null && MOTIF_ID.test(id) ? `${id}@${reglages.domaineMail}` : undefined
}

const jourDeSemaine = (jour: DateIso): number => {
  const j = new Date(`${jour}T00:00:00Z`).getUTCDay()
  return j === 0 ? 7 : j
}

const ligne = (a: Alerte): LigneMail => ({ regle: a.regle, id: a.objet, titre: a.titre, revue: a.revue, dateRevue: a.dateRevue, jours: a.jours })

/**
 * Évalue les règles et envoie : un mail par destinataire (alertes nouvelles), ou, pour ceux qui ont choisi le résumé
 * hebdomadaire (quand il est activé), un seul mail le jour réglé. Une alerte n'est marquée envoyée qu'après un envoi réussi :
 * un échec se rejoue au passage suivant. Aucun mail pour qui a coupé ses alertes.
 */
export const envoyerAlertes =
  (deps: DepsNotifications) =>
  async (): Promise<Result<BilanEnvoi, ErreurCommande>> => {
    const acces = autoriser(deps, 'envoyerAlertes')
    if (!acces.ok) return acces
    const [reglages, preferences] = await Promise.all([deps.parametrage.lireReglages(), deps.parametrage.lirePreferences()])
    const jour = deps.horloge.aujourdhui()
    const architectes = reglages.annuaire.filter((e) => e.roles.includes('architecte')).map((e) => e.id)
    const alertes = await evaluerAlertes(deps, reglages, jour, architectes)

    const parDestinataire = new Map<string, Alerte[]>()
    for (const a of alertes) for (const d of a.destinataires) parDestinataire.set(d, [...(parDestinataire.get(d) ?? []), a])

    const resume = reglages.resumeHebdo.actif
    const jourDuResume = resume && jourDeSemaine(jour) === reglages.resumeHebdo.jour
    let alertesEnvoyees = 0
    let resumesEnvoyes = 0
    let coupes = 0
    let echecs = 0
    let interrompu = false
    const sansAdresse = new Set<string>()

    for (const [destinataire, siennes] of [...parDestinataire.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      if (interrompu) break
      const choix: Preferences = preferences[destinataire] ?? PREFERENCES_PAR_DEFAUT
      if (!choix.alertes) {
        coupes += 1
        continue
      }
      const adresse = adresseDe(reglages, destinataire)
      if (adresse === undefined) {
        sansAdresse.add(destinataire)
        continue
      }
      const enResume = resume && choix.mode === 'hebdomadaire'
      if (enResume) {
        if (!jourDuResume) continue
        const cle = `resume|${destinataire}|${jour}`
        if ((await deps.envois.dejaEnvoyees([cle])).has(cle)) continue
        const mail = mailResume(deps.courrier.langue, siennes.map(ligne), deps.courrier.lienBase)
        const envoi = await deps.notification.envoyer({ destinataire: adresse, ...mail })
        if (envoi.ok) {
          await deps.envois.marquer([cle], jour)
          resumesEnvoyes += 1
        } else {
          echecs += 1
          interrompu = envoi.erreur.code === 'notification_indisponible'
        }
        continue
      }
      const cles = siennes.map((a) => `${a.cle}|${destinataire}`)
      const deja = await deps.envois.dejaEnvoyees(cles)
      const nouvelles = siennes.filter((_, i) => !deja.has(cles[i] as string))
      if (nouvelles.length === 0) continue
      const mail = mailAlertes(deps.courrier.langue, nouvelles.map(ligne), deps.courrier.lienBase)
      const envoi = await deps.notification.envoyer({ destinataire: adresse, ...mail })
      if (envoi.ok) {
        await deps.envois.marquer(nouvelles.map((a) => `${a.cle}|${destinataire}`), jour)
        alertesEnvoyees += 1
      } else {
        echecs += 1
        interrompu = envoi.erreur.code === 'notification_indisponible'
      }
    }
    return ok({ alertes: alertes.length, alertesEnvoyees, resumesEnvoyes, sansAdresse: [...sansAdresse].sort(), coupes, echecs, interrompu })
  }

/** Réglages des alertes (architecte). Les adresses de l'annuaire sont des données personnelles : réservées à l'architecte. */
export const lireReglagesNotifications =
  (deps: DepsNotifications) =>
  async (): Promise<Result<Reglages, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireReglagesNotifications')
    return acces.ok ? ok(await deps.parametrage.lireReglages()) : acces
  }

export const configurerNotifications =
  (deps: DepsNotifications) =>
  async (entree: unknown): Promise<Result<Reglages, ErreurCommande>> => {
    const acces = autoriser(deps, 'configurerNotifications')
    if (!acces.ok) return acces
    const lu = ReglagesNotifications.safeParse(entree)
    if (!lu.success) {
      const [probleme] = lu.error.issues
      return err(validation(probleme?.path.join('.') ?? '', probleme?.message ?? 'invalide'))
    }
    const ids = lu.data.annuaire.map((e) => e.id)
    if (new Set(ids).size !== ids.length) return err(validation('annuaire', 'identifiant_en_double'))
    await deps.parametrage.ecrireReglages(lu.data)
    return ok(lu.data)
  }

/** Le choix de l'utilisateur courant : tout rôle reconnu peut couper ses alertes. */
export const lirePreferencesNotifications =
  (deps: DepsNotifications) =>
  async (): Promise<Result<Preferences, ErreurCommande>> => {
    const acces = autoriser(deps, 'lirePreferencesNotifications')
    if (!acces.ok) return acces
    return ok((await deps.parametrage.lirePreferences())[acces.valeur.id] ?? PREFERENCES_PAR_DEFAUT)
  }

export const definirPreferencesNotifications =
  (deps: DepsNotifications) =>
  async (entree: unknown): Promise<Result<Preferences, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirPreferencesNotifications')
    if (!acces.ok) return acces
    const lu = PreferencesNotifications.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'invalide'))
    await deps.parametrage.ecrirePreference(acces.valeur.id, lu.data)
    return ok(lu.data)
  }
