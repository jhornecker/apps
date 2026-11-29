import { err, ok, type Result } from '@cadre/domaine'
import type { ErreurNotification, Mail, Notification, Secret } from '@cadre/application'

export type OptionsGraph = {
  /** Identifiant (GUID) ou domaine du tenant Entra ID. */
  readonly tenant: string
  readonly clientId: string
  readonly clientSecret: Secret
  /** Boîte d'expédition (adresse), autorisée à envoyer pour l'application. */
  readonly expediteur: string
  readonly fetch?: typeof fetch
  readonly delaiMs?: number
}

const AUTORITE = 'https://login.microsoftonline.com'
const GRAPH = 'https://graph.microsoft.com/v1.0'

/**
 * Mail via Microsoft Graph (`sendMail`, jeton d'application). Les hôtes sont fixes : aucune URL n'est configurable,
 * donc aucun envoi vers un hôte choisi par un tiers. Ni le secret ni le corps d'une réponse ne sortent de cette classe.
 */
export class NotificationGraph implements Notification {
  readonly #o: OptionsGraph
  readonly #fetch: typeof fetch
  #jeton: { valeur: string; expireA: number } | undefined

  constructor(options: OptionsGraph) {
    if (!/^[A-Za-z0-9.-]{1,128}$/.test(options.tenant)) throw new Error('tenant invalide')
    this.#o = options
    this.#fetch = options.fetch ?? fetch
  }

  async #obtenirJeton(): Promise<Result<string, ErreurNotification>> {
    if (this.#jeton !== undefined && this.#jeton.expireA > Date.now() + 60_000) return ok(this.#jeton.valeur)
    try {
      const reponse = await this.#fetch(`${AUTORITE}/${this.#o.tenant}/oauth2/v2.0/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: this.#o.clientId,
          client_secret: this.#o.clientSecret.reveler(),
          scope: 'https://graph.microsoft.com/.default',
          grant_type: 'client_credentials',
        }),
        signal: AbortSignal.timeout(this.#o.delaiMs ?? 15_000),
      })
      if (!reponse.ok) return err({ code: 'notification_indisponible' })
      const corps = (await reponse.json()) as { access_token?: unknown; expires_in?: unknown }
      if (typeof corps.access_token !== 'string' || corps.access_token === '') return err({ code: 'notification_indisponible' })
      const duree = typeof corps.expires_in === 'number' ? corps.expires_in : 300
      this.#jeton = { valeur: corps.access_token, expireA: Date.now() + duree * 1000 }
      return ok(corps.access_token)
    } catch {
      return err({ code: 'notification_indisponible' })
    }
  }

  async envoyer(mail: Mail, rejeu = false): Promise<Result<void, ErreurNotification>> {
    const jeton = await this.#obtenirJeton()
    if (!jeton.ok) return jeton
    try {
      const reponse = await this.#fetch(`${GRAPH}/users/${encodeURIComponent(this.#o.expediteur)}/sendMail`, {
        method: 'POST',
        headers: { authorization: `Bearer ${jeton.valeur}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          message: {
            subject: mail.sujet,
            body: { contentType: 'Text', content: mail.texte },
            toRecipients: [{ emailAddress: { address: mail.destinataire } }],
          },
          saveToSentItems: false,
        }),
        signal: AbortSignal.timeout(this.#o.delaiMs ?? 15_000),
      })
      if (reponse.ok) return ok(undefined)
      if (reponse.status === 401 && !rejeu) {
        this.#jeton = undefined
        return this.envoyer(mail, true)
      }
      // 400 : message ou adresse refusés ; 401, 403, 404 (boîte expéditrice inconnue : configuration), 429, 5xx : service ou droits indisponibles, à rejouer plus tard.
      return err({ code: reponse.status === 400 ? 'notification_refusee' : 'notification_indisponible' })
    } catch {
      return err({ code: 'notification_indisponible' })
    }
  }
}
