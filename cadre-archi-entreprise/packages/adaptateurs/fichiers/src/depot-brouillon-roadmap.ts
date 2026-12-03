import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { BrouillonRoadmap, err, ok, type Result } from '@cadre/domaine'
import type { DepotBrouillonRoadmap, ErreurBrouillon } from '@cadre/application'
import { parse, stringify } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const DELIMITEUR = '---\n'
const TAILLE_MAX = 8 * 1024 * 1024

/**
 * Brouillon de roadmap : `brouillons/roadmap.md` (en-tête YAML `snake_case`). Écriture atomique (temporaire puis `rename`) ; la version
 * remplacée est copiée dans `_historique/BROUILLON-ROADMAP/<version>.md`. Jamais indexé, jamais vu par l'observateur. Chemins fixes :
 * aucune saisie n'entre dans un chemin.
 */
export class DepotBrouillonRoadmapFichiers implements DepotBrouillonRoadmap {
  readonly #racine: string

  constructor(racine: string) {
    this.#racine = racine
  }

  #chemin(): string | null {
    return sousRacine(this.#racine, 'brouillons', 'roadmap.md')
  }

  async lire(): Promise<BrouillonRoadmap | undefined> {
    const chemin = this.#chemin()
    if (chemin === null) return undefined
    try {
      const stat = await lstat(chemin)
      if (!stat.isFile() || stat.size > TAILLE_MAX) return undefined
      const texte = (await readFile(chemin, 'utf8')).replaceAll('\r\n', '\n')
      if (!texte.startsWith(DELIMITEUR)) return undefined
      const fin = texte.indexOf(`\n${DELIMITEUR}`, DELIMITEUR.length - 1)
      if (fin === -1) return undefined
      const lu = BrouillonRoadmap.safeParse(versCamelCase(parse(texte.slice(DELIMITEUR.length, fin + 1), { schema: 'core' })))
      return lu.success ? lu.data : undefined
    } catch {
      return undefined
    }
  }

  async ecrire(brouillon: BrouillonRoadmap, versionAttendue: number): Promise<Result<BrouillonRoadmap, ErreurBrouillon>> {
    const chemin = this.#chemin()
    const dossier = sousRacine(this.#racine, 'brouillons')
    if (chemin === null || dossier === null) return err({ code: 'fichier_invalide', detail: 'chemin_hors_racine' })
    const valide = BrouillonRoadmap.safeParse(brouillon)
    if (!valide.success) return err({ code: 'fichier_invalide', detail: 'schema_invalide' })
    const courant = await this.lire()
    if ((courant?.version ?? 0) !== versionAttendue) return err({ code: 'version_obsolete' })
    await mkdir(dossier, { recursive: true })
    if (courant !== undefined) await this.#archiver(courant)
    const temporaire = `${chemin}.${randomUUID()}.tmp`
    await writeFile(temporaire, `${DELIMITEUR}${stringify(versSnakeCase(valide.data), { schema: 'core', lineWidth: 0 })}${DELIMITEUR}`, { encoding: 'utf8', flag: 'wx' })
    await rename(temporaire, chemin)
    return ok(valide.data)
  }

  async supprimer(): Promise<void> {
    const courant = await this.lire()
    const chemin = this.#chemin()
    if (courant === undefined || chemin === null) return
    await this.#archiver(courant)
    await rm(chemin, { force: true })
  }

  async #archiver(b: BrouillonRoadmap): Promise<void> {
    const dossier = sousRacine(this.#racine, '_historique', 'BROUILLON-ROADMAP')
    if (dossier === null) return
    await mkdir(dossier, { recursive: true })
    await writeFile(`${dossier}/${String(b.version).padStart(6, '0')}.md`, `${DELIMITEUR}${stringify(versSnakeCase(b), { schema: 'core', lineWidth: 0 })}${DELIMITEUR}`, 'utf8')
  }
}
