import type { AnnuairePersonnes } from '../ports/annuaire-personnes.ts'
import type { CorrespondancePersonnes } from '../ports/correspondance-personnes.ts'
import type { NomsPersonnes, PersonneAffichee } from '../ports/noms-personnes.ts'

/** Durée de vie du cache de l'annuaire : une liste lue sert 5 minutes (LLD noms-personnes § 2.2). */
export const CACHE_ANNUAIRE_MS = 5 * 60_000

/** Acteur technique des gestes automatiques (planificateur) : il n'est dans aucun annuaire, son nom est une constante de l'adaptateur (LLD annuaire-partout § 3). */
export const ID_SYSTEME = 'systeme'
const PERSONNE_SYSTEME: PersonneAffichee = { nom: 'Cadre', direction: null }

/**
 * Noms des personnes en production (LLD `docs/lld/noms-personnes.md`) : traduit chaque identifiant de session en identifiant d'annuaire par la correspondance
 * (sinon essaie l'identifiant tel quel), puis lit l'annuaire à travers un cache. Ne rend que le nom : jamais l'adresse, le rôle ni une date. Un annuaire inactif,
 * absent ou en panne rend `{}` : l'écran garde les identifiants, sans erreur.
 */
export class NomsPersonnesAnnuaire implements NomsPersonnes {
  readonly #annuaire: AnnuairePersonnes
  readonly #correspondance: CorrespondancePersonnes
  readonly #maintenant: () => number
  #cache: { readonly le: number; readonly noms: ReadonlyMap<string, PersonneAffichee> } | null = null

  constructor(annuaire: AnnuairePersonnes, correspondance: CorrespondancePersonnes, maintenant: () => number = Date.now) {
    this.#annuaire = annuaire
    this.#correspondance = correspondance
    this.#maintenant = maintenant
  }

  async #noms(): Promise<ReadonlyMap<string, PersonneAffichee> | null> {
    const t = this.#maintenant()
    if (this.#cache !== null && t - this.#cache.le < CACHE_ANNUAIRE_MS) return this.#cache.noms
    const lu = await this.#annuaire.lister().catch(() => null)
    if (lu === null || !lu.ok) return null
    this.#cache = { le: t, noms: new Map(lu.valeur.map((p) => [p.id, { nom: p.nom, direction: p.direction ?? null }])) }
    return this.#cache.noms
  }

  async noms(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> {
    const systeme: Record<string, PersonneAffichee> = identifiants.includes(ID_SYSTEME) ? { [ID_SYSTEME]: PERSONNE_SYSTEME } : {}
    return { ...(await this.#depuisAnnuaire(identifiants.filter((id) => id !== ID_SYSTEME))), ...systeme }
  }

  async #depuisAnnuaire(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> {
    if (!this.#annuaire.actif || identifiants.length === 0) return {}
    const noms = await this.#noms()
    if (noms === null) return {}
    const table = await this.#correspondance.idsAnnuaire(identifiants).catch((): Readonly<Record<string, string>> => ({}))
    return Object.fromEntries(identifiants.flatMap((id) => {
      const personne = noms.get(table[id] ?? id)
      return personne === undefined ? [] : [[id, personne] as const]
    }))
  }
}
