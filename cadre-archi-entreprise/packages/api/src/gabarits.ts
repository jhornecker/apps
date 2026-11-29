import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { LANGUES, NOMS_GABARITS, type FabriqueGabarits } from '@cadre/application'

/** Écrit tous les gabarits sous `<dossier>/<langue>/<gabarit>.xlsx` ; retourne les chemins écrits. */
export const ecrireGabarits = async (fabrique: FabriqueGabarits, dossier: string): Promise<string[]> => {
  const chemins: string[] = []
  for (const langue of LANGUES) {
    await mkdir(join(dossier, langue), { recursive: true })
    for (const nom of NOMS_GABARITS) {
      const chemin = join(dossier, langue, `${nom}.xlsx`)
      await writeFile(chemin, fabrique.produire(nom, langue))
      chemins.push(chemin)
    }
  }
  return chemins
}
