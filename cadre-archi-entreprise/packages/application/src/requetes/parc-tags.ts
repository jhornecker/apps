import { err, famillesDuParc, ok, type FamilleParc, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'

/** Facettes de tags : initiatives seulement dans ce lot (Q2 du LLD initiative-enjeu-tags). */
export const TYPE_TAGS = z.literal('initiative')

/**
 * Familles de tags du parc, valeurs et comptes, calculés par le serveur sur les objets **visibles** (`famillesDuParc`). Une initiative compte une fois par
 * valeur. Tout rôle reconnu.
 */
export const parcTags =
  (deps: DepsRequete) =>
  async (entree: { type: string }): Promise<Result<{ familles: readonly FamilleParc[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'parcTags')
    if (!acces.ok) return acces
    if (!TYPE_TAGS.safeParse(entree.type).success) return err(validation('type', 'type_non_gere'))
    const parc = Object.fromEntries((await tousVisibles(deps, 'initiative')).map((o) => [o.id, o.tags]))
    return ok({ familles: famillesDuParc(parc) })
  }
