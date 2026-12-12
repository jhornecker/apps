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
import { estAdresse } from '../notifications/adresse.ts'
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

// Identifiant sûr pour former une adresse : pas de point en tête ou en queue, pas de points consécutifs.
const MOTIF_ID = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/

/** Adresse d'un identifiant de l'IdP : annuaire d'abord, sinon `id@domaine`. */
export const adresseDe = (reglages: Reglages, id: string): string | undefined => {
  const entree = reglages.annuaire.find((e) => e.id === id)
  if (entree !== undefined) return entree.email
  if (estAdresse(id)) return id
  return reglages.domaineMail !== null && id.length <= 64 && MOTIF_ID.test(id) ? `${id}@${reglages.domaineMail}` : undefined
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
    // Un seul passage à la fois dans le processus (route « maintenant », planificateur, double clic) : sinon deux
    // passages liraient le journal avant que l'un ait marqué ses envois, et le même mail partirait deux fois.
    const precedent = verrou
    let liberer: () => void = () => undefined
    verrou = new Promise<void>((resolve) => (liberer = resolve))
    await precedent
    try {
      return await passer(deps)
    } finally {
      liberer()
    }
  }

/** Fin du passage en cours (chaîne de promesses : les passages s'enchaînent dans l'ordre d'arrivée). */
let verrou: Promise<void> = Promise.resolve()
/** Envois réussis dont le marquage a échoué (disque) : retenus ici pour ne pas renvoyer en boucle avant la reprise du journal. */
const nonMarques = new Set<string>()

const passer = async (deps: DepsNotifications): Promise<Result<BilanEnvoi, ErreurCommande>> => {
  try {
    return await passerSansGarde(deps)
  } catch {
    // Journal d'envoi illisible (fichier corrompu, disque) : aucun envoi n'est tenté, l'architecte reçoit un motif explicite.
    return err(validation('notifications', 'journal_envois_illisible'))
  }
}

type CompteursEnvoi = { alertesEnvoyees: number; resumesEnvoyes: number; coupes: number; echecs: number; interrompu: boolean }

type ContexteEnvoi = {
  deps: DepsNotifications
  reglages: Reglages
  preferences: Record<string, Preferences>
  jour: DateIso
  /** Résumé hebdomadaire actif et jour d'envoi atteint. */
  resume: boolean
  jourDuResume: boolean
  sansAdresse: Set<string>
  compteurs: CompteursEnvoi
}

/** Marque des envois ; si le journal est inaccessible, retient les clés en mémoire et arrête le passage. */
const marquerEnvois = async (deps: DepsNotifications, jour: DateIso, cles: readonly string[]): Promise<boolean> => {
  try {
    await deps.envois.marquer(cles, jour)
    for (const c of cles) nonMarques.delete(c)
    return true
  } catch {
    for (const c of cles) nonMarques.add(c)
    return false
  }
}

const clesDejaEnvoyees = async (deps: DepsNotifications, cles: readonly string[]): Promise<ReadonlySet<string>> => {
  const lues = new Set(await deps.envois.dejaEnvoyees(cles))
  for (const c of cles) if (nonMarques.has(c)) lues.add(c)
  return lues
}

/** Enregistre le résultat d'un envoi : marquage en cas de succès ; en cas d'échec, interruption ou marquage selon la nature du refus. */
const enregistrerEnvoi = async (ctx: ContexteEnvoi, envoi: Awaited<ReturnType<DepsNotifications['notification']['envoyer']>>, aMarquer: readonly string[], enResume: boolean): Promise<void> => {
  const { compteurs } = ctx
  if (envoi.ok) {
    if (!(await marquerEnvois(ctx.deps, ctx.jour, aMarquer))) compteurs.interrompu = true
    if (enResume) compteurs.resumesEnvoyes += 1
    else compteurs.alertesEnvoyees += 1
    return
  }
  compteurs.echecs += 1
  // Service indisponible : on interrompt sans marquer. Message ou adresse refusés : le rejouer à chaque passage
  // ne changerait rien, on le marque (et on le compte) ; on n'interrompt que si le marquage échoue.
  if (envoi.erreur.code === 'notification_indisponible' || !(await marquerEnvois(ctx.deps, ctx.jour, aMarquer))) compteurs.interrompu = true
}

/** Alertes (ou résumé) d'un destinataire : préférences, adresse, doublons, envoi, marquage. */
const traiterDestinataire = async (ctx: ContexteEnvoi, destinataire: string, siennes: readonly Alerte[]): Promise<void> => {
  const { deps, reglages, jour } = ctx
  const choix: Preferences = ctx.preferences[destinataire] ?? PREFERENCES_PAR_DEFAUT
  if (!choix.alertes) {
    ctx.compteurs.coupes += 1
    return
  }
  const adresse = adresseDe(reglages, destinataire)
  if (adresse === undefined) {
    ctx.sansAdresse.add(destinataire)
    return
  }
  const enResume = ctx.resume && choix.mode === 'hebdomadaire'
  if (enResume && !ctx.jourDuResume) return
  const cles = enResume ? [`resume|${destinataire}|${jour}`] : siennes.map((a) => `${a.cle}|${destinataire}`)
  const deja = await clesDejaEnvoyees(deps, cles)
  const sansDoublon = deja.size > 0 ? [] : siennes
  const nouvelles = enResume ? sansDoublon : siennes.filter((_, i) => !deja.has(cles[i] as string))
  if (nouvelles.length === 0) return
  const mail = (enResume ? mailResume : mailAlertes)(deps.courrier.langue, nouvelles.map(ligne), deps.courrier.lienBase)
  const envoi = await deps.notification.envoyer({ destinataire: adresse, ...mail })
  await enregistrerEnvoi(ctx, envoi, enResume ? cles : nouvelles.map((a) => `${a.cle}|${destinataire}`), enResume)
}

const passerSansGarde = async (deps: DepsNotifications): Promise<Result<BilanEnvoi, ErreurCommande>> => {
  const [reglages, preferences] = await Promise.all([deps.parametrage.lireReglages(), deps.parametrage.lirePreferences()])
  const jour = deps.horloge.aujourdhui()
  const architectes = reglages.annuaire.filter((e) => e.roles.includes('architecte')).map((e) => e.id)
  const alertes = await evaluerAlertes(deps, reglages, jour, architectes)

  const parDestinataire = new Map<string, Alerte[]>()
  for (const a of alertes) for (const d of a.destinataires) parDestinataire.set(d, [...(parDestinataire.get(d) ?? []), a])

  const resume = reglages.resumeHebdo.actif
  const compteurs: CompteursEnvoi = { alertesEnvoyees: 0, resumesEnvoyes: 0, coupes: 0, echecs: 0, interrompu: false }
  const sansAdresse = new Set<string>()
  const ctx: ContexteEnvoi = { deps, reglages, preferences, jour, resume, jourDuResume: resume && jourDeSemaine(jour) === reglages.resumeHebdo.jour, sansAdresse, compteurs }
  for (const [destinataire, siennes] of [...parDestinataire.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (compteurs.interrompu) break
    await traiterDestinataire(ctx, destinataire, siennes)
  }
  const { alertesEnvoyees, resumesEnvoyes, coupes, echecs, interrompu } = compteurs
  return ok({ alertes: alertes.length, alertesEnvoyees, resumesEnvoyes, sansAdresse: [...sansAdresse].sort((x, y) => Number(x > y) - Number(x < y)), coupes, echecs, interrompu })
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
