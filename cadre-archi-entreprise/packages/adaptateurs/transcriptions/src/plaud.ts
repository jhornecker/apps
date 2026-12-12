import { err, ok, type Result } from '@cadre/domaine'
import { lireTranscriptionTexte, type DemandeTranscription, type ErreurTranscription, type Secret, type SourceTranscriptions, type TranscriptionLue } from '@cadre/application'
import { erreurDeStatut, indisponible, lireTexteBorne, refusee } from './http.ts'

export type OptionsPlaud = {
  /** URL du serveur MCP de Plaud, issue de la configuration (jamais d'une saisie). */
  readonly url: string
  readonly jeton: Secret
  /** Nom de l'outil MCP qui rend la transcription d'un enregistrement. */
  readonly outil: string
  readonly fetch?: typeof fetch
  readonly delaiMs?: number
}

const ENREGISTREMENT = /^[A-Za-z0-9_-]{1,128}$/
const VERSION_MCP = '2025-03-26'

/** URL du service : https, ou http en local ; jamais d'identifiants dans l'URL. */
export const urlMcpValide = (valeur: string): boolean => {
  try {
    const u = new URL(valeur)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
    return (u.protocol === 'https:' || (local && u.protocol === 'http:')) && u.username === '' && u.password === ''
  } catch {
    return false
  }
}

/** Identifiant de session MCP renvoyé par le service, s'il est admissible. */
const sessionValide = (brute: string | null): string | undefined =>
  brute !== null && /^[\x21-\x7e]{1,200}$/.test(brute) ? brute : undefined

const texteDeContenu = (contenu: unknown): string =>
  Array.isArray(contenu)
    ? (contenu as unknown[]).map((c) => (typeof c === 'object' && c !== null && (c as { type?: unknown }).type === 'text' && typeof (c as { text?: unknown }).text === 'string' ? (c as { text: string }).text : '')).join('\n')
    : ''

/** Texte de transcription du message JSON-RPC de `tools/call`, ou l'erreur correspondante. */
const texteDuMessage = (message: Record<string, unknown> | undefined): Result<string, ErreurTranscription> => {
  if (message === undefined) return indisponible()
  if (message['error'] !== undefined) return err({ code: 'transcription_introuvable' })
  const resultat = message['result']
  if (typeof resultat !== 'object' || resultat === null) return indisponible()
  const r = resultat as { isError?: unknown; content?: unknown }
  if (r.isError === true) return err({ code: 'transcription_introuvable' })
  return ok(texteDeContenu(r.content))
}

/**
 * Transcriptions Plaud par MCP (JSON-RPC sur HTTP) : `initialize`, `notifications/initialized`, `tools/call`.
 * Option : le contrat de l'outil (nom, argument `recording_id`, contenu texte ou WebVTT) est une hypothèse documentée.
 */
export class TranscriptionsPlaudMcp implements SourceTranscriptions {
  readonly fournisseur = 'plaud'
  readonly #o: OptionsPlaud
  readonly #fetch: typeof fetch
  #id = 0

  constructor(options: OptionsPlaud) {
    if (!urlMcpValide(options.url)) throw new Error('url invalide')
    if (!/^[A-Za-z0-9_.-]{1,64}$/.test(options.outil)) throw new Error('outil invalide')
    this.#o = options
    this.#fetch = options.fetch ?? fetch
  }

  async #appel(corps: object, session: string | undefined): Promise<Result<{ reponse: Response; texte: string }, ErreurTranscription>> {
    try {
      const reponse = await this.#fetch(this.#o.url, {
        method: 'POST',
        redirect: 'error',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          authorization: `Bearer ${this.#o.jeton.reveler()}`,
          ...(session === undefined ? {} : { 'mcp-session-id': session }),
        },
        body: JSON.stringify(corps),
        signal: AbortSignal.timeout(this.#o.delaiMs ?? 30_000),
      })
      if (!reponse.ok) return erreurDeStatut(reponse.status)
      const texte = await lireTexteBorne(reponse)
      return texte.ok ? ok({ reponse, texte: texte.valeur }) : texte
    } catch {
      return indisponible()
    }
  }

  /** Réponse JSON-RPC, en JSON simple ou en flux d'événements (`data:`). */
  #lireReponse(reponse: Response, texte: string, id: number): Record<string, unknown> | undefined {
    const candidats = (reponse.headers.get('content-type') ?? '').includes('text/event-stream')
      ? texte.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim())
      : [texte]
    for (const c of candidats.toReversed()) {
      try {
        const m: unknown = JSON.parse(c)
        if (typeof m === 'object' && m !== null && (m as Record<string, unknown>)['id'] === id) return m as Record<string, unknown>
      } catch {
        continue
      }
    }
    return undefined
  }

  async recuperer(demande: DemandeTranscription): Promise<Result<TranscriptionLue, ErreurTranscription>> {
    if (demande.fournisseur !== 'plaud' || !ENREGISTREMENT.test(demande.reunion)) return refusee()
    const idInit = ++this.#id
    const init = await this.#appel({ jsonrpc: '2.0', id: idInit, method: 'initialize', params: { protocolVersion: VERSION_MCP, capabilities: {}, clientInfo: { name: 'cadre', version: '0' } } }, undefined)
    if (!init.ok) return init
    if (this.#lireReponse(init.valeur.reponse, init.valeur.texte, idInit)?.['result'] === undefined) return indisponible()
    const rawSession = init.valeur.reponse.headers.get('mcp-session-id')
    const session = sessionValide(rawSession)
    const notif = await this.#appel({ jsonrpc: '2.0', method: 'notifications/initialized' }, session)
    if (!notif.ok) return notif

    const idAppel = ++this.#id
    const appel = await this.#appel({ jsonrpc: '2.0', id: idAppel, method: 'tools/call', params: { name: this.#o.outil, arguments: { recording_id: demande.reunion } } }, session)
    if (!appel.ok) return appel
    const message = this.#lireReponse(appel.valeur.reponse, appel.valeur.texte, idAppel)
    const extrait = texteDuMessage(message)
    if (!extrait.ok) return extrait
    const texte = extrait.valeur
    const lu = lireTranscriptionTexte(texte)
    if (!lu.ok) return lu.erreur.code === 'import_refuse' ? err(lu.erreur) : refusee()
    return ok({ reference: `plaud:${demande.reunion}`, ...lu.valeur })
  }
}
