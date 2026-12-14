import { AppId, type Application } from '@cadre/domaine'
import type { DepsRequete } from './commun.ts'

type Lecteur = Pick<DepsRequete, 'index'>

/**
 * Stack des applications d'un graphe d'application (l'application elle-même et ses systèmes externes rapprochés), par identifiant :
 * elle devient les technologies des boîtes liées (LLD § 2.8). Une application inconnue n'a pas d'entrée.
 */
export const stacksDuGraphe = async (deps: Lecteur, app: Pick<Application, 'id' | 'stack' | 'conformite'>): Promise<Record<string, readonly string[]>> => {
  const stacks: Record<string, readonly string[]> = { [app.id]: app.stack }
  const liees = new Set(app.conformite.graphe.elements.flatMap((e) => (e.type === 'systeme_externe' && e.application !== null ? [e.application] : [])))
  for (const id of liees) {
    if (id === app.id || !AppId.safeParse(id).success) continue
    const autre = await deps.index.lire(id)
    if (autre?.type === 'application') stacks[id] = autre.stack
  }
  return stacks
}
