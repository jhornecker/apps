import { err, ok, type ErreurMetier, type Result } from '@cadre/domaine'
import type { Identite, Utilisateur } from '../ports/identite.ts'
import type { JournalAcces } from '../ports/journal-acces.ts'
import { ouverteAuxAuthentifies, PERMISSIONS, type Action } from './permissions.ts'

export type DepsSecurite = { readonly identite: Identite; readonly journal: JournalAcces }

/**
 * Contrôle d'accès, à appeler en première ligne de chaque use case.
 * Retourne l'utilisateur (son ID est l'auteur des écritures) ou une erreur, après avoir journalisé le refus.
 */
export const autoriser = (deps: DepsSecurite, action: Action, objet?: string): Result<Utilisateur, ErreurMetier> => {
  const utilisateur = deps.identite.utilisateur()
  const cible = objet === undefined ? {} : { objet }
  if (utilisateur === undefined) {
    deps.journal.refus({ usecase: action, raison: 'non_authentifie', ...cible })
    return err({ code: 'non_authentifie' })
  }
  const permis: readonly string[] = PERMISSIONS[action]
  // Idéation (LLD § 3.1) : une action ouverte aux authentifiés l'est pour toute identité, même sans rôle.
  if (!ouverteAuxAuthentifies(action) && !utilisateur.roles.some((r) => permis.includes(r))) {
    deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', ...cible })
    return err({ code: 'non_autorise', usecase: action })
  }
  return ok(utilisateur)
}
