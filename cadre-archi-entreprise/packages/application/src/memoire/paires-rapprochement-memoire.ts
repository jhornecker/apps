import { err, ok, PaireDecidee, type ClePaire, type ErreurMetier, type PairesRapprochement, type Result } from '@cadre/domaine'
import type { DepotPairesRapprochement } from '../ports/paires-rapprochement.ts'

const INVALIDE = { code: 'validation', chemin: '', detail: 'paires_invalide' } as const

/** Paires décidées en mémoire, pour les tests et la maquette. `invalide` simule un fichier invalide (lecture et écriture en erreur). */
export class DepotPairesRapprochementMemoire implements DepotPairesRapprochement {
  readonly #paires = new Map<ClePaire, PaireDecidee>()
  readonly #invalide: boolean

  constructor(invalide = false) {
    this.#invalide = invalide
  }

  async lire(): Promise<Result<PairesRapprochement, ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    return ok(Object.fromEntries(this.#paires))
  }

  async decider(cle: ClePaire, paire: PaireDecidee): Promise<Result<void, ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    if (this.#paires.has(cle)) return err({ code: 'paire_deja_decidee', cle })
    this.#paires.set(cle, PaireDecidee.parse(paire))
    return ok(undefined)
  }

  async retirer(cle: ClePaire): Promise<Result<void, ErreurMetier>> {
    if (this.#invalide) return err(INVALIDE)
    this.#paires.delete(cle)
    return ok(undefined)
  }
}
