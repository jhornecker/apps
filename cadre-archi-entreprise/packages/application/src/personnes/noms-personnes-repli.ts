import type { NomsPersonnes, PersonneAffichee } from '../ports/noms-personnes.ts'
import { nomDepuisIdentifiant } from '@cadre/domaine'
import { ID_SYSTEME } from './noms-personnes-annuaire.ts'

/**
 * Noms des personnes quand aucun annuaire n'est branché (essai local, client sans annuaire) : au lieu de l'identifiant brut, le nom qu'il laisse lire. Un identifiant
 * qui n'est pas nominatif reste absent : l'écran garde alors l'identifiant. Jamais de direction. Remplacé par l'annuaire dès qu'il est actif.
 */
export class NomsPersonnesRepli implements NomsPersonnes {
  async noms(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> {
    return Object.fromEntries(identifiants.flatMap((id) => {
      if (id === ID_SYSTEME) return [[id, { nom: 'Cadre', direction: null }] as const]
      const nom = nomDepuisIdentifiant(id)
      return nom === undefined ? [] : [[id, { nom, direction: null }] as const]
    }))
  }
}

/** Complète une source de noms par une autre : ce que `principale` connaît fait foi, le reste se lit par `secours`. */
export class NomsPersonnesAvecSecours implements NomsPersonnes {
  readonly #principale: NomsPersonnes
  readonly #secours: NomsPersonnes

  constructor(principale: NomsPersonnes, secours: NomsPersonnes) {
    this.#principale = principale
    this.#secours = secours
  }

  async noms(identifiants: readonly string[]): Promise<Readonly<Record<string, PersonneAffichee>>> {
    const connus = await this.#principale.noms(identifiants)
    const manquants = identifiants.filter((id) => connus[id] === undefined)
    return manquants.length === 0 ? connus : { ...(await this.#secours.noms(manquants)), ...connus }
  }
}
