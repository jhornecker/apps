import type { Result } from '@cadre/domaine'

/** Un use case : une commande ou une requête, entrée et sortie typées, erreur métier retournée. */
export type UseCase<Entree, Sortie, Erreur> = (entree: Entree) => Promise<Result<Sortie, Erreur>>
