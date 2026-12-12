import { idAnnuaireDesigne, nomPersonneDesignee, type PersonneDesignee } from '@cadre/domaine'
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

/** Identifiants d'annuaire des personnes désignées (les textes libres n'y figurent pas) : à passer à `nomsDes` pour que les sorties rendent le nom. */
export const idsAnnuaireDes = (personnes: readonly (PersonneDesignee | null | undefined)[]): string[] =>
  personnes.map((p) => idAnnuaireDesigne(p)).filter((i): i is string => i !== null)

/** Noms affichés des personnes désignées (formes annuaire seulement ; un texte libre n'a pas de nom à chercher). */
export const nomsDesDesignees = (deps: DepsNoms, personnes: readonly (PersonneDesignee | null | undefined)[]): Promise<NomsAffiches> => nomsDes(deps, idsAnnuaireDes(personnes))

/** Nom affiché en clair d'une personne désignée (texte, nom d'annuaire, repli sur l'id), pour trier, filtrer, chercher ou exporter. */
export const libellePersonne = (p: PersonneDesignee | null | undefined, noms: NomsAffiches): string | null => nomPersonneDesignee(p, noms)
