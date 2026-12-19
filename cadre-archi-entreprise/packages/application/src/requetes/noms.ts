import { idAnnuaireDesigne, nomDepuisIdentifiant, nomPersonneDesignee, type PersonneDesignee } from '@cadre/domaine'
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

/** Identifiant d'annuaire brut (UUID Entra) resté en texte, par exemple le porteur posé à la création : son nom se cherche aussi (M7). */
const IDENTIFIANT_ANNUAIRE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Identifiants d'annuaire des personnes désignées (un texte libre en forme d'identifiant, `p.morel`, y figure aussi : le jeu peut en connaître le nom ; un texte ordinaire n'y figure pas) : à passer à `nomsDes` pour que les sorties rendent le nom. */
export const idsAnnuaireDes = (personnes: readonly (PersonneDesignee | null | undefined)[]): string[] =>
  personnes.map((p) => idAnnuaireDesigne(p) ?? (typeof p === 'string' && (nomDepuisIdentifiant(p) !== undefined || IDENTIFIANT_ANNUAIRE.test(p)) ? p : null)).filter((i): i is string => i !== null)

/** Noms affichés des personnes désignées (formes annuaire seulement ; un texte libre n'a pas de nom à chercher). */
export const nomsDesDesignees = (deps: DepsNoms, personnes: readonly (PersonneDesignee | null | undefined)[]): Promise<NomsAffiches> => nomsDes(deps, idsAnnuaireDes(personnes))

/** Nom affiché en clair d'une personne désignée (texte, nom d'annuaire, repli sur l'id), pour trier, filtrer, chercher ou exporter. */
export const libellePersonne = (p: PersonneDesignee | null | undefined, noms: NomsAffiches): string | null => nomPersonneDesignee(p, noms)

/**
 * Champs qui portent l'identifiant d'une personne auteur d'un geste (famille A du LLD annuaire-partout) : `par`, `auteur`, `creePar`, `qualifiePar`…
 * Les personnes désignées (famille B) passent par `nomsDesDesignees`.
 */
const CLES_AUTEUR: ReadonlySet<string> = new Set([
  'par', 'auteur', 'creePar', 'modifiePar', 'cloturePar', 'validePar', 'valideePar', 'complexiteValidePar', 'ajoutePar', 'demandeePar', 'qualifiePar', 'importePar', 'inscritPar', 'decidePar', 'grapheValidePar',
])

/**
 * Identifiants d'auteur cités par une sortie ou un objet (parcours de ses champs d'auteur, à toute profondeur) : ce que la lecture rend déjà, donc ce que l'appelant a le droit de lire.
 * Un nom d'auteur absent de l'annuaire reste affiché tel quel par le front.
 */
export const auteursCites = (valeur: unknown, trouves: string[] = []): string[] => {
  if (Array.isArray(valeur)) valeur.forEach((v) => auteursCites(v, trouves))
  else if (valeur !== null && typeof valeur === 'object') {
    for (const [cle, v] of Object.entries(valeur)) {
      if (CLES_AUTEUR.has(cle) && typeof v === 'string') trouves.push(v)
      else auteursCites(v, trouves)
    }
  }
  return trouves
}

/** Ajoute `noms` à une sortie : les auteurs qu'elle cite (plus `en_plus`, par exemple les personnes d'une valeur d'historique), en un seul appel à l'annuaire. */
export const avecNoms = async <T extends object>(deps: DepsNoms, sortie: T, enPlus: readonly (string | null | undefined)[] = []): Promise<T & { noms: NomsAffiches }> =>
  ({ ...sortie, noms: await nomsDes(deps, [...auteursCites(sortie), ...enPlus]) })

/** Champs dont la valeur est une personne (identifiant de session, d'annuaire, ou liste séparée par des virgules) : l'historique en rend le nom. */
export const CHAMPS_PERSONNE: ReadonlySet<string> = new Set([
  'porteur', 'responsable', 'responsableMetier', 'responsableIt', 'decideur', 'proprietaire', 'membres', 'creePar', 'validePar', 'complexiteValidePar', 'cloturePar',
])
const FORME_IDENTIFIANT = /^[A-Za-z0-9][A-Za-z0-9._@-]{0,127}$/

/**
 * Identifiants présents dans les valeurs avant et après des champs personne de l'historique. Un texte libre (espace, accent…) n'est jamais cherché dans l'annuaire :
 * seuls les identifiants de forme valide partent.
 */
export const personnesDesChangements = (changements: readonly { readonly champ: string; readonly avant: unknown; readonly apres: unknown }[]): string[] =>
  changements.filter((c) => CHAMPS_PERSONNE.has(c.champ)).flatMap((c) => [c.avant, c.apres])
    .flatMap((v) => (typeof v === 'string' ? v.split(',') : []))
    .filter((v) => FORME_IDENTIFIANT.test(v))
