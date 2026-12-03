import { err, ok, type BrouillonRoadmap, type Result } from '@cadre/domaine'
import type { DepotBrouillonRoadmap, ErreurBrouillon } from '../ports/depot-brouillon-roadmap.ts'

const copie = <T>(d: T): T => JSON.parse(JSON.stringify(d)) as T

/** Brouillon de roadmap en mémoire (tests) : copie à l'écriture et à la lecture, version optimiste. */
export class DepotBrouillonRoadmapMemoire implements DepotBrouillonRoadmap {
  #courant: BrouillonRoadmap | undefined
  readonly historique: BrouillonRoadmap[] = []

  async lire(): Promise<BrouillonRoadmap | undefined> {
    return this.#courant === undefined ? undefined : copie(this.#courant)
  }

  async ecrire(brouillon: BrouillonRoadmap, versionAttendue: number): Promise<Result<BrouillonRoadmap, ErreurBrouillon>> {
    if ((this.#courant?.version ?? 0) !== versionAttendue) return err({ code: 'version_obsolete' })
    if (this.#courant !== undefined) this.historique.push(this.#courant)
    this.#courant = copie(brouillon)
    return ok(copie(brouillon))
  }

  async supprimer(): Promise<void> {
    if (this.#courant !== undefined) this.historique.push(this.#courant)
    this.#courant = undefined
  }
}
