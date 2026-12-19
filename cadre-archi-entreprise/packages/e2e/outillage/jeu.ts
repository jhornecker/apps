import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DOSSIER_API, DOSSIER_BANC, envApi, FICHIER_PID_API, JEU_REFERENCE, URL_API } from './environnement.ts'
import { arreterPid, attendreUrl, lancer, repond } from './processus.ts'

/** Arrête l'API lancée par un chargement précédent (même si le processus de test qui l'a lancée n'existe plus). */
export const arreterApi = async (): Promise<void> => {
  if (!existsSync(FICHIER_PID_API)) return
  const pid = Number(readFileSync(FICHIER_PID_API, 'utf8'))
  if (Number.isInteger(pid) && pid > 0) await arreterPid(pid)
  rmSync(FICHIER_PID_API, { force: true })
}

let compteur = 0

/**
 * Recharge le jeu de données fictif avant un fichier de parcours : copie du jeu de référence du dépôt dans un dossier neuf, puis
 * (re)démarrage de l'API pointée dessus (`CADRE_REFERENTIEL`). Chaque fichier part donc du même état, quel que soit l'ordre.
 * Ce chemin sera remplacé par `pnpm jdd:charger` après la bascule du stockage en SQLite (TECH-E03).
 */
export const rechargerJeu = async (): Promise<void> => {
  await arreterApi()
  if (await repond(`${URL_API}/sante`)) throw new Error(`Le port de l'API d'essai (${URL_API}) est occupé par un autre processus : réglez CADRE_E2E_PORT_API.`)
  compteur += 1
  const dossier = join(DOSSIER_BANC, `jeu-${String(process.pid)}-${String(compteur)}`)
  mkdirSync(DOSSIER_BANC, { recursive: true })
  // Les chargements précédents (API arrêtée) ne servent plus : effacés.
  for (const ancien of readdirSync(DOSSIER_BANC)) if (ancien.startsWith('jeu-')) rmSync(join(DOSSIER_BANC, ancien), { recursive: true, force: true })
  mkdirSync(dossier, { recursive: true })
  cpSync(JEU_REFERENCE, join(dossier, 'referentiel'), { recursive: true })
  const api = lancer(process.execPath, ['--import', 'tsx', '--import', './dev/md-texte.mjs', 'src/main.ts'], { cwd: DOSSIER_API, env: envApi(dossier), journal: join(DOSSIER_BANC, 'journaux', 'api.log') })
  if (api.pid === undefined) throw new Error('API non lancée')
  writeFileSync(FICHIER_PID_API, String(api.pid))
  api.unref()
  await attendreUrl('API', `${URL_API}/sante`, 60_000, api)
}
