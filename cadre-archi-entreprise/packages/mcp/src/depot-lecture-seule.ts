import { type Objet, type ObjetId, type Result } from '@cadre/domaine'
import type { DepotObjets, ErreurStockage, Version } from '@cadre/application'

/**
 * Dépôt en **lecture seule** : le serveur MCP n'a aucune raison d'écrire. En plus de n'exposer aucun outil d'écriture, toute
 * tentative d'écriture par le dépôt est un défaut du programme (exception), jamais une écriture silencieuse.
 */
export class DepotLectureSeule implements DepotObjets {
  readonly #depot: DepotObjets
  constructor(depot: DepotObjets) {
    this.#depot = depot
  }
  lire(id: ObjetId): Promise<Result<Objet, ErreurStockage>> {
    return this.#depot.lire(id)
  }
  lister(type: Parameters<DepotObjets['lister']>[0]): Promise<readonly Objet[]> {
    return this.#depot.lister(type)
  }
  versions(id: ObjetId): Promise<readonly Version[]> {
    return this.#depot.versions(id)
  }
  lireVersion(id: ObjetId, ref: string): Promise<Result<Objet, ErreurStockage>> {
    return this.#depot.lireVersion(id, ref)
  }
  ecrire(): Promise<Result<Objet, ErreurStockage>> {
    return Promise.reject(new Error('dépôt en lecture seule'))
  }
  supprimer(): Promise<Result<void, ErreurStockage>> {
    return Promise.reject(new Error('dépôt en lecture seule'))
  }
  enregistrerModificationExterne(): Promise<boolean> {
    return Promise.reject(new Error('dépôt en lecture seule'))
  }
}

