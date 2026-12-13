import { mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createHash, randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FastifyInstance, LightMyRequestResponse } from 'fastify'
import { applicationsMemoire } from '../annuaire/applications-memoire.ts'
import type { ApplicationsEntra } from '../annuaire/applications.ts'
import { annuaireMemoire, type AnnuaireMemoire } from '../annuaire/memoire.ts'
import { construireApp } from '../app.ts'
import { lireConfig, type Config } from '../config.ts'
import { journalFichier, type Journal } from '../journal.ts'
import type { FournisseurOidc, Revendications } from '../oidc.ts'
import { sceller, type Session } from '../session.ts'
import type { Executeur, OptionsCommande } from '../spawner.ts'

/** Outils de test : registre temporaire, exécuteur factice (aucun sops réel), horloge figée, aucun réseau. */

export const SECRET_OIDC = 'secret-oidc-hub-essai-7f3a'
export const SECRET_IA = 'cle-ia-hub-essai-9c1d'
export const MAINTENANT = new Date('2026-12-11T14:32:00.000Z')

export type AppelExecuteur = { commande: string; args: readonly string[]; options: OptionsCommande | undefined }

export type Banc = {
  readonly racine: string
  readonly config: Config
  readonly app: FastifyInstance
  readonly appels: AppelExecuteur[]
  readonly annuaire: AnnuaireMemoire
  readonly applications: ApplicationsEntra
  readonly journal: Journal
  readonly session: Session
  readonly cookie: string
  /** Requête d'un opérateur connecté. */
  readonly get: (url: string) => Promise<LightMyRequestResponse>
  readonly post: (url: string, champs: Record<string, string | readonly string[]>, avecCsrf?: boolean) => Promise<LightMyRequestResponse>
}

export const envDeBase = (racine: string): Record<string, string> => ({
  CADRE_HUB_AUTH: 'oidc',
  CADRE_HUB_OIDC_ISSUER: 'https://idp.exemple/operateurs',
  CADRE_HUB_OIDC_CLIENT_ID: 'hub-essai',
  CADRE_HUB_OIDC_CLIENT_SECRET: 'secret-client-oidc-du-hub',
  CADRE_HUB_SESSION_CLE: 'cle-de-session-du-hub-pour-les-essais-0123456789',
  CADRE_HUB_ANNUAIRE: 'memoire',
  CADRE_HUB_CIAM_ISSUER: 'https://login.exemple/ciam/v2.0',
  CADRE_HUB_VERSION_CIBLE: '2026.12.18',
  CADRE_HUB_URL_PUBLIQUE: 'https://hub.exemple.fr',
  CADRE_SPAWNER_RACINE: racine,
})

export const executeurFactice = (appels: AppelExecuteur[], echoue = false): Executeur => (commande, args, options) => {
  appels.push({ commande, args, options })
  if (commande === 'sops' && args[0] === '-e') {
    if (echoue) return Promise.resolve({ code: 1, sortie: '', erreur: 'échec simulé' })
    // Le clair est dans le fichier temporaire (dernier argument) : on l'expose comme `entree` pour les assertions.
    const clair = readFileSync(String(args[args.length - 1]), 'utf8')
    appels[appels.length - 1] = { commande, args, options: { ...options, entree: clair } }
    return Promise.resolve({ code: 0, sortie: `sops:\n  chiffre: oui\n${clair.replace(/: .*/g, ': ENC[AES256_GCM,data:abc]')}`, erreur: '' })
  }
  return Promise.resolve({ code: 1, sortie: '', erreur: 'commande inattendue' })
}

export const fiche = (code: string, domaines: readonly string[], extra = ''): string => `code: ${code}
nom: Client ${code}
version: 2026.12.11
url: https://${code}.cadre.exemple.fr
idp:
  issuer: https://login.exemple/ciam/v2.0
  client_id: cadre-${code}
  audience: cadre-${code}-api
  claim_groupes: roles
  groupes: { architecte: [architecte], decideur: [decideur], porteur: [porteur], lecteur: [lecteur] }
domaines_autorises: [${domaines.join(', ')}]
${extra}`

/** Dépose un client dans le registre (ce que fait le hub ou le spawner) ; retourne son jeton d'API s'il en a un. */
export const poserClient = (racine: string, code: string, domaines: readonly string[], opts: { extra?: string; etat?: unknown } = {}): string => {
  const dossier = join(racine, 'clients', code)
  mkdirSync(dossier, { recursive: true })
  writeFileSync(join(dossier, 'client.yaml'), fiche(code, domaines, opts.extra ?? ''))
  const jeton = randomBytes(32).toString('base64url')
  writeFileSync(join(dossier, 'jeton-hub.sha256'), `${createHash('sha256').update(jeton).digest('hex')}\n`)
  if (opts.etat !== undefined) writeFileSync(join(dossier, 'etat.json'), JSON.stringify(opts.etat))
  return jeton
}

export type OptionsBanc = { readonly applications?: ApplicationsEntra; readonly sopsEchoue?: boolean }

export const creerBanc = async (surcharge: Record<string, string> = {}, oidc?: FournisseurOidc, options: OptionsBanc = {}): Promise<Banc> => {
  const racine = mkdtempSync(join(tmpdir(), 'cadre-hub-'))
  const config = lireConfig({ ...envDeBase(racine), ...surcharge })
  const appels: AppelExecuteur[] = []
  const annuaire = annuaireMemoire()
  const journal = journalFichier(racine, () => MAINTENANT)
  const applications = options.applications ?? applicationsMemoire(annuaire, () => MAINTENANT)
  const app = await construireApp({ config, executeur: executeurFactice(appels, options.sopsEchoue === true), annuaire, applications, journal, ...(oidc !== undefined ? { oidc } : {}), maintenant: () => MAINTENANT })
  const session: Session = { sub: 'op-1', nom: 'Camille Durand', groupe: 'cadre-operateurs', exp: Math.floor(MAINTENANT.getTime() / 1000) + 3600, csrf: 'jeton-csrf-de-la-session-essai' }
  const cookie = `__Host-cadre-hub=${sceller(session, config.cleSession)}`
  return {
    racine,
    config,
    app,
    appels,
    annuaire,
    applications,
    journal,
    session,
    cookie,
    get: (url) => app.inject({ method: 'GET', url, headers: { cookie } }),
    post: (url, champs, avecCsrf = true) => {
      const p = new URLSearchParams()
      if (avecCsrf) p.append('_csrf', session.csrf)
      for (const [k, v] of Object.entries(champs)) for (const x of typeof v === 'string' ? [v] : v) p.append(k, x)
      return app.inject({ method: 'POST', url, headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, payload: p.toString() })
    },
  }
}

/** Tous les fichiers sous `dossier`, avec leur contenu (texte) : pour prouver qu'un secret n'est écrit nulle part. */
export const toutLeContenu = (dossier: string): string => {
  let sortie = ''
  const parcourir = (d: string): void => {
    for (const nom of readdirSync(d)) {
      const chemin = join(d, nom)
      if (statSync(chemin).isDirectory()) parcourir(chemin)
      else sortie += `\n#### ${chemin}\n${readFileSync(chemin, 'utf8')}`
    }
  }
  parcourir(dossier)
  return sortie
}

export const oidcFactice = (claims: Revendications | Error): FournisseurOidc => ({
  urlAutorisation: ({ state }) => Promise.resolve(new URL(`https://idp.exemple/operateurs/authorize?state=${state}`)),
  echanger: () => (claims instanceof Error ? Promise.reject(claims) : Promise.resolve(claims)),
})

/** Retire la seule balise script admise (le fichier du hub, même origine) : tout autre `<script` reste une faute. */
export const sansScriptHub = (html: string): string => html.replaceAll('<script src="/hub.js" defer></script>', '')
