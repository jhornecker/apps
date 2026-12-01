import { err, ok, type Result } from '@cadre/domaine'
import { lireVtt, type DemandeTranscription, type ErreurTranscription, type Secret, type SourceTranscriptions, type TranscriptionLue } from '@cadre/application'
import { erreurDeStatut, indisponible, lireTexteBorne, refusee } from './http.ts'

export type OptionsTeams = {
  /** Identifiant (GUID) ou domaine du tenant Entra ID. */
  readonly tenant: string
  readonly clientId: string
  readonly clientSecret: Secret
  /** Organisateur des réunions (GUID ou adresse) : l'application y accède par une politique d'accès Teams. */
  readonly organisateur: string
  readonly fetch?: typeof fetch
  readonly delaiMs?: number
}

const AUTORITE = 'https://login.microsoftonline.com'
const GRAPH = 'https://graph.microsoft.com/v1.0'
const IDENTIFIANT = /^[A-Za-z0-9_\-=.]{1,300}$/

/** Lien d'invitation Teams : https, hôte `teams.microsoft.com`, sans identifiants, longueur bornée. Jamais appelé, seulement comparé. */
export const lienReunionValide = (lien: string): boolean => {
  if (lien.length > 2048 || /[\s'"<>\\]/.test(lien) || [...lien].some((c) => (c.codePointAt(0) as number) < 32)) return false
  try {
    const u = new URL(lien)
    return u.protocol === 'https:' && u.hostname === 'teams.microsoft.com' && u.username === '' && u.password === ''
  } catch {
    return false
  }
}

/**
 * Transcriptions Teams via Microsoft Graph (jeton d'application, hôtes fixes : aucune URL n'est configurable ni saisie).
 * Réunion retrouvée par son lien d'invitation, dernière transcription, contenu WebVTT. Ni le secret ni le corps d'une
 * réponse ne sortent de cette classe.
 */
export class TranscriptionsTeams implements SourceTranscriptions {
  readonly fournisseur = 'teams'
  readonly #o: OptionsTeams
  readonly #fetch: typeof fetch
  #jeton: { valeur: string; expireA: number } | undefined

  constructor(options: OptionsTeams) {
    if (!/^[A-Za-z0-9.-]{1,128}$/.test(options.tenant)) throw new Error('tenant invalide')
    if (!/^[A-Za-z0-9@._-]{1,128}$/.test(options.organisateur)) throw new Error('organisateur invalide')
    this.#o = options
    this.#fetch = options.fetch ?? fetch
  }

  async #obtenirJeton(): Promise<Result<string, ErreurTranscription>> {
    if (this.#jeton !== undefined && this.#jeton.expireA > Date.now() + 60_000) return ok(this.#jeton.valeur)
    try {
      const reponse = await this.#fetch(`${AUTORITE}/${this.#o.tenant}/oauth2/v2.0/token`, {
        method: 'POST',
        redirect: 'error',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: this.#o.clientId,
          client_secret: this.#o.clientSecret.reveler(),
          scope: 'https://graph.microsoft.com/.default',
          grant_type: 'client_credentials',
        }),
        signal: AbortSignal.timeout(this.#o.delaiMs ?? 15_000),
      })
      if (!reponse.ok) return indisponible()
      const corps = (await reponse.json()) as { access_token?: unknown; expires_in?: unknown }
      if (typeof corps.access_token !== 'string' || corps.access_token === '') return indisponible()
      this.#jeton = { valeur: corps.access_token, expireA: Date.now() + (typeof corps.expires_in === 'number' ? corps.expires_in : 300) * 1000 }
      return ok(corps.access_token)
    } catch {
      return indisponible()
    }
  }

  /** GET Graph ; un 401 renouvelle le jeton une fois. */
  async #lire(chemin: string, accepte: string, rejeu = false): Promise<Result<Response, ErreurTranscription>> {
    const jeton = await this.#obtenirJeton()
    if (!jeton.ok) return jeton
    try {
      const reponse = await this.#fetch(`${GRAPH}${chemin}`, {
        method: 'GET',
        redirect: 'error',
        headers: { authorization: `Bearer ${jeton.valeur}`, accept: accepte },
        signal: AbortSignal.timeout(this.#o.delaiMs ?? 15_000),
      })
      if (reponse.ok) return ok(reponse)
      if (reponse.status === 401 && !rejeu) {
        this.#jeton = undefined
        return this.#lire(chemin, accepte, true)
      }
      return erreurDeStatut(reponse.status)
    } catch {
      return indisponible()
    }
  }

  async recuperer(demande: DemandeTranscription): Promise<Result<TranscriptionLue, ErreurTranscription>> {
    if (demande.fournisseur !== 'teams' || !lienReunionValide(demande.reunion)) return refusee()
    const base = `/users/${encodeURIComponent(this.#o.organisateur)}/onlineMeetings`
    const filtre = encodeURIComponent(`JoinWebUrl eq '${demande.reunion.replaceAll("'", "''")}'`)

    const reunions = await this.#lire(`${base}?$filter=${filtre}`, 'application/json')
    if (!reunions.ok) return reunions
    const idReunion = identifiant((await json(reunions.valeur))?.['value'], (e) => e['id'])
    if (idReunion === undefined) return err({ code: 'transcription_introuvable' })

    const liste = await this.#lire(`${base}/${encodeURIComponent(idReunion)}/transcripts`, 'application/json')
    if (!liste.ok) return liste
    const transcripts = (await json(liste.valeur))?.['value']
    const dernier = Array.isArray(transcripts)
      ? (transcripts as unknown[])
          .filter((t): t is Record<string, unknown> => typeof t === 'object' && t !== null && typeof (t as Record<string, unknown>)['id'] === 'string' && IDENTIFIANT.test((t as Record<string, string>)['id'] as string))
          .sort((a, b) => String(b['createdDateTime'] ?? '').localeCompare(String(a['createdDateTime'] ?? '')))[0]
      : undefined
    if (dernier === undefined) return err({ code: 'transcription_introuvable' })
    const idTranscript = dernier['id'] as string

    const contenu = await this.#lire(`${base}/${encodeURIComponent(idReunion)}/transcripts/${encodeURIComponent(idTranscript)}/content?$format=text/vtt`, 'text/vtt')
    if (!contenu.ok) return contenu
    let texte: Result<string, ErreurTranscription>
    try {
      texte = await lireTexteBorne(contenu.valeur)
    } catch {
      return indisponible()
    }
    if (!texte.ok) return texte
    const lu = lireVtt(texte.valeur)
    if (!lu.ok) return lu.erreur.code === 'import_refuse' ? err(lu.erreur) : refusee()
    return ok({ reference: `teams:${idTranscript}`.slice(0, 200), ...lu.valeur })
  }
}

const json = async (reponse: Response): Promise<Record<string, unknown> | undefined> => {
  try {
    const corps: unknown = await reponse.json()
    return typeof corps === 'object' && corps !== null ? (corps as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

/** Premier identifiant bien formé d'une liste : il entre dans un chemin d'URL, donc doit être validé. */
const identifiant = (liste: unknown, lire: (e: Record<string, unknown>) => unknown): string | undefined => {
  if (!Array.isArray(liste)) return undefined
  for (const e of liste as unknown[]) {
    if (typeof e !== 'object' || e === null) continue
    const id = lire(e as Record<string, unknown>)
    if (typeof id === 'string' && IDENTIFIANT.test(id)) return id
  }
  return undefined
}
