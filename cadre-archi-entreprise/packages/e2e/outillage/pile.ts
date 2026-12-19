import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { request } from '@playwright/test'
import {
  DOSSIER_BANC, ENV_IDENTITE, ETAT_SESSION, FRONT_CONSTRUIT, PORT_FACTICES, PORT_FRONT, PORT_RENDU, PYTHON_RENDU, RACINE, URL_API, URL_FRONT, URL_RENDU,
} from './environnement.ts'
import { demarrerFactices } from './factices.ts'
import { arreterApi } from './jeu.ts'
import { attendreUrl, lancer, repond } from './processus.ts'

/**
 * Pile du banc (`globalSetup` de Playwright) : services factices, service de rendu Python, front construit (BFF en session d'essai),
 * puis une session Architecte enregistrée pour tous les parcours. L'API, elle, est (re)lancée avant chaque fichier (`rechargerJeu`).
 * Rend la fonction d'arrêt (`globalTeardown`).
 */
export default async function pile(): Promise<() => Promise<void>> {
  for (const [nom, chemin] of [['front', FRONT_CONSTRUIT]] as const) {
    if (!existsSync(chemin)) throw new Error(`${nom} non construit (${chemin}) : lancez \`pnpm e2e\` depuis la racine, qui construit avant de jouer.`)
  }
  for (const [nom, url, variable] of [['front', URL_FRONT, 'CADRE_E2E_PORT'], ['API', URL_API, 'CADRE_E2E_PORT_API'], ['rendu', URL_RENDU, 'CADRE_E2E_PORT_RENDU']] as const) {
    if (await repond(url)) throw new Error(`Le port du ${nom} d'essai (${url}) est déjà occupé : arrêtez ce service ou réglez ${variable}.`)
  }
  rmSync(join(DOSSIER_BANC, 'journaux'), { recursive: true, force: true })
  mkdirSync(DOSSIER_BANC, { recursive: true })
  const journaux = join(DOSSIER_BANC, 'journaux')

  const factices = await demarrerFactices(PORT_FACTICES)
  const rendu = lancer(PYTHON_RENDU, ['-m', 'uvicorn', 'rendu.app:app', '--host', '127.0.0.1', '--port', String(PORT_RENDU)], {
    cwd: join(RACINE, 'services', 'rendu-python'),
    env: { PATH: process.env['PATH'], HOME: process.env['HOME'] },
    journal: join(journaux, 'rendu.log'),
  })
  const front = lancer(process.execPath, [FRONT_CONSTRUIT], {
    cwd: join(RACINE, 'packages', 'front'),
    env: {
      PATH: process.env['PATH'],
      HOME: process.env['HOME'],
      ...ENV_IDENTITE,
      PORT: String(PORT_FRONT),
      NUXT_API_URL: URL_API,
      // Session d'essai : le BFF joue l'émetteur OIDC (aucun IdP, aucune saisie d'identifiant). Refusée en production par le BFF lui-même.
      CADRE_SESSION_ESSAI: 'actif',
      CADRE_OIDC_CLIENT_ID: 'cadre-essai',
      CADRE_OIDC_CLIENT_SECRET: 'essai-sans-secret',
      // Clé de session tirée à chaque passage : jamais écrite, jamais versionnée.
      CADRE_SESSION_CLE: randomBytes(32).toString('base64url'),
    },
    journal: join(journaux, 'front.log'),
  })
  // Si le processus du banc s'arrête brutalement, ses services ne lui survivent pas.
  const tuer = (): void => {
    front.kill('SIGTERM')
    rendu.kill('SIGTERM')
  }
  process.once('exit', tuer)
  const arreter = async (): Promise<void> => {
    process.off('exit', tuer)
    await arreterApi()
    front.kill('SIGTERM')
    rendu.kill('SIGTERM')
    await new Promise<void>((ok) => factices.close(() => ok()))
  }
  try {
    await Promise.all([attendreUrl('rendu', `${URL_RENDU}/sante`, 60_000, rendu), attendreUrl('front', `${URL_FRONT}/auth/essai/jwks`, 60_000, front)])
    // Session Architecte : posée par le BFF en mode essai, gardée pour tous les parcours (les sessions vivent dans le BFF, qui ne redémarre pas).
    const contexte = await request.newContext({ baseURL: URL_FRONT })
    const r = await contexte.get('/auth/essai/session?role=architecte', { maxRedirects: 0 })
    if (r.status() !== 302) throw new Error(`session d'essai refusée (${String(r.status())})`)
    await contexte.storageState({ path: ETAT_SESSION })
    await contexte.dispose()
  } catch (e) {
    await arreter()
    throw e
  }
  return arreter
}
