import { z } from 'zod'
import type { NomsPersonnes, PersonneAffichee } from '../ports/noms-personnes.ts'

/** Dépendance facultative des requêtes qui rendent un identifiant d'auteur (LLD annuaire-partout § 3). */
export type DepsNoms = { nomsPersonnes?: NomsPersonnes | undefined }

/** Noms affichés, par identifiant de personne (nom et direction, jamais d'adresse ni de rôle). Un identifiant inconnu est absent. */
export type NomsAffiches = Readonly<Record<string, PersonneAffichee>>

/**
 * Noms des personnes citées par une lecture : un seul appel `noms(ids)` par requête, identifiants dédoublonnés. Sans adaptateur, ou si l'annuaire échoue : `{}`
 * (l'écran garde les identifiants, jamais d'erreur). À n'appeler qu'avec les identifiants de données que l'appelant a déjà le droit de lire.
 */
export const nomsDes = async (deps: DepsNoms, identifiants: readonly (string | null | undefined)[]): Promise<NomsAffiches> => {
  const ids = [...new Set(identifiants.filter((i): i is string => i !== null && i !== undefined && i !== ''))]
  if (deps.nomsPersonnes === undefined || ids.length === 0) return {}
  return deps.nomsPersonnes.noms(ids).catch((): NomsAffiches => ({}))
}

/** Schéma de sortie des `noms` rendus par les requêtes : le nom et la direction, rien d'autre. */
export const SortieNoms = z.record(z.string(), z.strictObject({ nom: z.string(), direction: z.string().nullable() }))
