import type { Jetons } from './oidc'

/** Session côté serveur : les jetons n'en sortent jamais. */
export type Session = {
  readonly id: string
  readonly jetons: Jetons
  readonly utilisateur: { readonly sub: string; readonly nom: string }
  readonly csrf: string
  /** Fin de session (secondes epoch), indépendante de l'expiration du jeton d'accès. */
  readonly expireS: number
}

export interface MagasinSessions {
  lire(id: string): Promise<Session | undefined>
  ecrire(session: Session): Promise<void>
  supprimer(id: string): Promise<void>
}

/** Magasin mémoire (MVP) : les sessions ne survivent pas à un redémarrage, la reconnexion passe par l'IdP. */
export class MagasinSessionsMemoire implements MagasinSessions {
  readonly #sessions = new Map<string, Session>()
  async lire(id: string): Promise<Session | undefined> {
    return this.#sessions.get(id)
  }
  async ecrire(session: Session): Promise<void> {
    this.#sessions.set(session.id, session)
  }
  async supprimer(id: string): Promise<void> {
    this.#sessions.delete(id)
  }
  /** Retire les sessions échues ; appelé périodiquement par la composition. */
  purger(maintenantS: number): number {
    let n = 0
    for (const [id, s] of this.#sessions) {
      if (s.expireS <= maintenantS) {
        this.#sessions.delete(id)
        n += 1
      }
    }
    return n
  }
  get taille(): number {
    return this.#sessions.size
  }
}
