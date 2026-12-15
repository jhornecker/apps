import { basculerSoutien, err, IdUtilisateurPerimetre, ok, type ErreurMetier, type IdeId, type ReactionsIdees, type Result } from '@cadre/domaine'
import type { DepotReactionsIdees } from '../ports/reactions-idees.ts'

const INVALIDE = { code: 'validation', chemin: '', detail: 'reactions_invalide' } as const

/** Réactions en mémoire, pour les tests et la maquette. `invalide` simule un fichier invalide (lecture et écriture en erreur). */
export class DepotReactionsIdeesMemoire implements DepotReactionsIdees {
  readonly #soutiens = new Map<IdeId, string[]>()
  readonly #passees = new Map<string, Set<IdeId>>()
  readonly #invalide: boolean

  constructor(invalide = false) {
    this.#invalide = invalide
  }

  async soutiens(): Promise<Result<ReactionsIdees, ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    return ok(Object.fromEntries([...this.#soutiens].map(([id, votes]) => [id, { votes: [...votes] }])))
  }

  async basculerSoutien(idee: IdeId, personne: string): Promise<Result<{ votes: number; aVote: boolean }, ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    if (!IdUtilisateurPerimetre.safeParse(personne).success) return err({ code: 'validation', chemin: 'utilisateur', detail: 'invalide' })
    const suivant = basculerSoutien(this.#soutiens.get(idee) ?? [], personne)
    this.#soutiens.set(idee, [...suivant.votes])
    return ok({ votes: suivant.votes.length, aVote: suivant.aVote })
  }

  async ajouterSoutiens(idee: IdeId, personnes: readonly string[]): Promise<Result<readonly string[], ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    if (personnes.some((p) => !IdUtilisateurPerimetre.safeParse(p).success)) return err({ code: 'validation', chemin: 'utilisateur', detail: 'invalide' })
    const actuels = this.#soutiens.get(idee) ?? []
    const ajoutes = [...new Set(personnes)].filter((p) => !actuels.includes(p))
    if (ajoutes.length > 0) this.#soutiens.set(idee, [...actuels, ...ajoutes])
    return ok(ajoutes)
  }

  async retirerSoutiens(idee: IdeId, personnes: readonly string[]): Promise<Result<void, ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    const actuels = this.#soutiens.get(idee)
    if (actuels !== undefined) this.#soutiens.set(idee, actuels.filter((v) => !personnes.includes(v)))
    return ok(undefined)
  }

  async passees(personne: string): Promise<Result<readonly IdeId[], ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    return ok([...(this.#passees.get(personne) ?? [])])
  }

  async definirPassee(personne: string, idee: IdeId, passee: boolean): Promise<Result<void, ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    if (!IdUtilisateurPerimetre.safeParse(personne).success) return err({ code: 'validation', chemin: 'utilisateur', detail: 'invalide' })
    const liste = this.#passees.get(personne) ?? new Set<IdeId>()
    if (passee) liste.add(idee)
    else liste.delete(idee)
    this.#passees.set(personne, liste)
    return ok(undefined)
  }

  async retirerIdee(idee: IdeId): Promise<Result<void, ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    this.#soutiens.delete(idee)
    for (const liste of this.#passees.values()) liste.delete(idee)
    return ok(undefined)
  }
}
