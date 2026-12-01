import { decrireErreurConfiguration, lireParametres, type Configuration, type DefParametre, type Notification } from '@cadre/application'
import { NotificationGraph } from './graph.ts'
import { NotificationSmtp } from './smtp.ts'

const adresse = (v: string): string | undefined => (v.length <= 254 && /^[^\s<>,;@]+@[^\s<>,;@]+\.[^\s<>,;@]+$/.test(v) ? undefined : 'adresse attendue')
const entier = (v: string): string | undefined => (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 65535 ? undefined : 'port attendu')

/** `aucun` : pas d'envoi (les alertes ne partent pas, rien d'autre ne change). */
export const MODES_NOTIFICATION = ['aucun', 'graph', 'smtp'] as const

const GRAPH: readonly DefParametre[] = [
  { nom: 'CADRE_GRAPH_TENANT', obligatoire: true, valider: (v) => (/^[A-Za-z0-9.-]{1,128}$/.test(v) ? undefined : 'tenant attendu') },
  { nom: 'CADRE_GRAPH_CLIENT_ID', obligatoire: true },
  { nom: 'CADRE_GRAPH_CLIENT_SECRET', obligatoire: true, secret: true },
  { nom: 'CADRE_NOTIFICATION_EXPEDITEUR', obligatoire: true, valider: adresse },
]
const SMTP: readonly DefParametre[] = [
  { nom: 'CADRE_SMTP_HOTE', obligatoire: true },
  { nom: 'CADRE_SMTP_PORT', defaut: '587', valider: entier },
  { nom: 'CADRE_SMTP_TLS_IMPLICITE', defaut: 'false', valider: (v) => (v === 'true' || v === 'false' ? undefined : 'true ou false') },
  { nom: 'CADRE_SMTP_UTILISATEUR' },
  { nom: 'CADRE_SMTP_MOT_DE_PASSE', secret: true },
  { nom: 'CADRE_NOTIFICATION_EXPEDITEUR', obligatoire: true, valider: adresse },
]

/**
 * Construit l'adaptateur choisi par `CADRE_NOTIFICATION_MODE` (`aucun` par défaut). Une configuration incomplète lève
 * une erreur de démarrage lisible, sans valeur de paramètre.
 */
export const creerNotification = async (configuration: Configuration, fetchImpl?: typeof fetch): Promise<Notification | undefined> => {
  const mode = (await configuration.lire('CADRE_NOTIFICATION_MODE')) ?? 'aucun'
  if (mode === 'aucun') return undefined
  if (mode !== 'graph' && mode !== 'smtp') throw new Error(`Configuration invalide : CADRE_NOTIFICATION_MODE doit valoir ${MODES_NOTIFICATION.join(', ')}.`)
  const r = await lireParametres(configuration, mode === 'graph' ? GRAPH : SMTP)
  if (!r.ok) throw new Error(decrireErreurConfiguration(r.erreur))
  const p = r.valeur
  if (mode === 'graph') {
    return new NotificationGraph({
      tenant: p.texte('CADRE_GRAPH_TENANT'),
      clientId: p.texte('CADRE_GRAPH_CLIENT_ID'),
      clientSecret: p.secret('CADRE_GRAPH_CLIENT_SECRET'),
      expediteur: p.texte('CADRE_NOTIFICATION_EXPEDITEUR'),
      ...(fetchImpl === undefined ? {} : { fetch: fetchImpl }),
    })
  }
  const utilisateur = p.optionnel('CADRE_SMTP_UTILISATEUR')
  const motDePasse = p.optionnel('CADRE_SMTP_MOT_DE_PASSE') === undefined ? undefined : p.secret('CADRE_SMTP_MOT_DE_PASSE')
  return new NotificationSmtp({
    hote: p.texte('CADRE_SMTP_HOTE'),
    port: Number(p.texte('CADRE_SMTP_PORT')),
    tlsImplicite: p.texte('CADRE_SMTP_TLS_IMPLICITE') === 'true',
    expediteur: p.texte('CADRE_NOTIFICATION_EXPEDITEUR'),
    ...(utilisateur === undefined ? {} : { utilisateur }),
    ...(motDePasse === undefined ? {} : { motDePasse }),
  })
}
