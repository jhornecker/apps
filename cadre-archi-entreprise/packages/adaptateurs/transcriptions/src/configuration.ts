import { decrireErreurConfiguration, lireParametres, type Configuration, type DefParametre, type SourcesTranscriptions } from '@cadre/application'
import { FOURNISSEURS_TRANSCRIPTION, type FournisseurTranscription } from '@cadre/domaine'
import { TranscriptionsManuelle } from './manuelle.ts'
import { TranscriptionsPlaudMcp, urlMcpValide } from './plaud.ts'
import { TranscriptionsTeams } from './teams.ts'

const TEAMS: readonly DefParametre[] = [
  { nom: 'CADRE_TEAMS_TENANT', obligatoire: true, valider: (v) => (/^[A-Za-z0-9.-]{1,128}$/.test(v) ? undefined : 'tenant attendu') },
  { nom: 'CADRE_TEAMS_CLIENT_ID', obligatoire: true },
  { nom: 'CADRE_TEAMS_CLIENT_SECRET', obligatoire: true, secret: true },
  { nom: 'CADRE_TEAMS_ORGANISATEUR', obligatoire: true, valider: (v) => (/^[A-Za-z0-9@._-]{1,128}$/.test(v) ? undefined : 'identifiant ou adresse attendu') },
]
const PLAUD: readonly DefParametre[] = [
  { nom: 'CADRE_PLAUD_MCP_URL', obligatoire: true, valider: (v) => (urlMcpValide(v) ? undefined : 'URL https sans identifiants attendue') },
  { nom: 'CADRE_PLAUD_MCP_JETON', obligatoire: true, secret: true },
  { nom: 'CADRE_PLAUD_MCP_OUTIL', defaut: 'get_transcript', valider: (v) => (/^[A-Za-z0-9_.-]{1,64}$/.test(v) ? undefined : 'nom d\'outil attendu') },
]

export type ConfigurationTranscriptions = { readonly sources: SourcesTranscriptions; readonly defaut: FournisseurTranscription }

/**
 * Compose les sources. Le dépôt manuel est toujours disponible ; Teams l'est si `CADRE_TEAMS_TENANT` est renseigné, Plaud
 * MCP si `CADRE_PLAUD_MCP_URL` l'est (option). Une configuration incomplète lève une erreur lisible, sans valeur.
 * Le fournisseur par défaut est Teams (`CADRE_TRANSCRIPTIONS_DEFAUT`), ou le dépôt manuel quand il n'est pas configuré.
 */
export const creerSourcesTranscriptions = async (configuration: Configuration, fetchImpl?: typeof fetch): Promise<ConfigurationTranscriptions> => {
  const sources: { -readonly [K in FournisseurTranscription]?: SourcesTranscriptions[K] } = { manuel: new TranscriptionsManuelle() }
  const option = fetchImpl === undefined ? {} : { fetch: fetchImpl }
  if ((await configuration.lire('CADRE_TEAMS_TENANT')) !== undefined) {
    const r = await lireParametres(configuration, TEAMS)
    if (!r.ok) throw new Error(decrireErreurConfiguration(r.erreur))
    const p = r.valeur
    sources.teams = new TranscriptionsTeams({
      tenant: p.texte('CADRE_TEAMS_TENANT'), clientId: p.texte('CADRE_TEAMS_CLIENT_ID'), clientSecret: p.secret('CADRE_TEAMS_CLIENT_SECRET'), organisateur: p.texte('CADRE_TEAMS_ORGANISATEUR'), ...option,
    })
  }
  if ((await configuration.lire('CADRE_PLAUD_MCP_URL')) !== undefined) {
    const r = await lireParametres(configuration, PLAUD)
    if (!r.ok) throw new Error(decrireErreurConfiguration(r.erreur))
    const p = r.valeur
    sources.plaud = new TranscriptionsPlaudMcp({ url: p.texte('CADRE_PLAUD_MCP_URL'), jeton: p.secret('CADRE_PLAUD_MCP_JETON'), outil: p.texte('CADRE_PLAUD_MCP_OUTIL'), ...option })
  }
  const voulu = (await configuration.lire('CADRE_TRANSCRIPTIONS_DEFAUT')) ?? 'teams'
  if (!(FOURNISSEURS_TRANSCRIPTION as readonly string[]).includes(voulu)) throw new Error(`Configuration invalide : CADRE_TRANSCRIPTIONS_DEFAUT doit valoir ${FOURNISSEURS_TRANSCRIPTION.join(', ')}.`)
  const defaut = (voulu as FournisseurTranscription) in sources ? (voulu as FournisseurTranscription) : 'manuel'
  return { sources, defaut }
}
