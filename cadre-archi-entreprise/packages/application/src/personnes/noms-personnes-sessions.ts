import type { NomsPersonnes, PersonneAffichee } from '../ports/noms-personnes.ts'
import type { Utilisateur } from '../ports/identite.ts'

/** Plafond de personnes retenues : borne la mémoire du processus. */
const MAX_PERSONNES = 5000

/**
 * Noms des personnes qui se sont connectées depuis le démarrage, lus dans leur jeton (revendication `name`). Complète l'annuaire quand il ne connaît pas
 * l'identifiant de session (Entra : `sub` propre à l'application). Mémoire du processus seulement : rien n'est écrit, jamais d'adresse ni de rôle.
 */
export class NomsPersonnesSessions implements NomsPersonnes {
  readonly #vus = new Map<string, PersonneAffichee>()

  retenir(u: Utilisateur | undefined): void {
    if (u?.nom === undefined || u.nom === '') return
    if (!this.#vus.has(u.id) && this.#vus.size >= MAX_PERSONNES) return
    this.#vus.set(u.id, { nom: u.nom, direction: null })
  }

  async noms(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> {
    return Object.fromEntries(identifiants.flatMap((id) => { const p = this.#vus.get(id); return p === undefined ? [] : [[id, p] as const] }))
  }
}
