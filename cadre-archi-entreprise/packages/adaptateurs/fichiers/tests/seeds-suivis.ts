import { execFileSync } from 'node:child_process'
import { cp, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Jeu de démonstration versionné (`seeds/referentiel`). */
export const SEEDS = fileURLToPath(new URL('../../../../seeds/referentiel', import.meta.url))

/** Fichiers de `seeds/referentiel/` suivis par Git ; `undefined` hors d'un dépôt Git. */
const fichiersSuivis = (): string[] | undefined => {
  try {
    const sortie = execFileSync('git', ['ls-files', '-z', '--', '.'], { cwd: SEEDS, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return sortie.split('\0').filter((f) => f !== '')
  } catch {
    return undefined
  }
}

/**
 * Copie le jeu de démonstration dans `cible`, en ne prenant que les fichiers suivis par Git : une seed locale non suivie
 * (déposée sur le poste du développeur) ne fausse pas les comptages des tests (TECH-E02-F01). Hors de Git, tout le dossier est copié.
 */
export const copierSeedsSuivis = async (cible: string): Promise<void> => {
  const suivis = fichiersSuivis()
  if (suivis === undefined) {
    await cp(SEEDS, cible, { recursive: true })
    return
  }
  for (const f of suivis) {
    await mkdir(dirname(join(cible, f)), { recursive: true })
    await cp(join(SEEDS, f), join(cible, f))
  }
}
