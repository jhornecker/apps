import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Jeu de démonstration produit par le générateur versionné (`scripts/generer-seeds.ts`) dans un dossier temporaire.
 * Les tests lisent ce jeu, jamais `seeds/referentiel/` du poste : un fichier ajouté en local (un autre jeu décompressé, par exemple)
 * ne change donc pas leur résultat (TECH-E02-F01). Le dossier est généré une fois par fichier de test.
 */
const racineApi = fileURLToPath(new URL('..', import.meta.url))
let enCours: Promise<string> | undefined

export const genererSeedsTemporaires = (): Promise<string> => {
  enCours ??= (async () => {
    const sortie = await mkdtemp(join(tmpdir(), 'cadre-seeds-generes-'))
    execFileSync(process.execPath, ['--import', 'tsx', 'scripts/generer-seeds.ts'], {
      cwd: racineApi, env: { ...process.env, CADRE_SEEDS_SORTIE: sortie }, stdio: 'pipe', timeout: 60_000,
    })
    process.once('exit', () => { void rm(sortie, { recursive: true, force: true }) })
    return sortie
  })()
  return enCours
}
