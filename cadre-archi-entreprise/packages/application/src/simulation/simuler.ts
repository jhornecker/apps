import type { Result } from '@cadre/domaine'
import { composerUseCases } from '../composition.ts'
import type { DepsApplication } from '../deps-application.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { simulerAvec, type ResultatSimulation } from './jouer.ts'

export type { EffetSimule, ResultatSimulation } from './jouer.ts'
export type CasComposes = ReturnType<typeof composerUseCases>

/** Joue une commande à blanc avec la composition complète de l'application (voir `simulerAvec`). */
export const simulerCommande = (deps: DepsApplication, jouer: (cas: CasComposes) => Promise<Result<unknown, ErreurCommande>>): Promise<ResultatSimulation> =>
  simulerAvec(deps, composerUseCases, jouer)
