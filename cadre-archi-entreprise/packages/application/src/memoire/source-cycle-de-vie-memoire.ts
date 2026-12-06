import { err, lireReponseEndoflife, ok, type CycleSource, type ErreurSourceCycleDeVie, type Result } from '@cadre/domaine'
import type { SourceCycleDeVie } from '../ports/source-cycle-de-vie.ts'

/**
 * Source en mémoire (tests) : réponses brutes au format de l'API publique, par produit, validées comme le fait l'adaptateur HTTP.
 * Un produit absent rend `produit_inconnu` ; une erreur posée par `enPanne` est rendue telle quelle. Compte les appels.
 */
export class SourceCycleDeVieMemoire implements SourceCycleDeVie {
  readonly actif: boolean
  readonly appels: string[] = []
  readonly #reponses = new Map<string, unknown>()
  readonly #pannes = new Map<string, ErreurSourceCycleDeVie>()

  constructor(reponses: Readonly<Record<string, unknown>> = {}, actif = true) {
    this.actif = actif
    for (const [p, r] of Object.entries(reponses)) this.#reponses.set(p, r)
  }

  repondre(produit: string, reponse: unknown): void {
    this.#reponses.set(produit, reponse)
  }

  enPanne(produit: string, code: ErreurSourceCycleDeVie): void {
    this.#pannes.set(produit, code)
  }

  lireProduit(produit: string): Promise<Result<readonly CycleSource[], ErreurSourceCycleDeVie>> {
    this.appels.push(produit)
    if (!this.actif) return Promise.resolve(err('desactive'))
    const panne = this.#pannes.get(produit)
    if (panne !== undefined) return Promise.resolve(err(panne))
    if (!this.#reponses.has(produit)) return Promise.resolve(err('produit_inconnu'))
    const lu = lireReponseEndoflife(this.#reponses.get(produit))
    return Promise.resolve(lu.ok ? ok(lu.valeur) : err(lu.erreur))
  }
}
