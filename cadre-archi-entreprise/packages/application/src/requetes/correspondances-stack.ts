import { AppId, correspondancesStack, err, ok, type CorrespondanceStack, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

/**
 * Reprise de la stack en texte libre (UX-E10-F04 Q4, LLD N4-8) : propositions de liens `utilise` vers le catalogue. Rien n'est écrit :
 * l'architecte relie à la main (`gererLien`). Tout rôle reconnu.
 */
export const lireCorrespondancesStack =
  (deps: DepsRequete) =>
  async (entree: { id: string }): Promise<Result<readonly CorrespondanceStack[], ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCorrespondancesStack', entree.id)
    if (!acces.ok) return acces
    const id = AppId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const app = await deps.index.lire(id.data)
    if (app?.type !== 'application') return err({ code: 'objet_introuvable', id: entree.id })
    return ok(correspondancesStack(app, await tous(deps.index, 'technologie', 'active')))
  }
