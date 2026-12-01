import { err, ok, type Result } from '@cadre/domaine'
import type { ErreurNotification, Mail, Notification, Secret } from '@cadre/application'
import { createTransport } from 'nodemailer'

/** Ce que l'adaptateur demande au transport : substituable en test. */
export type TransportMail = {
  sendMail(message: { from: string; to: string; subject: string; text: string }): Promise<unknown>
}

export type OptionsSmtp = {
  readonly hote: string
  readonly port: number
  /** TLS implicite (port 465). Sinon STARTTLS est exigé : jamais de mot de passe en clair sur le réseau. */
  readonly tlsImplicite: boolean
  readonly utilisateur?: string
  readonly motDePasse?: Secret
  readonly expediteur: string
  readonly delaiMs?: number
  readonly transport?: TransportMail
}

const CODES_RESEAU = new Set(['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'ECONNREFUSED', 'EDNS', 'EAUTH', 'ETLS'])

/** Mail via SMTP (nodemailer). Texte brut seulement ; le sujet et l'adresse ne contiennent jamais de saut de ligne. */
export class NotificationSmtp implements Notification {
  readonly #o: OptionsSmtp
  readonly #transport: TransportMail

  constructor(options: OptionsSmtp) {
    this.#o = options
    this.#transport =
      options.transport ??
      createTransport({
        host: options.hote,
        port: options.port,
        secure: options.tlsImplicite,
        requireTLS: !options.tlsImplicite,
        connectionTimeout: options.delaiMs ?? 15_000,
        socketTimeout: options.delaiMs ?? 15_000,
        ...(options.utilisateur === undefined || options.motDePasse === undefined
          ? {}
          : { auth: { user: options.utilisateur, pass: options.motDePasse.reveler() } }),
      })
  }

  async envoyer(mail: Mail): Promise<Result<void, ErreurNotification>> {
    if (/[\r\n]/.test(mail.sujet) || /[\r\n<>,;]/.test(mail.destinataire)) return err({ code: 'notification_refusee' })
    try {
      await this.#transport.sendMail({ from: this.#o.expediteur, to: mail.destinataire, subject: mail.sujet, text: mail.texte })
      return ok(undefined)
    } catch (e) {
      const { code, responseCode } = e as { code?: unknown; responseCode?: unknown }
      const refuse = typeof responseCode === 'number' && responseCode >= 500 && !(typeof code === 'string' && CODES_RESEAU.has(code)) && code !== 'EAUTH'
      return err({ code: refuse ? 'notification_refusee' : 'notification_indisponible' })
    }
  }
}
