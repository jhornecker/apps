import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Ports et chemins du banc. Surchargeables (un poste où `pnpm dev` occupe déjà 3000 lance `CADRE_E2E_PORT=3100 pnpm e2e`). */
const entier = (nom: string, defaut: number): number => {
  const v = Number(process.env[nom] ?? '')
  return Number.isInteger(v) && v > 0 ? v : defaut
}

export const RACINE = resolve(fileURLToPath(new URL('../../..', import.meta.url)))
export const PORT_FRONT = entier('CADRE_E2E_PORT', 3000)
export const PORT_API = entier('CADRE_E2E_PORT_API', 4010)
export const PORT_FACTICES = entier('CADRE_E2E_PORT_FACTICES', 4110)
export const PORT_RENDU = entier('CADRE_E2E_PORT_RENDU', 8010)

export const URL_FRONT = `http://localhost:${String(PORT_FRONT)}`
export const URL_API = `http://127.0.0.1:${String(PORT_API)}`
export const URL_FACTICES = `http://127.0.0.1:${String(PORT_FACTICES)}`
export const URL_RENDU = `http://127.0.0.1:${String(PORT_RENDU)}`
/** Émetteur OIDC joué par le BFF en session d'essai (voir `packages/front/server/bff/session-essai.ts`). */
export const EMETTEUR_ESSAI = `${URL_FRONT}/auth/essai`
export const AUDIENCE_ESSAI = 'cadre-essai'

/** Jeu fictif de référence du dépôt (Distrinova) : copié tel quel avant chaque fichier de parcours. */
export const JEU_REFERENCE = join(RACINE, 'seeds', 'referentiel')
/** Dossier de travail du banc : un sous-dossier par chargement du jeu, effacé au chargement suivant. */
export const DOSSIER_BANC = process.env['CADRE_E2E_DOSSIER'] ?? join(tmpdir(), 'cadre-e2e')
export const FICHIER_PID_API = join(DOSSIER_BANC, 'api.pid')
export const ETAT_SESSION = join(DOSSIER_BANC, 'session-architecte.json')

/** L'API tourne depuis ses sources (tsx, comme `pnpm dev`) : ses dépendances natives (better-sqlite3) se résolvent depuis son paquet. */
export const DOSSIER_API = join(RACINE, 'packages', 'api')
export const FRONT_CONSTRUIT = join(RACINE, 'packages', 'front', '.output', 'server', 'index.mjs')

/** Python du service de rendu : `CADRE_E2E_PYTHON`, sinon l'environnement virtuel du service s'il existe, sinon `python3`. */
export const PYTHON_RENDU = (() => {
  const venv = join(RACINE, 'services', 'rendu-python', '.venv', 'bin', 'python')
  return process.env['CADRE_E2E_PYTHON'] ?? (existsSync(venv) ? venv : 'python3')
})()

/** Variables communes à l'API et au BFF : l'émetteur d'essai, l'audience et les groupes de chaque rôle. */
export const ENV_IDENTITE: Readonly<Record<string, string>> = {
  CADRE_URL_PUBLIQUE: URL_FRONT,
  CADRE_OIDC_ISSUER: EMETTEUR_ESSAI,
  CADRE_OIDC_AUDIENCE: AUDIENCE_ESSAI,
  CADRE_GROUPES_ARCHITECTE: 'cadre-essai-architecte',
  CADRE_GROUPES_DECIDEUR: 'cadre-essai-decideur',
  CADRE_GROUPES_PORTEUR: 'cadre-essai-porteur',
  CADRE_GROUPES_LECTEUR: 'cadre-essai-lecteur',
  CADRE_GROUPES_RESPONSABLE_PRODUCTION: 'cadre-essai-responsable_production',
}

/** Environnement de l'API pour un référentiel donné : tout est sous le dossier du chargement, rien ne sort du poste. */
export const envApi = (dossier: string): NodeJS.ProcessEnv => ({
  PATH: process.env['PATH'],
  HOME: process.env['HOME'],
  NODE_ENV: 'test',
  ...ENV_IDENTITE,
  CADRE_API_HOTE: '127.0.0.1',
  CADRE_API_PORT: String(PORT_API),
  CADRE_REFERENTIEL: join(dossier, 'referentiel'),
  CADRE_INDEX: join(dossier, 'index', 'index.db'),
  CADRE_PREPARATION: join(dossier, 'preparation'),
  CADRE_TRACES_IA: join(dossier, 'traces', 'ia.jsonl'),
  CADRE_CONVERSATIONS: join(dossier, 'conversations'),
  CADRE_LOTS: join(dossier, 'lots'),
  CADRE_RENDU_URL: URL_RENDU,
  // Toutes les extensions, comme sur les postes des passes de test (la vue « Coût × valeur » lit le budget).
  CADRE_EXTENSIONS: 'architecture,capacite,budget',
  // Assistant factice : un faux fournisseur « compatible OpenAI » sur le poste, scripté (outillage/factices.ts). Aucun appel à un vrai modèle.
  CADRE_ASSISTANT_FOURNISSEUR: 'openai',
  CADRE_ASSISTANT_URL: `${URL_FACTICES}/v1`,
  CADRE_ASSISTANT_MODELE: 'factice',
  CADRE_ASSISTANT_DELAI_MS: '20000',
  // endoflife.date : miroir factice sur le poste (aucun appel sortant).
  CADRE_ENDOFLIFE: 'actif',
  CADRE_ENDOFLIFE_URL: URL_FACTICES,
  CADRE_NOTIFICATIONS_INTERVALLE_MIN: '0',
  CADRE_DEBIT_MAX: '100000',
  CADRE_JOURNAL_NIVEAU: 'avertissement',
})
