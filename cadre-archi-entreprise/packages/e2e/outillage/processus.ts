import { spawn, type ChildProcess } from 'node:child_process'
import { createWriteStream, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

/** Attend qu'une URL réponde 200 (service démarré) ; échoue après `delaiMs` avec le nom du service. */
export const attendreUrl = async (nom: string, url: string, delaiMs = 60_000, processus?: ChildProcess): Promise<void> => {
  const fin = Date.now() + delaiMs
  while (Date.now() < fin) {
    if (processus?.exitCode !== null && processus?.exitCode !== undefined) throw new Error(`${nom} s'est arrêté au démarrage (code ${String(processus.exitCode)})`)
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) })
      if (r.ok) return
    } catch {
      // Pas encore prêt.
    }
    await new Promise((ok) => setTimeout(ok, 150))
  }
  throw new Error(`${nom} ne répond pas sur ${url} après ${String(delaiMs)} ms`)
}

/** Vrai si quelque chose écoute déjà sur l'URL (port occupé par un autre service). */
export const repond = async (url: string): Promise<boolean> => {
  try {
    await fetch(url, { signal: AbortSignal.timeout(1000) })
    return true
  } catch {
    return false
  }
}

/** Lance un processus dont la sortie va dans un journal (joint au rapport en cas d'échec). */
export const lancer = (commande: string, args: readonly string[], options: { cwd: string; env: NodeJS.ProcessEnv; journal: string }): ChildProcess => {
  mkdirSync(dirname(options.journal), { recursive: true })
  const sortie = createWriteStream(options.journal, { flags: 'a' })
  const p = spawn(commande, [...args], { cwd: options.cwd, env: options.env, stdio: ['ignore', 'pipe', 'pipe'] })
  p.stdout?.pipe(sortie)
  p.stderr?.pipe(sortie)
  return p
}

/** Arrête un processus par son identifiant (SIGTERM puis SIGKILL) et attend sa fin. */
export const arreterPid = async (pid: number): Promise<void> => {
  const vivant = (): boolean => {
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  }
  if (!vivant()) return
  try {
    process.kill(pid, 'SIGTERM')
  } catch {
    return
  }
  const fin = Date.now() + 5000
  while (vivant() && Date.now() < fin) await new Promise((ok) => setTimeout(ok, 50))
  if (vivant()) {
    try {
      process.kill(pid, 'SIGKILL')
    } catch {
      // Déjà parti.
    }
  }
}
