import type { Result } from '@cadre/domaine'

/** Un use case : une commande ou une requête, entrée et sortie typées, erreur métier retournée. */
export type UseCase<Entree, Sortie, Erreur> = (entree: Entree) => Promise<Result<Sortie, Erreur>>

export * from './ports/horloge.ts'
export * from './ports/depot-objets.ts'
export * from './ports/index-objets.ts'
export * from './memoire/horloge-fixe.ts'
export * from './memoire/depot-objets-memoire.ts'
export * from './memoire/index-memoire.ts'
